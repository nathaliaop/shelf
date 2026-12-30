import { en, type Messages } from "./en";
import { pt } from "./pt";

export type { Messages } from "./en";
export const LOCALES = { en, pt } as const;
export type Locale = keyof typeof LOCALES;
export type LanguageChoice = "auto" | Locale;

let current: Locale = "en";

/**
 * The words in the language on screen. Call it where the text is used, never at the top of a file:
 * `ShelfApp` sets the language and redraws everything when it changes.
 */
export const t = (): Messages => LOCALES[current];
export const locale = (): Locale => current;
export const setLocale = (next: Locale): void => void (current = next);

/** "Same as device" is Portuguese for Portuguese speakers and English for everyone else. */
export function resolveLocale(choice: LanguageChoice, device = globalThis.navigator?.language ?? "en"): Locale {
  if (choice !== "auto") return choice;
  return device.toLowerCase().startsWith("pt") ? "pt" : "en";
}

export const LANGUAGES = (Object.keys(LOCALES) as Locale[]).map((value) => ({ value, label: LOCALES[value].languageName }));
