import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Search } from "lucide-react";
import { Input } from "../components/Input";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { TechniqueGlyph } from "../components/TechniqueGlyph";
import { TECHNIQUES, type Category, type Discipline } from "../helpers/techniqueLibrary";
import { useFightForge } from "../helpers/useFightForge";
import { useI18n } from "../helpers/i18n";
import styles from "./_index.module.css";

export default function TrainPage() {
  const { t, lang } = useI18n();
  const ff = useFightForge();
  const references = ff.useReferences();
  const [discipline, setDiscipline] = useState<Discipline>("striking");
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");

  const inDiscipline = TECHNIQUES.filter((row) => row.discipline === discipline);
  const categories = Array.from(new Set(inDiscipline.map((row) => row.category)));
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inDiscipline.filter(
      (row) =>
        (category === "all" || row.category === category) &&
        (!q || row.name.en.toLowerCase().includes(q) || row.name.he.includes(q)),
    );
  }, [inDiscipline, category, query]);
  const saved = new Set(references.data?.keys ?? []);

  return (
    <>
      <title>{`${t.movesLibrary} | Fight Forge`}</title>
      <header className={styles.head}>
        <h1 className={styles.title}>{t.movesLibrary}</h1>
        <p className={styles.sub}>{t.movesCount(TECHNIQUES.length)}</p>
      </header>

      <div className={styles.switch} role="group" aria-label={t.movesLibrary}>
        {(["striking", "grappling"] as Discipline[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={discipline === value}
            className={styles.switchOption}
            onClick={() => {
              setDiscipline(value);
              setCategory("all");
            }}
          >
            {t[value]}
          </button>
        ))}
      </div>

      <label className={styles.search}>
        <Search size={16} aria-hidden="true" className={styles.searchIcon} />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} aria-label={t.search} />
      </label>

      <div className={styles.chips}>
        {(["all", ...categories] as (Category | "all")[]).map((value) => (
          <button key={value} type="button" className={styles.chip} aria-pressed={category === value} onClick={() => setCategory(value)}>
            {value === "all" ? t.all : t.cat[value]}
          </button>
        ))}
      </div>

      {references.isError ? (
        <div className={styles.empty} role="alert">
          <p>{t.loadError}</p>
          <Button variant="outline" size="sm" onClick={() => references.refetch()} disabled={references.isFetching}>
            {t.retry}
          </Button>
        </div>
      ) : null}
      {list.length === 0 ? (
        <p className={styles.empty}>{t.noMatches}</p>
      ) : (
        <ul className={styles.grid}>
          {list.map((row) => (
            <li key={row.key}>
              <Link to={`/technique/${row.key}`} className={styles.card}>
                {references.isFetching && !references.data ? (
                  <Skeleton className={styles.badgeSkeleton} />
                ) : (
                  saved.has(row.key) && (
                    <span className={styles.badge} title={t.referenceSet} aria-label={t.referenceSet}>
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )
                )}
                <span className={styles.figure}>
                  <TechniqueGlyph name={row.glyph} />
                </span>
                <span className={styles.name}>{row.name[lang]}</span>
                <span className={styles.meta}>
                  {row.level === "basic" ? t.basic : t.mid} · {t.cat[row.category]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.privacy}>{t.privacy}</p>
    </>
  );
}