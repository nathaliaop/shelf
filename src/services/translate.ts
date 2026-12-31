import { useEffect, useState } from "react";
import { isWrittenIn } from "@/domain/text";
import { locale, type Locale } from "@/i18n";
import { asText, lasting } from "./lasting";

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

const other = (lang: Locale): Locale => (lang === "pt" ? "en" : "pt");
const needed = (text: string, to: Locale): boolean => !isWrittenIn(text, to) && isWrittenIn(text, other(to));

/** Nothing where the browser cannot. */
export async function translate(text: string, to: Locale): Promise<string> {
  if (!needed(text, to)) return "";
  const translator = await translatorFor({ sourceLanguage: other(to), targetLanguage: to });
  return (await translator?.translate(text).catch(() => "")) ?? "";
}

const done = lasting("shelf:translated", asText);
/** What came back with nothing: shown as it is, without waiting again. */
const none = new Set<string>();
const PATIENCE = 1500;
/**
 * The text in your language, or as it came where there is no translation. Null while it is not known yet: for a moment,
 * so a text does not change under your eyes, but a translator still to be downloaded is not waited for.
 */
export function useTranslated(text: string | null): string | null {
  const [, arrived] = useState("");
  const [late, setLate] = useState("");
  const lang = locale();
  const key = `${lang}:${text ?? ""}`;
  useEffect(() => {
    if (!text || done.get(key) !== undefined) return;
    let gone = false;
    const timer = setTimeout(() => setLate(key), PATIENCE);
    void translate(text, lang).then((said) => {
      if (said) done.set(key, said);
      else none.add(key);
      if (!gone) arrived(key);
    });
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [text, lang, key]);
  if (!text) return text;
  const said = done.get(key);
  if (said !== undefined) return said;
  return built() && needed(text, lang) && late !== key && !none.has(key) ? null : text;
}
