import { dlcsToCheck } from "./dlc";
import { gapsOf } from "./gaps";
import type { MediaItem } from "./types";

/** Whether "What is missing" has anything in it: a cover, a date, a country, or a DLC nobody checked. */
export const hasPending = (items: MediaItem[]): boolean => gapsOf(items).length > 0 || dlcsToCheck(items).length > 0;
