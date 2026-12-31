import { z } from "zod";
import { isBook } from "@/domain/kinds";
import { isIn } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { STANDALONE } from "./capabilities";
import { callApi } from "./http";

const lengthSchema = z.object({ mins: z.number().int().positive().nullable() });
const tried = new Set<string>();

export async function lookupAudioMins(title: string, creator: string): Promise<number | null> {
  if (STANDALONE || !title.trim()) return null;
  const params = new URLSearchParams({ title: title.slice(0, 200), author: (creator.split(" & ")[0] ?? "").slice(0, 200) });
  return (await callApi(`/api/audiobook?${params}`, lengthSchema)).mins;
}

/** Looks up how long each audiobook is, once and quietly. A length you typed stays. */
export async function findAudioLengths(items: MediaItem[]): Promise<void> {
  if (STANDALONE) return;
  for (const { id, title, creator } of items.filter((i) => isBook(i) && isIn(i, "Audiobook") && !i.audioMins && !tried.has(i.id))) {
    tried.add(id);
    try {
      const mins = await lookupAudioMins(title, creator);
      if (mins) editItem(id, (i) => ({ ...i, audioMins: i.audioMins ?? mins }));
    } catch {
      continue;
    }
  }
}
