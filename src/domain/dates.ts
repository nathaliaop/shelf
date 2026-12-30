import type { IsoDate } from "./types";

const DAY_MS = 86_400_000;

const pad = (n: number): string => String(n).padStart(2, "0");

export const toIso = (d: Date): IsoDate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = (): IsoDate => toIso(new Date());
export const isIsoDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Day number in UTC, so differences never trip over daylight saving. */
const dayNumber = (iso: IsoDate): number => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
export const daysBetween = (from: IsoDate, to: IsoDate): number => dayNumber(to) - dayNumber(from);
export const addDays = (iso: IsoDate, days: number): IsoDate =>
  new Date((dayNumber(iso) + days) * DAY_MS).toISOString().slice(0, 10);

export const yearOf = (iso: IsoDate): number => Number(iso.slice(0, 4));
export const monthOf = (iso: IsoDate): number => Number(iso.slice(5, 7)) - 1;
export const quarterOf = (iso: IsoDate): "Q1" | "Q2" | "Q3" | "Q4" =>
  (["Q1", "Q2", "Q3", "Q4"] as const)[Math.floor(monthOf(iso) / 3)] ?? "Q4";
