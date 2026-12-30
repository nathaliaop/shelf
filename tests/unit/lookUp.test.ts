import { beforeEach, describe, expect, it, vi } from "vitest";
import { editionCovers } from "@/services/editionCovers";
import { emptyPast } from "@/services/imports/history";
import { lookUpAll } from "@/services/imports/lookUp";
import { searchTitles } from "@/services/search";
import type { SearchHit } from "@/services/search/types";

vi.mock("@/services/search", () => ({ searchTitles: vi.fn(), fetchDetails: vi.fn(async () => null) }));
vi.mock("@/services/editionCovers", () => ({ editionCovers: vi.fn() }));

const work = (title: string, creator: string) => ({ title, creator, subtitle: "", coverUrl: "", externalId: title }) as SearchHit;
const book = (title: string, creator: string) => ({ ...emptyPast("book", title), creator });

describe("a translation the search only knows by its original name", () => {
  beforeEach(() => {
    vi.mocked(searchTitles).mockImplementation(async (q) => (q === "Steven Pinker" ? [work("The Blank Slate", "Steven Pinker"), work("The Better Angels of Our Nature", "Steven Pinker")] : []));
    vi.mocked(editionCovers).mockImplementation(async (hit) =>
      hit.externalId?.startsWith("The Better") ? [{ url: "https://covers/pt.jpg", title: "Anjos Bons da Nossa Natureza", edition: "", year: 2013 }] : [{ url: "https://covers/no.jpg", title: "Tábula Rasa", edition: "", year: 2004 }],
    );
  });

  it("is found among the editions of the author's books, with the cover of that edition", async () => {
    const [found] = await lookUpAll([book("Os anjos bons da nossa natureza — Por que a violência diminuiu", "Steven Pinker")], "BR", () => {});
    expect(found?.hit).toMatchObject({ coverUrl: "https://covers/pt.jpg", subtitle: "The Better Angels of Our Nature" });
  });

  it("stays without a match when no edition has its name", async () => {
    const [found] = await lookUpAll([book("Outro livro qualquer", "Steven Pinker")], "BR", () => {});
    expect(found?.hit).toBeUndefined();
  });
});
