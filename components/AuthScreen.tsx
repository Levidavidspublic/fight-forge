import React from "react";
import { ForgeEmblem } from "./ForgeEmblem";
import { LanguageToggle } from "./LanguageToggle";
import { useI18n } from "../helpers/i18n";
import styles from "./AuthScreen.module.css";

export const AuthScreen: React.FC<{ title: string; children: React.ReactNode; footer: React.ReactNode }> = ({ title, children, footer }) => {
  const { t } = useI18n();
  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        <LanguageToggle />
      </div>
      <div className={styles.column}>
        <ForgeEmblem size={64} className={styles.emblem} title={t.appName} />
        <h1 className={styles.app}>{t.appName}</h1>
        <p className={styles.tagline}>{t.tagline}</p>
        <p className={styles.sub}>{t.taglineSub}</p>
        <section className={styles.card}>
          <h2 className={styles.title}>{title}</h2>
          {children}
        </section>
        <div className={styles.footer}>{footer}</div>
        <p className={styles.note}>{t.internalNote}</p>
      </div>
    </div>
  );
};