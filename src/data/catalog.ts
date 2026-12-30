import type { SearchHit } from "@/services/search/types";
import type { Category } from "@/domain/types";

type Entry = Pick<SearchHit, "title" | "creator" | "year"> & Partial<SearchHit> & { category: Category };

/** A few titles to search when there is no network, so Add always has something to show. */
const ENTRIES: Entry[] = [
  { category: "books", kind: "book_fiction", title: "Norwegian Wood", country: "JP", creator: "Haruki Murakami", year: 1987, totalUnits: 296 },
  { category: "books", kind: "book_technical", title: "System Design Interview", country: "US", creator: "Alex Xu", year: 2020, totalUnits: 322 },
  { category: "books", kind: "book_nonfiction", title: "How to Do Nothing", country: "US", creator: "Jenny Odell", year: 2019, totalUnits: 256 },
  { category: "manga", kind: "manga", title: "ブルーピリオド", country: "JP", subtitle: "Blue Period", creator: "Tsubasa Yamaguchi", year: 2017, totalUnits: 74, totalVolumes: 15 },
  { category: "manga", kind: "manga", title: "ひらやすみ", country: "JP", subtitle: "Hirayasumi", creator: "Keigo Shinzo", year: 2021, totalUnits: 80, totalVolumes: 8 },
  { category: "movies", kind: "movie", title: "Anatomy of a Fall", country: "FR", creator: "Justine Triet", year: 2023, minsPerUnit: 151 },
  { category: "movies", kind: "movie", title: "In the Mood for Love", country: "HK", creator: "Wong Kar-wai", year: 2000, minsPerUnit: 98 },
  { category: "tv", kind: "tv", title: "Pachinko", country: "US", creator: "Soo Hugh", year: 2022 },
  { category: "anime", kind: "anime_tv", title: "Odd Taxi", country: "JP", creator: "OLM / P.I.C.S.", year: 2021 },
  { category: "anime", kind: "anime_movie", title: "The Boy and the Heron", country: "JP", creator: "Hayao Miyazaki", year: 2023, minsPerUnit: 124 },
  { category: "games", kind: "game", title: "Balatro", country: "CA", creator: "LocalThunk", year: 2024 },
  { category: "games", kind: "game", title: "Sea of Stars", country: "CA", creator: "Sabotage Studio", year: 2023 },
  { category: "courses", kind: "course", title: "CSS for JavaScript Developers", creator: "Josh W. Comeau", year: 2024, provider: "Video", totalUnits: 32, minsPerUnit: 25 },
  { category: "courses", kind: "course", title: "Japanese N4 Grammar", creator: "ToKini Andy", year: 2023, provider: "YouTube", totalUnits: 23, minsPerUnit: 35 },
];

export function searchCatalog(query: string, category: Category): SearchHit[] {
  const q = query.trim().toLowerCase();
  return ENTRIES.filter((e) => e.category === category && (!q || `${e.title} ${e.subtitle ?? ""} ${e.creator}`.toLowerCase().includes(q))).map(
    ({ category: _category, ...entry }) => ({ source: "manual", externalId: null, subtitle: "", coverUrl: null, ...entry }) as SearchHit,
  );
}
