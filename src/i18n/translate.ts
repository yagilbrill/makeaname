import type { Dictionary } from "./dictionaries/he";

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TranslationKey = Leaves<Dictionary>;
export type TranslateParams = Record<string, string | number>;
export type Translate = (key: TranslationKey, params?: TranslateParams) => string;

export function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function lookup(dict: Dictionary, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split(".")) {
    if (node && typeof node === "object" && part in node) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof node === "string" ? node : undefined;
}

export function createTranslator(dict: Dictionary): Translate {
  return (key, params) => interpolate(lookup(dict, key) ?? key, params);
}

/** Translate a dynamic key (e.g. a status from the DB) with a fallback. */
export function translateDynamic(
  dict: Dictionary,
  key: string,
  params?: TranslateParams,
  fallback?: string,
): string {
  const value = lookup(dict, key);
  return value === undefined ? (fallback ?? key) : interpolate(value, params);
}
