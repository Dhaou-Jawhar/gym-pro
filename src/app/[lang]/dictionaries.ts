import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import type fr from "./dictionaries/fr.json";

const dictionaries = {
  fr: () => import("./dictionaries/fr.json").then((m) => m.default),
  ar: () => import("./dictionaries/ar.json").then((m) => m.default),
};

export type Locale = keyof typeof dictionaries;
export type Dictionary = typeof fr;
export const locales = Object.keys(dictionaries) as Locale[];

const hasLocale = (locale: string): locale is Locale => locale in dictionaries;

export async function getDictionary(): Promise<Dictionary> {
  const locale = await lang();
  if (!hasLocale(locale)) notFound();
  return dictionaries[locale]();
}
