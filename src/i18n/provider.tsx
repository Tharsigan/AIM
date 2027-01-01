"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_KEY,
  LOCALE_STORAGE_KEY,
  isValidLocale,
  type Locale,
} from "./config";
import { en, type TranslationDictionary } from "./dictionaries/en";
import { ta } from "./dictionaries/ta";

type Join<K, P> = K extends string | number
  ? P extends string | number
    ? `${K}.${P}`
    : never
  : never;

type Leaves<T> = {
  [K in keyof T]: T[K] extends string ? K : Join<K, Leaves<T[K]>>;
}[keyof T];

export type TranslationKey = Leaves<typeof en>;

const DICTIONARIES: Record<Locale, TranslationDictionary> = { en, ta };

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  dict: TranslationDictionary;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readPersistedLocale(): Locale | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(stored)) return stored;
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${LOCALE_COOKIE_KEY}=`));
    const cookieVal = match?.split("=")[1];
    if (isValidLocale(cookieVal)) return cookieVal;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function persistLocale(locale: Locale) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.cookie = `${LOCALE_COOKIE_KEY}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = locale;
  } catch {
    // Ignore storage access errors
  }
}

function lookupKey(dict: TranslationDictionary, key: string): string {
  const parts = key.split(".");
  let current: unknown = dict;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useIsomorphicLayoutEffect(() => {
    const saved = readPersistedLocale();
    if (saved) {
      setLocaleState(saved);
      document.documentElement.lang = saved;
    } else {
      document.documentElement.lang = DEFAULT_LOCALE;
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    if (!isValidLocale(next)) return;
    setLocaleState(next);
    persistLocale(next);
  }, []);

  const dict = DICTIONARIES[locale];

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      let text = lookupKey(dict, key);
      if (text === key && locale !== DEFAULT_LOCALE) {
        text = lookupKey(DICTIONARIES[DEFAULT_LOCALE], key);
      }
      if (vars) {
        for (const [varKey, varVal] of Object.entries(vars)) {
          text = text.replace(new RegExp(`\\{${varKey}\\}`, "g"), String(varVal));
        }
      }
      return text;
    },
    [dict, locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, dict, t }),
    [locale, setLocale, dict, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within a LanguageProvider");
  }
  return ctx;
}
