import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseNxLog } from "@/services/imports/nx";
import { parseSwitchCode, switchTitles } from "@/services/imports/switchCode";

// What switch/test/draw.c printed for two games, so the console and the page agree on every byte.
const CODE = "06C18M0014ND01J04U1K70000002H.0PC04V1K8EDG";
const plays = [
  { id: "7EF00011E", mins: 60, firstPlayed: "2017-07-14", lastPlayed: "2023-11-14" },
  { id: "000000010", mins: 1037, firstPlayed: "2017-07-15", lastPlayed: "2023-11-15" },
];

it("reads what the console wrote: the link, the text or the bare code", () => {
  for (const text of [CODE, `SHELF:${CODE}`, `https://shelf.example/#switch=${CODE}\n`]) expect(parseSwitchCode(text)).toEqual(plays);
});

it("refuses a code that lost or changed a character", () => {
  for (const text of ["hello", CODE.slice(0, -1), CODE.slice(0, -3), CODE.replace("6", "7"), CODE.toLowerCase()]) expect(() => parseSwitchCode(text)).toThrow(/broken/);
});

it("names the games, and finds one already brought in from a file", () => {
  const lines = readFileSync("public/switch-games.txt", "utf8").split("\n");
  const names = new Map(lines.map((line) => [line.slice(0, 9), line.slice(9)]));
  const titles = switchTitles(parseSwitchCode(CODE), names);
  expect(titles.map((x) => x.name)).toEqual(["Super Mario Odyssey", "The Legend of Zelda: Breath of the Wild"]);
  expect(switchTitles(parseSwitchCode(CODE), new Map())[0]?.name).toBe("Switch game 0100000000010000");
  // The file spells the same id as a plain number, 0x01007EF00011E000.
  const file = `{"users":[{"titles":[{"id":${0x01007ef00011e000n},"name":"BotW","summary":{"playtime":60}}]}]}`;
  expect(parseNxLog(file)[0]?.id).toBe(titles[1]?.id);
});
