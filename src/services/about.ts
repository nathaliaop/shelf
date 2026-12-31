import { z } from "zod";
import { useEffect, useState } from "react";
import type { MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "./capabilities";
import { cleanTitle } from "./countries";
import { callApi } from "./http";

const answer = z.object({ about: z.string() });
/** Kept until the page is closed. It is not yours, so it stays out of the diary. */
const kept = new Map<string, string>();

/** What a game is about, asked for when it is opened. Empty while nobody has said. */
export function useAbout(item: MediaItem): string {
  const lang = locale();
  const key = `${lang}:${item.id}`;
  const [about, setAbout] = useState({ key, text: kept.get(key) ?? "" });
  const steam = item.source === "steam" ? item.externalId : (item.deck?.app ?? null);
  const title = cleanTitle(item.title).slice(0, 200);
  useEffect(() => {
    if (STANDALONE || kept.has(key) || !title) return;
    let gone = false;
    callApi(`/api/about?${new URLSearchParams({ title, lang, ...(steam && { steam }) })}`, answer).then(
      ({ about: text }) => {
        kept.set(key, text);
        if (!gone) setAbout({ key, text });
      },
      // The page is whole without it.
      () => {},
    );
    return () => void (gone = true);
  }, [key, lang, steam, title]);
  return about.key === key ? about.text : (kept.get(key) ?? "");
}
