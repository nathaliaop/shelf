import { describe, expect, it } from "vitest";
import { makeItem } from "@/domain/factory";
import { addLine, endOfModule, linesOf, withLines } from "@/domain/lessons";
import { finishRun, reachUnit } from "@/domain/mutations";
import { currentRun, progressOf } from "@/domain/progress";

const addLesson = (name: string) => addLine({ kind: "lesson", name });
const DAY = "2026-06-10";

describe("a course typed by hand", () => {
  const course = [addLesson("Brushes"), addLesson("")].reduce((item, add) => add(item), makeItem({ kind: "course", title: "Watercolour" }));
  it("grows one lesson at a time, named or not", () => {
    expect(linesOf(course).map((l) => l.name)).toEqual(["Brushes", ""]);
    expect(progressOf(course)).toMatchObject({ done: 0, total: 2 });
  });
  it("stays open after the last lesson, and goes on when one is added to a finished one", () => {
    const seen = reachUnit(2, DAY)(course);
    expect(seen.status).toBe("active");
    const more = addLesson("Skies")(finishRun(DAY)(seen));
    expect([more.status, progressOf(more)]).toMatchObject(["active", { done: 2, total: 3 }]);
  });
  it("keeps what was ticked when a lesson is written in before it", () => {
    const seen = reachUnit(1, DAY)(course);
    const line = { kind: "lesson" as const, name: "Paper" };
    expect([currentRun(addLine(line, 1)(seen))?.progress, currentRun(addLine(line, 0)(seen))?.progress]).toEqual([1, 2]);
  });
  it("gives the time back when a lesson is unticked", () => {
    const seen = reachUnit(2, DAY)(course);
    expect([currentRun(seen)?.timeMins, currentRun(reachUnit(1, DAY)(seen))?.timeMins]).toEqual([60, 30]);
  });
  it("can have modules, even one still empty, which do not count as lessons", () => {
    const lines = [
      { kind: "module" as const, name: "Basics" },
      { kind: "lesson" as const, name: "Brushes" },
      { kind: "lesson" as const, name: "" },
      { kind: "module" as const, name: "" },
      { kind: "module" as const, name: "Colour" },
    ];
    const written = { ...course, ...withLines(lines) };
    expect(linesOf(written)).toEqual(lines);
    expect(progressOf(written)?.total).toBe(2);
    const at = endOfModule(lines, 0);
    expect(at).toBe(3);
    expect(linesOf(addLine({ kind: "lesson", name: "Paper" }, at)(written)).map((l) => l.name)).toEqual(["Basics", "Brushes", "", "Paper", "", "Colour"]);
    expect(linesOf(addLesson("Red")(written)).at(-1)).toEqual({ kind: "lesson", name: "Red" });
  });
});
