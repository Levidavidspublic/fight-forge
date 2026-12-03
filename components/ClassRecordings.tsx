import React, { useEffect, useState } from "react";
import { Button } from "./Button";
import { Checkbox } from "./Checkbox";
import { ClipCapture } from "./ClipCapture";
import { listClassRecordings, saveClassRecording, type ClassConsent, type ClassRecording } from "../helpers/classRecording";
import { useI18n } from "../helpers/i18n";
import { studyStrings } from "../helpers/studyStrings";
import styles from "./ClassRecordings.module.css";

export function ClassRecordings({ userId }: { userId: number }) {
  const { lang } = useI18n();
  const copy = studyStrings[lang];
  const [consent, setConsent] = useState<ClassConsent | null>(null);
  const [recordings, setRecordings] = useState<ClassRecording[]>([]);
  const [playing, setPlaying] = useState<ClassRecording | null>(null);
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    listClassRecordings(userId)
      .then((items) => {
        if (current) setRecordings((saved) => [...saved, ...items.filter((item) => !saved.some(({ id }) => id === item.id))]);
      })
      .catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [userId]);

  useEffect(() => {
    if (!playing) return;
    const source = URL.createObjectURL(playing.clip);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [playing]);

  async function save(clip: Blob) {
    setSaving(true);
    setError(false);
    setConsent(null);
    try {
      const recording = await saveClassRecording(userId, clip, consent);
      setRecordings((items) => [recording, ...items.filter(({ id }) => id !== recording.id)]);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.section} aria-labelledby="class-title">
      <h2 id="class-title">{copy.classTitle}</h2>
      <p className={styles.muted}>{copy.classHint}</p>
      <label className={styles.consent}>
        <Checkbox checked={consent !== null} disabled={saving} onChange={(event) => {
          setConsent(event.target.checked ? { confirmed: true, confirmedAt: Date.now() } : null);
        }} />
        {copy.consent}
      </label>
      {consent && <ClipCapture mode="class" onClip={save} />}
      {saving && <p role="status">{copy.saving}</p>}
      {error && <p role="alert" className={styles.error}>{copy.recordingError}</p>}
      <div className={styles.recordings}>
        {recordings.map((item) => (
          <Button key={item.id} variant="outline" aria-pressed={playing?.id === item.id} onClick={() => setPlaying(item)}>
            {new Date(item.savedAt).toLocaleString(lang)}
          </Button>
        ))}
      </div>
      {url && <video className={styles.video} controls playsInline src={url} aria-label={copy.playback} />}
    </section>
  );
}
