import { reopen } from "./mutations";
import type { MediaItem } from "./types";

/** A course as it is written down: modules are headings over the lessons that follow them. */
export interface Line {
  kind: "lesson" | "module";
  /** Blank when it only has a number. */
  name: string;
}
type Written = Pick<MediaItem, "totalUnits" | "lessonTitles" | "modules">;

export function linesOf(item: Written): Line[] {
  const total = item.totalUnits ?? 0;
  const lines: Line[] = [];
  for (let n = 1; n <= total + 1; n++) {
    for (const m of item.modules) if (Math.min(m.before, total + 1) === n) lines.push({ kind: "module", name: m.title });
    if (n <= total) lines.push({ kind: "lesson", name: item.lessonTitles[String(n)] ?? "" });
  }
  return lines;
}

export function withLines(lines: Line[]): Written {
  const lessonTitles: Record<string, string> = {};
  const modules: MediaItem["modules"] = [];
  let count = 0;
  for (const { kind, name } of lines) {
    if (kind === "module") modules.push({ before: count + 1, title: name });
    else if (++count && name) lessonTitles[String(count)] = name;
  }
  return { totalUnits: count || null, lessonTitles, modules };
}

/** Lines with the number each one has among its kind. */
export function numbered(lines: Line[]): (Line & { number: number })[] {
  const count = { lesson: 0, module: 0 };
  return lines.map((line) => ({ ...line, number: ++count[line.kind] }));
}

/** Where a new lesson goes: after the last one of the module at `at`. */
export function endOfModule(lines: Line[], at: number): number {
  const next = lines.findIndex((line, i) => i > at && line.kind === "module");
  return next < 0 ? lines.length : next;
}

/** One more, at the end unless told where. What was ticked stays ticked, and a course you had finished goes on. */
export const addLine =
  (line: Line, at?: number) =>
  (item: MediaItem): MediaItem => {
    const lines = linesOf(item);
    const place = at ?? lines.length;
    const longer = { ...item, ...withLines(lines.toSpliced(place, 0, line)) };
    const open = item.status === "finished" ? reopen(longer) : longer;
    const before = lines.slice(0, place).filter((l) => l.kind === "lesson").length;
    // Lessons are ticked in order, so one written in among those already seen counts as seen.
    const runs = open.runs.map((run, i) => (line.kind === "lesson" && i === open.runs.length - 1 && before < run.progress ? { ...run, progress: run.progress + 1 } : run));
    return { ...open, runs };
  };
