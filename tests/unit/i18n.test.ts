import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALES, resolveLocale, setLocale, t } from "@/i18n";
import { serverErrorText, SERVER_ERRORS } from "@/i18n/errors";
import { airLabel, episodeTitle, hours, longDate, monthTitle, percentText, progressLabel, shortDate, wholeNumber } from "@/i18n/format";

afterEach(() => setLocale("en"));

type Leaf = [path: string, value: unknown];
const leaves = (value: unknown, path = ""): Leaf[] =>
  value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k)) : [[path, value]];
/** Calls a phrase with stand-ins that are easy to spot in the answer. */
const say = (phrase: unknown, n: number): string => {
  if (typeof phrase !== "function") return String(phrase);
  try {
    return String(phrase(...Array(phrase.length).fill(n)));
  } catch {
    return String(phrase(...Array(phrase.length).fill("Q2")));
  }
};

describe("the two languages", () => {
  it("say exactly the same things", () => {
    expect(leaves(LOCALES.pt).map(([p]) => p)).toEqual(leaves(LOCALES.en).map(([p]) => p));
  });
  it("leave no phrase empty or half filled in, for one and for many", () => {
    for (const locale of ["en", "pt"] as const)
      for (const [path, phrase] of leaves(LOCALES[locale])) for (const n of [1, 5]) expect(say(phrase, n), `${locale} ${path}`).toMatch(/^(?!.*(undefined|null|NaN|\[object)).*\S/);
  });
  it("mention every value they are given, in both", () => {
    for (const [path, phrase] of leaves(LOCALES.en)) {
      if (typeof phrase !== "function") continue;
      const other = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], LOCALES.pt);
      expect(/\d/.test(say(other, 5)), path).toBe(/\d/.test(say(phrase, 5)));
    }
  });
  it("only share the words that really are the same", () => {
    const same = leaves(LOCALES.en)
      .filter(([path, phrase]) => typeof phrase === "string" && path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], LOCALES.pt) === phrase)
      .map(([path]) => path);
    expect(same.sort()).toEqual(["add.types.anime", "detail.dlcs", "detail.players.bronze.0", "detail.volume", "formats.Digital", "imports.historyApps", "read.hoursBox", "read.minutesBox", "settings.switch1", "stats.volumes", "tabs.complete", "units.minutes.short", "units.percent.short"]);
  });
  it("are picked from the choice, then from the device", () => {
    expect(resolveLocale("auto", "pt-PT")).toBe("pt");
    expect(resolveLocale("auto", "fr-FR")).toBe("en");
    expect(resolveLocale("en", "pt-BR")).toBe("en");
  });
  it("explain every server error", () => {
    for (const locale of ["en", "pt"] as const) {
      setLocale(locale);
      for (const code of SERVER_ERRORS) expect(serverErrorText(code, "TMDB")).toMatch(/\.$/);
    }
    expect(serverErrorText("slow_down", "RAWG")).toContain("RAWG");
  });
});

describe("dates and numbers", () => {
  it("in English", () => {
    expect([shortDate("2026-02-09"), longDate("2026-02-09"), monthTitle("2026-02")]).toEqual(["Feb 9", "Feb 9, 2026", "February 2026"]);
    expect([30, 90, 600, 25_000, 0].map(hours)).toEqual(["30m", "1.5h", "10h", "417h", "0h"]);
    expect(progressLabel({ done: 4, total: 10, percent: 40, unit: "episodes" })).toBe("4/10 eps");
    expect(progressLabel({ done: 4, total: null, percent: null, unit: "pages" })).toBe("4 p");
    expect(progressLabel({ done: 35, total: 100, percent: 35, unit: "percent" })).toBe("35%");
    expect(progressLabel({ done: 200, total: 660, percent: 30, unit: "minutes" })).toBe("3h 20m of 11h");
  });
  it("in Portuguese", () => {
    setLocale("pt");
    expect([shortDate("2026-02-09"), longDate("2026-02-09"), monthTitle("2026-02")]).toEqual(["9 fev", "9 fev 2026", "Fevereiro de 2026"]);
    expect([hours(90), percentText(3.2), wholeNumber(12345)]).toEqual(["1,5h", "3,2%", "12.345"]);
    expect(t().overview.trips(1, "Lucas")).toBe("1 ida ao cinema, quase sempre com Lucas");
  });
  it("says when an episode airs", () => {
    expect(["2026-12-21", "2026-12-24", "2027-01-09"].map((d) => airLabel(d, "2026-12-20"))).toEqual(["tomorrow", "Thu", "Jan 9"]);
  });
  it("names episodes nobody named, however they were saved", () => {
    setLocale("pt");
    expect(["", "Episode 3", "Episódio 3"].map((title) => episodeTitle({ number: 3, title }))).toEqual(Array(3).fill("Episódio 3"));
    expect(episodeTitle({ number: 3, title: "Attila" })).toBe("Attila");
  });
});

describe("the screens", () => {
  const files = ["src/features", "src/ui"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => `${dir}/${f}`));
  /** Same in every language: the app's name and proper names. */
  const ALLOWED = ["shelf", "Steam ID", "TMDB", "Valve", "h", "m"];
  const SPOKEN = ["label", "title", "aria-label", "placeholder", "hint", "alt"];

  it.each(files)("%s takes its words from i18n", (file) => {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const found: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isJsxText(node)) found.push(node.text.trim());
      if (ts.isJsxAttribute(node) && SPOKEN.includes(node.name.getText()) && node.initializer && ts.isStringLiteral(node.initializer)) found.push(node.initializer.text);
      // Prose anywhere else: a capital letter, then words.
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && /^[A-Z][a-z]+( [a-z]+)+/.test(node.text)) found.push(node.text);
      ts.forEachChild(node, visit);
    };
    visit(source);
    expect(found.filter((text) => /\p{L}{2}|^\p{L}$/u.test(text) && !ALLOWED.includes(text) && !text.startsWith("http"))).toEqual([]);
  });
});
