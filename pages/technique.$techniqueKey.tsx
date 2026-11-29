import React, { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "../components/Button";
import { ClipCapture } from "../components/ClipCapture";
import { Progress } from "../components/Progress";
import { ScoreCard } from "../components/ScoreCard";
import { Skeleton } from "../components/Skeleton";
import { TechniqueGlyph } from "../components/TechniqueGlyph";
import { readMovement } from "../helpers/readMovement";
import { scoreTechnique, type TechniqueScore } from "../helpers/techniqueScore";
import { techniqueByKey } from "../helpers/techniqueLibrary";
import { useFightForge } from "../helpers/useFightForge";
import { useI18n } from "../helpers/i18n";
import { toast } from "../helpers/toast";
import styles from "./technique.$techniqueKey.module.css";

type Phase = { kind: "idle" } | { kind: "reading"; target: "reference" | "attempt"; percent: number };

export default function TechniquePage() {
  const { techniqueKey = "" } = useParams();
  const technique = techniqueByKey(techniqueKey);
  const { t, lang, dir } = useI18n();
  const ff = useFightForge();
  const reference = ff.useReference(techniqueKey);
  const attempts = ff.useAttempts();
  const saveReference = ff.useSaveReference();
  const saveAttempt = ff.useSaveAttempt();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ score: TechniqueScore; previous: number | null; best: number | null } | null>(null);
  const [replacing, setReplacing] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;

  if (!technique) {
    return (
      <>
        <title>{`${t.missingMove} | Fight Forge`}</title>
        <Link to="/" className={styles.back}>
          <Back size={16} aria-hidden="true" /> {t.movesLibrary}
        </Link>
        <p className={styles.error} role="alert">{t.missingMove}</p>
      </>
    );
  }

  const hasReference = Boolean(reference.data?.pose);
  const busy = phase.kind !== "idle" || saveReference.isPending || saveAttempt.isPending;
  const showCapture = !hasReference || replacing;

  const fail = (err: unknown) => {
    const key = err instanceof Error ? err.message : "";
    setError(t.errors[key as keyof typeof t.errors] ?? (key || t.errors.generic));
    setPhase({ kind: "idle" });
  };

  const takeReference = async (clip: Blob) => {
    setError(null);
    try {
      setPhase({ kind: "reading", target: "reference", percent: 0 });
      const pose = await readMovement(clip, (percent) => setPhase({ kind: "reading", target: "reference", percent }));
      setPhase({ kind: "idle" });
      await saveReference.mutateAsync({ techniqueKey, pose });
      setReplacing(false);
      toast(t.referenceSaved);
    } catch (err) {
      fail(err);
    }
  };

  const takeAttempt = async (clip: Blob) => {
    const referencePose = reference.data?.pose;
    if (!referencePose) return setError(t.needReference);
    setError(null);
    setResult(null);
    try {
      setPhase({ kind: "reading", target: "attempt", percent: 0 });
      const pose = await readMovement(clip, (percent) => setPhase({ kind: "reading", target: "attempt", percent }));
      setPhase({ kind: "idle" });
      const score = scoreTechnique(pose, referencePose);
      const earlier = (attempts.data?.attempts ?? []).filter((row) => row.techniqueKey === techniqueKey);
      const previous = earlier[0]?.score ?? null;
      const best = Math.max(score.score, ...earlier.map((row) => row.score));
      await saveAttempt.mutateAsync({
        techniqueKey,
        score: score.score,
        breakdown: score.breakdown,
        weakest: score.weakest,
        segments: score.segments,
      });
      setResult({ score, previous, best });
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      fail(err);
    }
  };

  return (
    <>
      <title>{`${technique.name[lang]} | Fight Forge`}</title>
      <Link to="/" className={styles.back}>
        <Back size={16} aria-hidden="true" /> {t.movesLibrary}
      </Link>

      <header className={styles.head}>
        <div className={styles.figure}>
          <TechniqueGlyph name={technique.glyph} />
        </div>
        <div>
          <p className={styles.kicker}>
            {t[technique.discipline]} · {t.cat[technique.category]}
          </p>
          <h1 className={styles.title}>{technique.name[lang]}</h1>
          <h2 className={styles.cuesTitle}>{t.cues}</h2>
          <ul className={styles.cues}>
            {technique.cues[lang].map((cue) => (
              <li key={cue}>{cue}</li>
            ))}
          </ul>
        </div>
      </header>

      <section className={styles.step}>
        <div className={styles.stepHead}>
          <h2 className={styles.stepTitle}>{t.step1}</h2>
          {reference.isPending && !reference.data ? (
            <Skeleton className={styles.statusSkeleton} />
          ) : (
            <span className={styles.status}>
              {hasReference ? (
                <>
                  <Check size={14} aria-hidden="true" /> {t.referenceSet}
                </>
              ) : (
                t.noReference
              )}
            </span>
          )}
        </div>
        <p className={styles.stepBody}>{t.step1Body}</p>
        {reference.isError ? (
          <div className={styles.error} role="alert">
            <p>{t.loadError}</p>
            <Button variant="outline" size="sm" onClick={() => void reference.refetch()}>{t.retry}</Button>
          </div>
        ) : null}
        {showCapture ? (
          reference.isPending && !reference.data ? <Skeleton className={styles.statusSkeleton} /> : (
            <ClipCapture onClip={takeReference} disabled={busy || reference.isError} primary={!hasReference} />
          )
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setReplacing(true)} disabled={busy}>
            {t.replaceReference}
          </Button>
        )}
      </section>

      <section className={`${styles.step} ${hasReference ? "" : styles.locked}`}>
        <div className={styles.stepHead}>
          <h2 className={styles.stepTitle}>{t.step2}</h2>
        </div>
        <p className={styles.stepBody}>{hasReference ? t.step2Body : t.needReference}</p>
        {hasReference && !replacing && <ClipCapture onClip={takeAttempt} disabled={busy} primary />}
      </section>

      {phase.kind === "reading" && (
        <div className={styles.reading} role="status">
          <span>{phase.target === "reference" ? t.savingRef : t.analysing}</span>
          <Progress value={phase.percent} />
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {result && (
        <div ref={resultRef} className={styles.result}>
          <ScoreCard
            score={result.score.score}
            breakdown={result.score.breakdown}
            weakest={result.score.weakest}
            segments={result.score.segments}
            previous={result.previous}
            best={result.best}
          />
          <Button
            variant="secondary"
            size="lg"
            className={styles.again}
            onClick={() => {
              setResult(null);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {t.runAgain}
          </Button>
          <aside className={styles.ai}>
            <h3>{t.aiTitle}</h3>
            <p>{t.aiBody}</p>
          </aside>
        </div>
      )}
      <p className={styles.privacy}>{t.privacy}</p>
    </>
  );
}