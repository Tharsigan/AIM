export type Locale = "en" | "ta";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "aim_locale";
export const LOCALE_COOKIE_KEY = "aim_locale";

export const SUPPORTED_LOCALES: { code: Locale; label: string; nativeLabel: string }[] = [
  { code: "en", label: "EN", nativeLabel: "English" },
  { code: "ta", label: "தமிழ்", nativeLabel: "தமிழ்" },
];

export function isValidLocale(value: unknown): value is Locale {
  return value === "en" || value === "ta";
}
