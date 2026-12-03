import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../components/Button";
import { ClassRecordings } from "../components/ClassRecordings";
import { Input } from "../components/Input";
import { Progress } from "../components/Progress";
import { Textarea } from "../components/Textarea";
import { postStudyCritique } from "../endpoints/ff/study_critique_POST.schema";
import { getStudySets } from "../endpoints/ff/study_sets_GET.schema";
import { postStudySet } from "../endpoints/ff/study_sets_POST.schema";
import { useI18n } from "../helpers/i18n";
import { readMovement } from "../helpers/readMovement";
import { summarizeStudyMotion } from "../helpers/studyMotion";
import { maxMaterialLength, type Critique, type Generated, type SavedStudySet } from "../helpers/studySchema";
import { studyStrings } from "../helpers/studyStrings";
import { useAuth } from "../helpers/useAuth";
import styles from "./study.module.css";

export default function StudyPage() {
  const { authState } = useAuth();
  return authState.type === "authenticated" ? <Study key={authState.user.id} userId={authState.user.id} /> : null;
}

function Study({ userId }: { userId: number }) {
  const { lang, t } = useI18n();
  const copy = studyStrings[lang];
  const queryClient = useQueryClient();
  const queryKey = ["ff", "study-sets", userId];
  const sets = useQuery({
    queryKey,
    queryFn: ({ signal }) => getStudySets(signal),
  });
  const [material, setMaterial] = useState("");
  const [title, setTitle] = useState("");
  const [formState, setFormState] = useState<"idle" | "reading" | "creating">("idle");
  const [formError, setFormError] = useState<"file" | "create" | null>(null);
  const [selectedId, setSelectedId] = useState<number>();
  const [progress, setProgress] = useState<number | null>(null);
  const [critique, setCritique] = useState<{ studySetId: number; result: Generated<Critique> } | null>(null);
  const [critiqueError, setCritiqueError] = useState("");
  const active = sets.data?.sets.find(({ id }) => id === selectedId) ?? sets.data?.sets[0];
  const formBusy = formState !== "idle";
  const evaluating = progress !== null;

  async function readMaterial(file: File) {
    setFormState("reading");
    setFormError(null);
    try {
      if (!/\.(txt|md)$/i.test(file.name) || file.size > maxMaterialLength * 4 + 3) throw new Error("file");
      const source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()).trim();
      if (!source || source.length > maxMaterialLength || source.includes("\0")) throw new Error("file");
      setMaterial(source);
      setTitle(file.name.replace(/\.(txt|md)$/i, "").slice(0, 120));
    } catch {
      setFormError("file");
    } finally {
      setFormState("idle");
    }
  }

  async function createSet(event: React.FormEvent) {
    event.preventDefault();
    setFormState("creating");
    setFormError(null);
    try {
      const saved = await postStudySet({ title, material, language: lang });
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<{ sets: SavedStudySet[] }>(queryKey, (previous) => ({
        sets: [saved, ...(previous?.sets ?? []).filter(({ id }) => id !== saved.id)].slice(0, 30),
      }));
      setSelectedId(saved.id);
      setTitle("");
      setMaterial("");
      void queryClient.invalidateQueries({ queryKey, exact: true });
    } catch {
      setFormError("create");
    } finally {
      setFormState("idle");
    }
  }

  async function evaluate(file: File, studySetId: number) {
    setProgress(0);
    setCritique(null);
    setCritiqueError("");
    try {
      let aspectRatio = 1;
      const pose = await readMovement(file, setProgress, (ratio) => { aspectRatio = ratio; });
      const motion = summarizeStudyMotion(pose, aspectRatio);
      const result = await postStudyCritique({ studySetId, language: lang, motion });
      setCritique({ studySetId, result });
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      setCritiqueError(t.errors[key as keyof typeof t.errors] ?? copy.critiqueError);
    } finally {
      setProgress(null);
    }
  }

  return (
    <>
      <title>{copy.title} | Fight Forge</title>
      <h1 className={styles.title}>{copy.title}</h1>
      <section className={styles.section} aria-labelledby="material-title">
        <h2 id="material-title">{copy.add}</h2>
        <p className={styles.muted} id="material-help">{copy.materialHint}</p>
        <form onSubmit={createSet}>
          <label className={styles.field}>
            {copy.file}
            <Input type="file" accept=".txt,.md" aria-describedby="material-help" disabled={formBusy || evaluating}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void readMaterial(file);
              }} />
          </label>
          <label className={styles.field}>
            {copy.titleLabel}
            <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required disabled={formBusy} />
          </label>
          <label className={styles.field}>
            {copy.materialLabel}
            <Textarea value={material} onChange={(event) => setMaterial(event.target.value)}
              maxLength={maxMaterialLength} required disabled={formBusy} />
          </label>
          <p className={styles.muted}>{copy.processingNotice}</p>
          <Button type="submit" disabled={formBusy || evaluating || !title.trim() || !material.trim()}>
            {formState === "creating" ? copy.creating : copy.create}
          </Button>
          {formError && <p role="alert" className={styles.error}>{formError === "file" ? copy.fileError : copy.studyError}</p>}
        </form>
      </section>

      {sets.isPending && <p role="status">{copy.loadingSets}</p>}
      {sets.isError && (
        <div className={styles.error} role="alert">
          <p>{t.loadError}</p>
          <Button variant="outline" size="sm" onClick={() => void sets.refetch()}>{t.retry}</Button>
        </div>
      )}
      {active && (
        <>
          <section className={styles.section} aria-labelledby="study-set-title">
            <h2 id="study-set-title">{active.title}</h2>
            <label className={styles.field}>
              {copy.saved}
              <select value={active.id} disabled={evaluating} onChange={(event) => {
                setSelectedId(Number(event.target.value));
                setCritiqueError("");
              }}>
                {sets.data?.sets.map((set) => <option key={set.id} value={set.id}>{set.title}</option>)}
              </select>
            </label>
            {active.mode === "stub" && <p className={styles.muted}>{copy.preview}</p>}
            <h3>{copy.routine}</h3>
            <ol>
              {active.content.routine.map(({ activity, minutes }, index) => (
                <li key={index}>{activity} <small>({copy.minutes(minutes)})</small></li>
              ))}
            </ol>
            <h3>{copy.cards}</h3>
            <div className={styles.cards} key={active.id}>
              {active.content.cards.map(({ question, answer }, index) => (
                <details key={index}><summary>{question}</summary><p>{answer}</p></details>
              ))}
            </div>
          </section>

          <section className={styles.section} aria-labelledby="assessment-title">
            <h2 id="assessment-title">{copy.assessment}</h2>
            <p className={styles.muted} id="clip-help">{copy.clipHint}</p>
            <label className={styles.field}>
              {t.upload}
              <Input type="file" accept="video/*,.mov,.webm,.mp4" aria-describedby="clip-help"
                disabled={evaluating || formBusy} onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void evaluate(file, active.id);
                }} />
            </label>
            {progress !== null && <div role="status"><p>{copy.evaluating}</p><Progress value={progress} /></div>}
            {critiqueError && <p role="alert" className={styles.error}>{critiqueError}</p>}
            {critique && critique.studySetId === active.id && <CritiqueResult result={critique.result} />}
          </section>
        </>
      )}
      <ClassRecordings userId={userId} />
    </>
  );
}

function CritiqueResult({ result: { mode, content } }: { result: Generated<Critique> }) {
  const { lang } = useI18n();
  const copy = studyStrings[lang];
  return (
    <div aria-live="polite">
      {mode === "stub" && <p className={styles.muted}>{copy.preview}</p>}
      <p><strong>{content.grade === null ? copy.ungraded : `${copy.provisional} · ${content.grade}/100`}</strong></p>
      <p>{content.summary}</p>
      {content.criteria.length > 0 && (
        <ul>
          {content.criteria.map(({ source, observation, score }, index) => (
            <li key={index}>
              <q>{source}</q>
              <p>{observation}{score === null ? "" : ` · ${score}/100`}</p>
            </li>
          ))}
        </ul>
      )}
      <p>{content.nextFocus}</p>
    </div>
  );
}
