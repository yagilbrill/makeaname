import { portalCookieName } from "@/lib/portal";

export const locales = ["he", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "he";
export const LOCALE_COOKIE = portalCookieName("locale");

export const localeDirection: Record<Locale, "rtl" | "ltr"> = {
  he: "rtl",
  en: "ltr",
};

/** BCP-47 tags used for Intl formatting (Israeli conventions in both languages). */
export const intlLocale: Record<Locale, string> = {
  he: "he-IL",
  en: "en-IL",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
