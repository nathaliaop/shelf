import { useEffect, useState } from "react";
import { isWrittenIn } from "@/domain/text";
import { locale, type Locale } from "@/i18n";

/** What Chrome has on a computer: it translates on the device itself, for free, and the text goes nowhere. */
interface Translator {
  translate: (text: string) => Promise<string>;
}
interface Pair {
  sourceLanguage: Locale;
  targetLanguage: Locale;
}
interface Translators {
  availability: (pair: Pair) => Promise<"unavailable" | "downloadable" | "downloading" | "available">;
  create: (pair: Pair) => Promise<Translator>;
}
const built = (): Translators | undefined => (globalThis as { Translator?: Translators }).Translator;

/** The first time it has to be downloaded, which the browser allows only right after a tap. */
const nextTap = (): Promise<void> => new Promise((done) => addEventListener("click", () => done(), { once: true }));

const ready = new Map<string, Promise<Translator | null>>();
function translatorFor(pair: Pair): Promise<Translator | null> {
  const key = `${pair.sourceLanguage}-${pair.targetLanguage}`;
  const known = ready.get(key);
  if (known) return known;
  const made = (async () => {
    const translators = built();
    if (!translators || (await translators.availability(pair)) === "unavailable") return null;
    try {
      return await translators.create(pair);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "NotAllowedError")) throw e;
      await nextTap();
      return translators.create(pair);
    }
  })().catch(() => null);
  ready.set(key, made);
  // Without a network it could not be downloaded: another day it may.
  void made.then((translator) => !translator && ready.delete(key));
  return made;
}

/** Nothing where the browser cannot. */
export async function translate(text: string, to: Locale): Promise<string> {
  const from: Locale = to === "pt" ? "en" : "pt";
  if (isWrittenIn(text, to) || !isWrittenIn(text, from)) return "";
  const translator = await translatorFor({ sourceLanguage: from, targetLanguage: to });
  return (await translator?.translate(text).catch(() => "")) ?? "";
}

const done = new Map<string, string>();
/** The text in your language. As it came until there is a translation, and for good where there is none. */
export function useTranslated(text: string): string {
  const [, arrived] = useState("");
  const lang = locale();
  const key = `${lang}:${text}`;
  useEffect(() => {
    if (!text || done.has(key)) return;
    let gone = false;
    void translate(text, lang).then((said) => {
      if (!said) return;
      done.set(key, said);
      if (!gone) arrived(key);
    });
    return () => void (gone = true);
  }, [text, lang, key]);
  return done.get(key) ?? text;
}
