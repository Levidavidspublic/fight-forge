import React from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { ScoreCard } from "../components/ScoreCard";
import { Skeleton } from "../components/Skeleton";
import { techniqueByKey } from "../helpers/techniqueLibrary";
import type { BreakdownKey } from "../helpers/techniqueScore";
import { useFightForge } from "../helpers/useFightForge";
import { useI18n } from "../helpers/i18n";
import styles from "./history.module.css";

function Trend({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null;
  const w = 300;
  const h = 64;
  const points = scores.map((score, i) => `${(i / (scores.length - 1)) * w},${h - (score / 100) * h}`).join(" ");
  return (
    <svg className={styles.trend} viewBox={`0 -4 ${w} ${h + 8}`} preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1={h / 2} x2={w} y2={h / 2} className={styles.trendGuide} />
      <polyline points={points} className={styles.trendLine} />
    </svg>
  );
}

export default function HistoryPage() {
  const { t, lang } = useI18n();
  const attempts = useFightForge().useAttempts();
  const rows = attempts.data?.attempts ?? [];
  const formatter = new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const perMove = Array.from(
    rows.reduce((map, row) => {
      const entry = map.get(row.techniqueKey) ?? { key: row.techniqueKey, best: 0, runs: 0 };
      entry.best = Math.max(entry.best, row.score);
      entry.runs++;
      return map.set(row.techniqueKey, entry);
    }, new Map<string, { key: string; best: number; runs: number }>()).values(),
  );

  return (
    <>
      <title>{`${t.historyTitle} | Fight Forge`}</title>
      <h1 className={styles.title}>{t.historyTitle}</h1>

      {attempts.isFetching && !attempts.data ? (
        <div className={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className={styles.skeletonRow} />
          ))}
        </div>
      ) : attempts.isError ? (
        <div className={styles.empty}>
          <p>{t.loadError}</p>
          <Button variant="outline" onClick={() => attempts.refetch()}>
            {t.retry}
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className={styles.empty}>
          <p>{t.historyEmpty}</p>
          <Button asChild variant="primary">
            <Link to="/">{t.movesLibrary}</Link>
          </Button>
        </div>
      ) : (
        <>
          <section className={styles.block}>
            <h2 className={styles.heading}>{t.trend}</h2>
            <Trend scores={[...rows].reverse().slice(-30).map((row) => row.score)} />
          </section>

          <section className={styles.block}>
            <ul className={styles.moves}>
              {perMove.map((move) => {
                const technique = techniqueByKey(move.key);
                return (
                  <li key={move.key}>
                    <Link to={`/technique/${move.key}`} className={styles.move}>
                      <span className={styles.moveName}>{technique?.name[lang] ?? move.key}</span>
                      <span className={styles.muted}>{t.runs(move.runs)}</span>
                      <span className={styles.moveBest}>
                        <small>{t.best}</small> {move.best}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={styles.block}>
            <ul className={styles.runs}>
              {rows.map((row) => {
                const technique = techniqueByKey(row.techniqueKey);
                const weakest = row.weakest as BreakdownKey;
                return (
                  <li key={row.id}>
                    <details className={styles.run}>
                      <summary className={styles.summary}>
                        <span className={styles.runScore}>{row.score}</span>
                        <span className={styles.runText}>
                          <span className={styles.moveName}>{technique?.name[lang] ?? row.techniqueKey}</span>
                          <span className={styles.muted}>
                            {formatter.format(new Date(row.createdAt))} · {t.weakest}: {t.bd[weakest] ?? row.weakest}
                          </span>
                        </span>
                      </summary>
                      <ScoreCard
                        className={styles.detail}
                        score={row.score}
                        breakdown={{ balance: row.balance, timing: row.timing, extension: row.extension, guard: row.guard }}
                        weakest={weakest}
                        segments={row.segments}
                      />
                    </details>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </>
  );
}