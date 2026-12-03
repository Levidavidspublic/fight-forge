import React from "react";
import { useI18n } from "../helpers/i18n";
import { BREAKDOWN_KEYS, type BreakdownKey } from "../helpers/techniqueScore";
import styles from "./ScoreCard.module.css";

type Props = {
  score: number;
  breakdown: Record<BreakdownKey, number>;
  weakest: BreakdownKey;
  segments: { segment: string; degrees: number }[];
  previous?: number | null;
  best?: number | null;
  className?: string;
};

export const ScoreCard: React.FC<Props> = ({ score, breakdown, weakest, segments, previous, best, className }) => {
  const { t } = useI18n();
  const ticks = Array.from({ length: 24 }, (_, i) => (i * 360) / 24);
  return (
    <section className={`${styles.card} ${className ?? ""}`} aria-label={t.score}>
      <div className={styles.ringWrap}>
        <svg className={styles.ring} viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="86" className={styles.hair} />
          <path d="M30 128 A76 76 0 1 1 168 118" className={styles.brush} />
          {ticks.map((deg) => (
            <line key={deg} x1="100" y1="6" x2="100" y2="12" className={styles.tick} transform={`rotate(${deg} 100 100)`} />
          ))}
        </svg>
        <div className={styles.center}>
          <span className={styles.label}>{t.score}</span>
          <span className={styles.numeral}>{score}</span>
          <span className={styles.label}>{t.outOf}</span>
        </div>
      </div>
      <p className={styles.delta}>
        {previous == null ? t.firstRun : t.vsLast(score - previous)}
        {best != null ? ` · ${t.personalBest(best)}` : ""}
      </p>

      <h3 className={styles.heading}>{t.breakdown}</h3>
      <ul className={styles.rows}>
        {BREAKDOWN_KEYS.map((key) => (
          <li key={key} className={`${styles.row} ${key === weakest ? styles.weak : ""}`}>
            <div className={styles.rowText}>
              <span className={styles.rowName}>
                {t.bd[key]}
                {key === weakest && <em className={styles.weakTag}>{t.weakest}</em>}
              </span>
              <span className={styles.rowNote}>{t.bdNote[key]}</span>
            </div>
            <span className={styles.bar} aria-hidden="true">
              <span className={styles.fill} style={{ inlineSize: `${breakdown[key]}%` }} />
            </span>
            <span className={styles.value}>{breakdown[key]}</span>
          </li>
        ))}
      </ul>

      {segments.length > 0 && (
        <>
          <h3 className={styles.heading}>{t.furthest}</h3>
          <ul className={styles.segments}>
            {segments.map((row) => (
              <li key={row.segment}>
                <span>{t.seg[row.segment] ?? row.segment}</span>
                <span className={styles.muted}>{t.degrees(row.degrees)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};