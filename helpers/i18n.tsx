import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ffStrings, type FfStrings } from "./ffStrings";

export type Lang = "en" | "he";
type I18n = { lang: Lang; dir: "ltr" | "rtl"; t: FfStrings; setLang: (lang: Lang) => void };
const STORAGE_KEY = "fight-forge-lang";
const I18nContext = createContext<I18n | undefined>(undefined);

function readStored(): Lang {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "he" ? "he" : "en";
  } catch {
    return "en";
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(readStored);
  const dir = lang === "he" ? "rtl" : "ltr";
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);
  const value = useMemo<I18n>(
    () => ({
      lang,
      dir,
      t: ffStrings[lang] as FfStrings,
      setLang: (next) => {
        setLangState(next);
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
          /* storage unavailable: keep in memory */
        }
      },
    }),
    [lang, dir],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside LanguageProvider");
  return context;
}