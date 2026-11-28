import React from "react";
import { useI18n } from "../helpers/i18n";
import styles from "./LanguageToggle.module.css";

export const LanguageToggle: React.FC<{ className?: string }> = ({ className }) => {
  const { lang, setLang } = useI18n();
  return (
    <div className={`${styles.toggle} ${className ?? ""}`} role="group" aria-label="Language / שפה">
      <button type="button" className={styles.option} aria-pressed={lang === "en"} onClick={() => setLang("en")} lang="en">
        EN
      </button>
      <span className={styles.divider} aria-hidden="true" />
      <button type="button" className={styles.option} aria-pressed={lang === "he"} onClick={() => setLang("he")} lang="he">
        עברית
      </button>
    </div>
  );
};