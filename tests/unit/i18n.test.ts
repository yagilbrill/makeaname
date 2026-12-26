import { describe, expect, it } from "vitest";
import he from "@/i18n/dictionaries/he";
import en from "@/i18n/dictionaries/en";
import { createTranslator, interpolate } from "@/i18n/translate";
import { isLocale, localeDirection } from "@/i18n/config";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "string" ? [`${prefix}${k}`] : keys(v as object, `${prefix}${k}.`),
  );
}

function placeholders(dict: object): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (o: object, p = "") => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string") out[`${p}${k}`] = [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      else walk(v as object, `${p}${k}.`);
    }
  };
  walk(dict);
  return out;
}

describe("dictionaries", () => {
  it("English has exactly the same keys as Hebrew", () => {
    expect(keys(en).sort()).toEqual(keys(he).sort());
  });
  it("uses the same placeholders in both languages", () => {
    expect(placeholders(en)).toEqual(placeholders(he));
  });
  it("has no empty strings", () => {
    for (const dict of [he, en]) {
      const empty = keys(dict).filter((k) => !createTranslator(dict)(k as never));
      expect(empty).toEqual([]);
    }
  });
});

describe("translator", () => {
  it("interpolates params", () => {
    expect(interpolate("נותרו {count} אימונים", { count: 3 })).toBe("נותרו 3 אימונים");
  });
  it("leaves unknown placeholders intact", () => {
    expect(interpolate("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
  it("falls back to the key for missing entries", () => {
    expect(createTranslator(he)("missing.key" as never)).toBe("missing.key");
  });
  it("maps locales to directions", () => {
    expect(localeDirection.he).toBe("rtl");
    expect(localeDirection.en).toBe("ltr");
    expect(isLocale("fr")).toBe(false);
  });
});
