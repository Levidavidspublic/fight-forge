import React from "react";
import { NavLink, Link } from "react-router-dom";
import { BookOpen, Swords, History, UserRound } from "lucide-react";
import { useI18n } from "../helpers/i18n";
import { ForgeEmblem } from "./ForgeEmblem";
import { LanguageToggle } from "./LanguageToggle";
import styles from "./AppShell.module.css";

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useI18n();
  const tabs = [
    { to: "/", label: t.navTrain, icon: Swords, end: true },
    { to: "/study", label: t.navStudy, icon: BookOpen, end: false },
    { to: "/history", label: t.navHistory, icon: History, end: false },
    { to: "/account", label: t.navAccount, icon: UserRound, end: false },
  ];
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <ForgeEmblem size={30} />
          <span className={styles.brandName}>{t.appName}</span>
        </Link>
        <LanguageToggle />
      </header>
      <main className={styles.main}>{children}</main>
      <nav className={styles.tabbar} aria-label={t.appName}>
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `${styles.tab} ${isActive ? styles.active : ""}`}>
            <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};