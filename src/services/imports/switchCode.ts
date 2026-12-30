import type { IsoDate } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";
import { SWITCH_LINK } from "@/store/routes";
import type { NxTitle } from "./nx";

/**
 * The QR code shown by shelf's own Switch app. switch/source/share.c writes it, so change both together:
 * version, count, then 12 bytes a game (id 5, minutes 3, first day 2, last day 2) and a checksum,
 * with every two bytes spelled as three characters.
 */
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-./:+";
const GAME_BYTES = 12;
const DAY_ZERO = 17167;

export interface SwitchPlay {
  /** The nine digits of a game's id that change from one to the next. */
  id: string;
  mins: number;
  firstPlayed: IsoDate | null;
  lastPlayed: IsoDate | null;
}

function crc16(bytes: number[]): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc;
}

/** Takes the whole link, the "SHELF:" text shown before the console knows the address, or the bare code. */
export function parseSwitchCode(text: string): SwitchPlay[] {
  const code = (text.split(SWITCH_LINK).at(-1) ?? "").trim().replace(/^SHELF:/, "");
  const bytes: number[] = [];
  for (let i = 0; i < code.length; i += 3) {
    const [a = -1, b = -1, c = -1] = [...code.slice(i, i + 3)].map((x) => DIGITS.indexOf(x));
    const pair = (a * DIGITS.length + b) * DIGITS.length + c;
    if (Math.min(a, b, c) < 0 || pair > 0xffff) throw new ReadableError(t().imports.badCode);
    bytes.push(pair >> 8, pair & 255);
  }
  const at = (from: number, size: number): number => bytes.slice(from, from + size).reduce((sum, b) => sum * 256 + b, 0);
  const count = bytes[1] ?? 0;
  const end = 2 + count * GAME_BYTES;
  if (bytes[0] !== 1 || bytes.length !== end + 2 || crc16(bytes.slice(0, end)) !== at(end, 2)) throw new ReadableError(t().imports.badCode);
  const day = (from: number): IsoDate | null => (at(from, 2) ? new Date((at(from, 2) + DAY_ZERO) * 86_400_000).toISOString().slice(0, 10) : null);
  return Array.from({ length: count }, (_, i) => {
    const from = 2 + i * GAME_BYTES;
    return { id: at(from, 5).toString(16).toUpperCase().padStart(9, "0"), mins: at(from + 5, 3), firstPlayed: day(from + 8), lastPlayed: day(from + 10) };
  });
}

/** Whether a scanned text is one of ours, whole. */
export function isSwitchCode(text: string): boolean {
  try {
    return parseSwitchCode(text).length > 0;
  } catch {
    return false;
  }
}

/** Each line is a game's nine digits and its name. Only fetched when a code comes in. */
export async function fetchSwitchNames(): Promise<Map<string, string>> {
  const response = await fetch("/switch-games.txt");
  if (!response.ok) throw new ReadableError(t().imports.noNames);
  return new Map((await response.text()).split("\n").map((line) => [line.slice(0, 9), line.slice(9)]));
}

export const switchTitles = (plays: SwitchPlay[], names: Map<string, string>): NxTitle[] =>
  plays
    .map(({ id, ...play }) => {
      const whole = `0100${id}000`;
      // NX Activity Log writes the same id as a plain number, so a game brought in either way is found again.
      return { ...play, id: String(Number(`0x${whole}`)), name: names.get(id) || t().imports.unknownGame(whole) };
    })
    .sort((a, b) => b.mins - a.mins);
