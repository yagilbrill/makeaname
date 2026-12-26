import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { defaultLocale, isLocale, LOCALE_COOKIE, localeDirection, type Locale } from "./config";
import { getDictionary } from "./dictionaries";
import { createTranslator } from "./translate";

/** Locale for the current request: cookie → default (he). */
export const getLocale = cache(async (): Promise<Locale> => {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
});

export const getI18n = cache(async () => {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return { locale, dir: localeDirection[locale], dict, t: createTranslator(dict) };
});
