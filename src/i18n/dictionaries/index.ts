import type { Locale } from "../config";
import type { Dictionary } from "./he";
import he from "./he";
import en from "./en";

const dictionaries: Record<Locale, Dictionary> = { he, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export type { Dictionary };
