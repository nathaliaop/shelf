import { z } from "zod";
import { EDITION_CODE } from "@/domain/text";
import { STANDALONE } from "../capabilities";
import { callApi } from "../http";
import type { Past } from "./history";

const AT_ONCE = 6;
const answer = z.object({ url: z.string().nullable() });

export const hasIsbn = (past: Past): boolean => !STANDALONE && past.kind === "book" && EDITION_CODE.test(past.isbn);

/** The file says which edition each book is, so each gets the cover of that very one. Without an answer it stays as it was. */
export async function withIsbnCovers(all: Past[], onStep: () => void): Promise<Past[]> {
  const covered = [...all];
  let next = 0;
  const work = async (): Promise<void> => {
    for (let i = next++; i < all.length; i = next++) {
      const past = all[i]!;
      if (!hasIsbn(past)) continue;
      const found = await callApi(`/api/covers/isbn?isbn=${past.isbn}`, answer).catch(() => null);
      if (found?.url) covered[i] = { ...past, coverUrl: found.url };
      onStep();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return covered;
}
