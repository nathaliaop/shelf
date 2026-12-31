import type { MediaItem, PlanItem, Run } from "@/domain/types";

/** The demo shelf, carried over from the planning prototype. `sample.ts` turns it into a library. */
export interface SampleSeries {
  season: number;
  total: number;
  watched: number;
  mins: number;
  /** Episode number -> title, where known. */
  titles: Record<string, string>;
  /** Episodes that are out and not watched yet. */
  ready: number;
}
type SampleRun = Pick<Run, "id" | "number" | "startedAt" | "finishedAt" | "progress" | "timeMins"> & Partial<Run>;
export type SampleRecord = Pick<MediaItem, "id" | "kind" | "title"> & Partial<Omit<MediaItem, "runs">> & { runs: SampleRun[]; series?: SampleSeries };

export const SAMPLE_RECORDS: SampleRecord[] = [
  {
    id: "b-piranesi",
    kind: "book_fiction",
    title: "Piranesi",
    country: "GB",
    creator: "Susanna Clarke",
    year: 2020,
    art: {
      motif: "arch",
      tone: 4
    },
    format: "Physical",
    status: "active",
    favorite: true,
    totalUnits: 245,
    highlights: [
      { id: "q1", text: "The Beauty of the House is immeasurable; its Kindness infinite.", note: "Read this one again at the end.", chapter: "", page: "5", at: "2026-11-30", kind: "quote", starred: true, synced: false, edited: false, done: false },
    ],
    runs: [
      {
        id: "b-piranesi-r1",
        number: 1,
        startedAt: "2026-12-03",
        finishedAt: null,
        progress: 168,
        timeMins: 260,
        notes: "Slow chapters before sleep. Love the quiet journal voice."
      }
    ]
  },
  {
    id: "b-konbini",
    kind: "book_fiction",
    title: "コンビニ人間",
    country: "JP",
    subtitle: "Convenience Store Woman",
    creator: "Sayaka Murata",
    year: 2016,
    art: {
      motif: "grid",
      tone: 5
    },
    format: "Ebook",
    status: "active",
    totalUnits: 163,
    reader: { id: "sample-konbini", stamp: "sample", at: "2026-12-01T00:00:00.000Z", state: "active", percent: 52, timeMins: 190 },
    highlights: [
      { id: "q1", text: "コンビニエンスストアは、音で満ちている。", note: "The first line. The whole shop is a sound.", chapter: "", page: "1", at: "2026-11-30", kind: "quote", starred: true, synced: true, edited: false, done: false },
    ],
    runs: [
      {
        id: "b-konbini-r1",
        number: 1,
        startedAt: "2026-11-28",
        finishedAt: null,
        progress: 84,
        percent: 52,

        timeMins: 190,
        notes: "Reading in Japanese with light dictionary lookups."
      }
    ]
  },
  {
    id: "b-lhdark",
    kind: "book_fiction",
    title: "The Left Hand of Darkness",
    country: "US",
    creator: "Ursula K. Le Guin",
    year: 1969,
    art: {
      motif: "moon",
      tone: 7
    },
    format: "Physical",
    status: "finished",
    favorite: true,
    totalUnits: 304,
    highlights: [
      { id: "q1", text: "It is good to have an end to journey toward; but it is the journey that matters, in the end.", note: "", chapter: "", page: "220", at: "2026-11-30", kind: "quote", starred: true, synced: false, edited: false, done: false },
    ],
    runs: [
      {
        id: "b-lhdark-r1",
        number: 1,
        startedAt: "2021-07-04",
        finishedAt: "2021-07-21",
        progress: 304,
        timeMins: 460,
        notes: "First read; took a few chapters to settle into Gethen."
      },
      {
        id: "b-lhdark-r2",
        number: 2,
        startedAt: "2026-09-10",
        finishedAt: "2026-09-26",
        progress: 304,
        timeMins: 410,
        notes: "Even warmer and sharper the second time."
      }
    ]
  },
  {
    id: "b-pachinko",
    kind: "book_fiction",
    title: "Pachinko",
    country: "US",
    creator: "Min Jin Lee",
    year: 2017,
    art: {
      motif: "wave",
      tone: 0
    },
    format: "Audiobook",
    status: "finished",
    favorite: true,
    audioMins: 1105,
    totalUnits: 490,
    runs: [
      {
        id: "b-pachinko-r1",
        number: 1,
        startedAt: "2026-04-02",
        finishedAt: "2026-04-28",
        progress: 490,
        timeMins: 1105,
        notes: "Listened on morning walks."
      }
    ]
  },
  {
    id: "b-klara",
    kind: "book_fiction",
    title: "Klara and the Sun",
    country: "GB",
    creator: "Kazuo Ishiguro",
    year: 2021,
    format: "Physical",
    status: "finished",
    totalUnits: 307,
    runs: [
      {
        id: "b-klara-r1",
        number: 1,
        startedAt: "2025-10-08",
        finishedAt: "2025-10-20",
        progress: 307,
        timeMins: 390
      }
    ]
  },
  {
    id: "b-hailmary",
    kind: "book_fiction",
    title: "Project Hail Mary",
    country: "US",
    creator: "Andy Weir",
    year: 2021,
    art: {
      motif: "sun",
      tone: 6
    },
    format: "Audiobook",
    status: "queued",
    audioMins: 970,
    totalUnits: 476,
    runs: []
  },
  {
    id: "b-doet",
    kind: "book_nonfiction",
    title: "The Design of Everyday Things",
    country: "US",
    creator: "Don Norman",
    year: 2013,
    art: {
      motif: "door",
      tone: 6
    },
    format: "Physical",
    alsoIn: [{ format: "Audiobook", edition: "" }],
    audioMins: 705,
    status: "active",
    totalUnits: 347,
    highlights: [
      { id: "q1", text: "Good design is actually a lot harder to notice than poor design, in part because good designs fit our needs so well that the design is invisible.", note: "Show this at work.", chapter: "", page: null, at: "2026-11-30", kind: "quote", starred: false, synced: false, edited: false, done: false },
    ],
    runs: [
      {
        id: "b-doet-r1",
        number: 1,
        startedAt: "2026-11-12",
        finishedAt: null,
        progress: 210,
        timeMins: 400,
        notes: "Great chapters on signifiers and constraints."
      }
    ]
  },
  {
    id: "b-sweetgrass",
    kind: "book_nonfiction",
    title: "Braiding Sweetgrass",
    country: "US",
    creator: "Robin Wall Kimmerer",
    year: 2013,
    art: {
      motif: "leaf",
      tone: 3
    },
    format: "Audiobook",
    status: "finished",
    favorite: true,
    audioMins: 970,
    totalUnits: 391,
    highlights: [
      { id: "q1", text: "All flourishing is mutual.", note: "", chapter: "", page: null, at: "2026-11-30", kind: "quote", starred: true, synced: false, edited: false, done: false },
    ],
    runs: [
      {
        id: "b-sweetgrass-r1",
        number: 1,
        startedAt: "2026-06-05",
        finishedAt: "2026-07-02",
        progress: 391,
        timeMins: 970,
        notes: "Read by the author — deeply calming."
      }
    ]
  },
  {
    id: "b-4000w",
    kind: "book_nonfiction",
    title: "Four Thousand Weeks",
    country: "GB",
    creator: "Oliver Burkeman",
    year: 2021,
    format: "Ebook",
    status: "finished",
    totalUnits: 288,
    reader: { id: "sample-4000w", stamp: "sample", at: "2026-12-01T00:00:00.000Z", state: "finished", percent: 100, timeMins: 0 },
    highlights: [
      { id: "q1", text: "The average human lifespan is absurdly, terrifyingly, insultingly short.", note: "The café test: about four thousand of these.", chapter: "Introduction", page: "3", at: "2026-11-30", kind: "quote", starred: true, synced: true, edited: false, done: false },
      { id: "q2", text: "Productivity is a trap.", note: "", chapter: "Introduction", page: "13", at: "2026-11-30", kind: "quote", starred: false, synced: true, edited: false, done: false },
      { id: "q3", text: "Parkinson’s law", note: "Where does it come from?", chapter: "The Efficiency Trap", page: "41", at: "2026-11-30", kind: "lookup", starred: false, synced: true, edited: false, done: false },
    ],
    runs: [
      {
        id: "b-4000w-r1",
        number: 1,
        startedAt: "2026-01-14",
        finishedAt: "2026-01-29",
        progress: 288,
        timeMins: 345
      }
    ]
  },
  {
    id: "b-sleep",
    kind: "book_nonfiction",
    title: "Why We Sleep",
    country: "GB",
    creator: "Matthew Walker",
    year: 2017,
    format: "Physical",
    status: "queued",
    totalUnits: 360,
    runs: []
  },
  {
    id: "b-ddia",
    kind: "book_technical",
    title: "Designing Data-Intensive Applications",
    country: "DE",
    creator: "Martin Kleppmann",
    year: 2017,
    art: {
      motif: "wave",
      tone: 1
    },
    format: "Physical",
    status: "active",
    favorite: true,
    totalUnits: 611,
    runs: [
      {
        id: "b-ddia-r1",
        number: 1,
        startedAt: "2026-08-18",
        finishedAt: null,
        progress: 412,
        timeMins: 1170,
        notes: "Taking handwritten notes through Part II (Distributed Data)."
      }
    ]
  },
  {
    id: "b-interpreters",
    kind: "book_technical",
    title: "Crafting Interpreters",
    country: "US",
    creator: "Robert Nystrom",
    year: 2021,
    art: {
      motif: "peak",
      tone: 3
    },
    format: "Ebook",
    status: "finished",
    favorite: true,
    totalUnits: 639,
    runs: [
      {
        id: "b-interpreters-r1",
        number: 1,
        startedAt: "2026-02-04",
        finishedAt: "2026-05-19",
        progress: 639,
        timeMins: 1440,
        notes: "Built both jlox and clox."
      }
    ]
  },
  {
    id: "b-posd",
    kind: "book_technical",
    title: "A Philosophy of Software Design",
    country: "US",
    creator: "John Ousterhout",
    year: 2021,
    art: {
      motif: "eye",
      tone: 7
    },
    format: "Physical",
    status: "finished",
    totalUnits: 190,
    runs: [
      {
        id: "b-posd-r1",
        number: 1,
        startedAt: "2026-10-03",
        finishedAt: "2026-10-14",
        progress: 190,
        timeMins: 315,
        notes: "Short, dense, re-readable."
      }
    ]
  },
  {
    id: "b-dbint",
    kind: "book_technical",
    title: "Database Internals",
    creator: "Alex Petrov",
    year: 2019,
    format: "Ebook",
    status: "queued",
    totalUnits: 373,
    runs: []
  },
  {
    id: "m-yotsuba",
    kind: "manga",
    title: "よつばと！",
    format: "Physical",
    country: "JP",
    subtitle: "Yotsuba&!",
    creator: "Kiyohiko Azuma",
    year: 2003,
    art: {
      motif: "sun",
      tone: 5
    },
    status: "active",
    favorite: true,
    totalUnits: 108,
    totalVolumes: 15,
    currentVolume: 11,
    runs: [
      {
        id: "m-yotsuba-r1",
        number: 1,
        startedAt: "2026-05-11",
        finishedAt: null,
        progress: 74,
        timeMins: 520,
        notes: "Perfect cozy Japanese reading."
      }
    ]
  },
  {
    id: "m-frieren",
    kind: "manga",
    title: "葬送のフリーレン",
    format: "Digital",
    country: "JP",
    subtitle: "Frieren: Beyond Journey's End",
    creator: "Kanehito Yamada",
    year: 2020,
    status: "active",
    favorite: true,
    totalUnits: 136,
    totalVolumes: 13,
    currentVolume: 13,
    runs: [
      {
        id: "m-frieren-r1",
        number: 1,
        startedAt: "2026-03-02",
        finishedAt: null,
        progress: 131,
        timeMins: 680,
        notes: "Almost caught up to serialization."
      }
    ]
  },
  {
    id: "m-meshi",
    kind: "manga",
    title: "ダンジョン飯",
    format: "Physical",
    country: "JP",
    subtitle: "Delicious in Dungeon",
    creator: "Ryoko Kui",
    year: 2014,
    status: "finished",
    favorite: true,
    totalUnits: 97,
    totalVolumes: 14,
    currentVolume: 14,
    runs: [
      {
        id: "m-meshi-r1",
        number: 1,
        startedAt: "2026-06-18",
        finishedAt: "2026-08-29",
        progress: 97,
        timeMins: 740,
        notes: "Tightest worldbuilding from start to finish."
      }
    ]
  },
  {
    id: "m-witchhat",
    kind: "manga",
    title: "とんがり帽子のアトリエ",
    format: "Digital",
    country: "JP",
    subtitle: "Witch Hat Atelier",
    creator: "Kamome Shirahama",
    year: 2016,
    status: "queued",
    totalUnits: 82,
    totalVolumes: 13,
    runs: []
  },
  {
    id: "tv-severance",
    kind: "tv",
    title: "Severance",
    country: "US",
    creator: "Dan Erickson",
    year: 2022,
    art: {
      motif: "door",
      tone: 0
    },
    status: "active",
    favorite: true,
    runs: [
      {
        id: "tv-severance-r1",
        number: 1,
        startedAt: "2026-11-18",
        finishedAt: null,
        progress: 4,
        timeMins: 625,
        notes: "Includes S1 rewatch earlier in November."
      }
    ],
    series: {
      season: 2,
      total: 10,
      watched: 4,
      mins: 48,
      titles: {
        "1": "Hello, Ms. Cobel",
        "2": "Goodbye, Mrs. Selvig",
        "3": "Who Is Alive?",
        "4": "Woe's Hollow",
        "5": "Trojan's Horse",
        "6": "Attila",
        "7": "Chikhai Bardo"
      },
      ready: 2
    }
  },
  {
    id: "tv-slowhorses",
    kind: "tv",
    title: "Slow Horses",
    country: "GB",
    creator: "Will Smith",
    year: 2022,
    art: {
      motif: "grid",
      tone: 1
    },
    status: "active",
    runs: [
      {
        id: "tv-slowhorses-r1",
        number: 1,
        startedAt: "2026-11-30",
        finishedAt: null,
        progress: 3,
        timeMins: 138
      }
    ],
    series: {
      season: 5,
      total: 6,
      watched: 3,
      mins: 48,
      titles: {
        "1": "Bad Dates",
        "2": "Incommunicado",
        "3": "Tall Tales",
        "4": "Missiles",
        "5": "Circus"
      },
      ready: 1
    }
  },
  {
    id: "tv-shogun",
    kind: "tv",
    title: "Shōgun",
    country: "US",
    creator: "Rachel Kondo & Justin Marks",
    year: 2024,
    art: {
      motif: "wave",
      tone: 0
    },
    status: "finished",
    favorite: true,
    runs: [
      {
        id: "tv-shogun-r1",
        number: 1,
        startedAt: "2026-03-08",
        finishedAt: "2026-04-12",
        progress: 10,
        timeMins: 590,
        notes: "Extraordinary pacing and lighting."
      }
    ],
    series: {
      season: 1,
      total: 10,
      watched: 10,
      mins: 59,
      titles: {},
      ready: 0
    }
  },
  {
    id: "tv-andor",
    kind: "tv",
    title: "Andor",
    withWhom: ["Lucas"],
    country: "US",
    creator: "Tony Gilroy",
    year: 2022,
    status: "queued",
    runs: [],
    series: {
      season: 2,
      total: 12,
      watched: 0,
      mins: 48,
      titles: {},
      ready: 0
    }
  },
  {
    id: "mv-batman2",
    kind: "movie",
    title: "The Batman: Part II",
    country: "US",
    creator: "Matt Reeves",
    year: 2027,
    releaseDate: "2027-10-01",
    status: "queued",
    runs: []
  },
  {
    id: "mv-dune2",
    kind: "movie",
    title: "Dune: Part Two",
    country: "US",
    creator: "Denis Villeneuve",
    year: 2024,
    art: {
      motif: "sun",
      tone: 5
    },
    status: "finished",
    favorite: true,
    minsPerUnit: 166,
    runs: [
      {
        id: "mv-dune2-r1",
        number: 1,
        startedAt: "2026-12-08",
        finishedAt: "2026-12-08",
        progress: 1,
        timeMins: 166,
        notes: "Sandworm sound design is unmatched in IMAX.",
        location: "theater",
        venue: "Cinemark · IMAX re-release",
        watchedWith: [
          "Lucas"
        ]
      }
    ]
  },
  {
    id: "mv-pastlives",
    kind: "movie",
    title: "Past Lives",
    country: "US",
    creator: "Celine Song",
    year: 2023,
    art: {
      motif: "wave",
      tone: 4
    },
    status: "finished",
    favorite: true,
    minsPerUnit: 106,
    runs: [
      {
        id: "mv-pastlives-r1",
        number: 1,
        startedAt: "2025-02-16",
        finishedAt: "2025-02-16",
        progress: 1,
        timeMins: 106,
        location: "theater",
        venue: "Espaço Itaú · Sala 2",
        watchedWith: [
          "Lucas"
        ]
      },
      {
        id: "mv-pastlives-r2",
        number: 2,
        startedAt: "2026-11-15",
        finishedAt: "2026-11-15",
        progress: 1,
        timeMins: 106,
        notes: "Quiet Sunday evening rewatch. The final walk hits even harder.",
        location: "home",
        watchedWith: [
          "Solo"
        ]
      }
    ]
  },
  {
    id: "mv-perfectdays",
    kind: "movie",
    title: "Perfect Days",
    country: "JP",
    creator: "Wim Wenders",
    year: 2023,
    status: "finished",
    favorite: true,
    minsPerUnit: 124,
    runs: [
      {
        id: "mv-perfectdays-r1",
        number: 1,
        startedAt: "2026-10-24",
        finishedAt: "2026-10-24",
        progress: 1,
        timeMins: 124,
        notes: "Pure komorebi. Feels like how shelf should feel.",
        location: "home",
        watchedWith: [
          "Solo"
        ]
      }
    ]
  },
  {
    id: "mv-anora",
    kind: "movie",
    title: "Anora",
    country: "US",
    creator: "Sean Baker",
    year: 2024,
    status: "finished",
    minsPerUnit: 139,
    runs: [
      {
        id: "mv-anora-r1",
        number: 1,
        startedAt: "2026-08-14",
        finishedAt: "2026-08-14",
        progress: 1,
        timeMins: 139,
        location: "theater",
        venue: "Cine Brasília · Sala 1",
        watchedWith: [
          "Bia",
          "Lucas"
        ]
      }
    ]
  },
  {
    id: "mv-ainda",
    kind: "movie",
    title: "Ainda Estou Aqui",
    country: "BR",
    creator: "Walter Salles",
    year: 2024,
    status: "finished",
    favorite: true,
    minsPerUnit: 137,
    runs: [
      {
        id: "mv-ainda-r1",
        number: 1,
        startedAt: "2026-05-09",
        finishedAt: "2026-05-09",
        progress: 1,
        timeMins: 137,
        notes: "Unforgettable performance by Fernanda Torres.",
        location: "theater",
        venue: "Kinoplex · Sala 4",
        watchedWith: [
          "Family"
        ]
      }
    ]
  },
  {
    id: "mv-drive",
    kind: "movie",
    title: "Drive My Car",
    country: "JP",
    creator: "Ryusuke Hamaguchi",
    year: 2021,
    status: "queued",
    minsPerUnit: 179,
    runs: []
  },
  {
    id: "an-frieren",
    kind: "anime_tv",
    title: "葬送のフリーレン",
    country: "JP",
    subtitle: "Frieren",
    creator: "Madhouse",
    year: 2026,
    art: {
      motif: "moon",
      tone: 2
    },
    status: "active",
    favorite: true,
    runs: [
      {
        id: "an-frieren-r1",
        number: 1,
        startedAt: "2026-10-25",
        finishedAt: null,
        progress: 6,
        timeMins: 144
      }
    ],
    series: {
      season: 2,
      total: 12,
      watched: 6,
      mins: 24,
      titles: {
        "5": "Northern Plateau",
        "6": "A Small Town's Dawn",
        "7": "Revolver of Light",
        "8": "Traces of the Hero"
      },
      ready: 1
    }
  },
  {
    id: "an-apothecary",
    kind: "anime_tv",
    title: "薬屋のひとりごと",
    country: "JP",
    subtitle: "The Apothecary Diaries",
    creator: "OLM",
    year: 2025,
    art: {
      motif: "leaf",
      tone: 3
    },
    status: "active",
    favorite: true,
    runs: [
      {
        id: "an-apothecary-r1",
        number: 1,
        startedAt: "2026-10-02",
        finishedAt: null,
        progress: 11,
        timeMins: 264
      }
    ],
    series: {
      season: 2,
      total: 24,
      watched: 11,
      mins: 24,
      titles: {
        "10": "A Ghost Story",
        "11": "The Hunt",
        "12": "Ka Zuigetsu"
      },
      ready: 0
    }
  },
  {
    id: "an-meshi",
    kind: "anime_tv",
    title: "Delicious in Dungeon",
    country: "JP",
    creator: "Studio Trigger",
    year: 2024,
    status: "finished",
    runs: [
      {
        id: "an-meshi-r1",
        number: 1,
        startedAt: "2026-01-20",
        finishedAt: "2026-03-04",
        progress: 24,
        timeMins: 576
      }
    ],
    series: {
      season: 1,
      total: 24,
      watched: 24,
      mins: 24,
      titles: {},
      ready: 0
    }
  },
  {
    id: "anm-lookback",
    kind: "anime_movie",
    title: "ルックバック",
    country: "JP",
    subtitle: "Look Back",
    creator: "Kiyotaka Oshiyama",
    year: 2024,
    art: {
      motif: "door",
      tone: 6
    },
    status: "finished",
    favorite: true,
    minsPerUnit: 58,
    runs: [
      {
        id: "anm-lookback-r1",
        number: 1,
        startedAt: "2026-11-04",
        finishedAt: "2026-11-04",
        progress: 1,
        timeMins: 58,
        notes: "Not a single wasted frame.",
        location: "home",
        watchedWith: [
          "Solo"
        ]
      }
    ]
  },
  {
    id: "anm-spirited",
    kind: "anime_movie",
    title: "千と千尋の神隠し",
    country: "JP",
    subtitle: "Spirited Away",
    creator: "Hayao Miyazaki",
    year: 2001,
    art: {
      motif: "wave",
      tone: 0
    },
    status: "finished",
    favorite: true,
    minsPerUnit: 125,
    runs: [
      {
        id: "anm-spirited-r1",
        number: 1,
        startedAt: "2018-08-11",
        finishedAt: "2018-08-11",
        progress: 1,
        timeMins: 125,
        location: "home",
        watchedWith: [
          "Solo"
        ]
      },
      {
        id: "anm-spirited-r2",
        number: 2,
        startedAt: "2022-12-20",
        finishedAt: "2022-12-20",
        progress: 1,
        timeMins: 125,
        location: "home",
        watchedWith: [
          "Bia"
        ]
      },
      {
        id: "anm-spirited-r3",
        number: 3,
        startedAt: "2026-07-19",
        finishedAt: "2026-07-19",
        progress: 1,
        timeMins: 125,
        notes: "Seeing it on a huge screen finally.",
        location: "theater",
        venue: "Ghibli Fest · Subtitled",
        watchedWith: [
          "Lucas",
          "Bia"
        ]
      }
    ]
  },
  {
    id: "c-dist",
    kind: "course",
    title: "MIT 6.5840 Distributed Systems",
    creator: "MIT OCW · Robert Morris",
    year: 2024,
    art: {
      motif: "grid",
      tone: 4
    },
    provider: "MIT OCW",
    status: "active",
    totalUnits: 20,
    minsPerUnit: 60,
    lessonTitles: {
      "13": "Frangipani & distributed filesystems",
      "14": "Optimistic concurrency control",
      "15": "Big data: Spark"
    },
    checklist: [],
    runs: [
      {
        id: "c-dist-r1",
        number: 1,
        startedAt: "2026-11-06",
        finishedAt: null,
        progress: 12,
        timeMins: 780,
        notes: "Doing Raft lectures alongside reading DDIA."
      }
    ]
  },
  {
    id: "c-ts",
    kind: "course",
    title: "Total TypeScript",
    creator: "Matt Pocock",
    year: 2024,
    art: {
      motif: "peak",
      tone: 6
    },
    provider: "Video",
    status: "active",
    totalUnits: 24,
    minsPerUnit: 25,
    lessonTitles: {
      "19": "Inferring generic arguments in helpers",
      "20": "Conditional types & distribution"
    },
    checklist: [],
    runs: [
      {
        id: "c-ts-r1",
        number: 1,
        startedAt: "2026-10-02",
        finishedAt: null,
        progress: 18,
        timeMins: 480
      }
    ]
  },
  {
    id: "c-sketch",
    kind: "course",
    title: "Everyday Sketchbook Illustration",
    creator: "Domestika",
    year: 2023,
    provider: "Video",
    status: "finished",
    totalUnits: 14,
    minsPerUnit: 20,
    checklist: [],
    runs: [
      {
        id: "c-sketch-r1",
        number: 1,
        startedAt: "2026-07-05",
        finishedAt: "2026-08-12",
        progress: 14,
        timeMins: 270,
        notes: "Fun low-pressure weekend sketching."
      }
    ]
  },
  {
    id: "g-hades2",
    kind: "game",
    title: "Hades II",
    deck: { valve: "verified", players: "platinum", notes: [], mac: true, app: "1145350", at: "2026-12-20" },
    goal100: true,
    country: "US",
    deckMins: 2700,
    creator: "Supergiant Games",
    year: 2025,
    art: {
      motif: "flame",
      tone: 3
    },
    format: "Digital",
    platform: "Steam Deck",
    status: "active",
    favorite: true,
    missables: "Equip the Keepsake of Selene before entering Mourning Fields to trigger the rare duo dialogue.",
    achievements: [
      {
        id: "a1",
        name: "Night's Champion",
        description: "Clear both routes at 32 Fear or higher.",
        iconUrl: null,
        rarity: 2.1,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "a2",
        name: "Unseen Arsenal",
        description: "Unlock and fully upgrade every hidden weapon aspect.",
        iconUrl: null,
        rarity: 5.4,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "a3",
        name: "Echoes of Tartarus",
        description: "Complete all fated minor prophecies for the House.",
        iconUrl: null,
        rarity: 6.8,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "a4",
        name: "Master Botanist",
        description: "Harvest every seed variety in the Crossroads garden.",
        iconUrl: null,
        rarity: 11.2,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "a5",
        name: "Born to Win",
        description: "Complete a Chaos Trial above with zero Death Defiances.",
        iconUrl: null,
        rarity: 7.9,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "a6",
        name: "Kindred Spirits",
        description: "Forge a full bond with every companion.",
        iconUrl: null,
        rarity: 9.3,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "a7",
        name: "Death to Chronos",
        description: "Defeat the Titan of Time beneath the Underworld.",
        iconUrl: null,
        rarity: 54.6,
        unlocked: true,
        unlockedAt: "2026-11-08"
      },
      {
        id: "a8",
        name: "Moonlit Path",
        description: "Master all Hex blessings from Selene.",
        iconUrl: null,
        rarity: 29.1,
        unlocked: true,
        unlockedAt: "2026-11-24"
      }
    ],
    achievementTotals: {
      unlocked: 42,
      total: 48
    },
    source: "steam",
    runs: [
      {
        id: "g-hades2-r1",
        number: 1,
        startedAt: "2026-10-19",
        finishedAt: null,
        progress: 0,
        timeMins: 3504,
        notes: "Plays flawlessly at 60fps on Deck."
      }
    ]
  },
  {
    id: "g-silksong",
    kind: "game",
    title: "Hollow Knight: Silksong",
    goal100: true,
    country: "AU",
    creator: "Team Cherry",
    year: 2025,
    art: {
      motif: "moon",
      tone: 0
    },
    format: "Physical",
    platform: "Switch 2",
    status: "active",
    favorite: true,
    missables: "Speak to Shakra in Greymoor before ringing the upper bell so her crest quest stays open.",
    checklist: [
      {
        id: "c1",
        label: "Beat the main Citadel ending",
        done: true
      },
      {
        id: "c2",
        label: "Unlock all 6 needle crests",
        done: true
      },
      {
        id: "c3",
        label: "Rescue every lost flea (30/30)",
        done: true
      },
      {
        id: "c4",
        label: "Collect all mask shards",
        done: true
      },
      {
        id: "c5",
        label: "Complete all Hunter's Journal entries",
        done: false
      },
      {
        id: "c6",
        label: "Defeat the secret Coral Tower boss",
        done: false
      },
      {
        id: "c7",
        label: "True ending without skipping Act III",
        done: false
      }
    ],
    source: "manual",
    runs: [
      {
        id: "g-silksong-r1",
        number: 1,
        startedAt: "2026-11-21",
        finishedAt: null,
        progress: 0,
        timeMins: 2052,
        notes: "Playing handheld on Switch 2."
      }
    ]
  },
  {
    id: "g-metaphor",
    kind: "game",
    title: "Metaphor: ReFantazio",
    deck: { valve: "playable", players: "platinum", notes: ["smallText", "firstOnline"], mac: false, app: "2679460", at: "2026-12-20" },
    country: "JP",
    pinned: true,
    creator: "Studio Zero",
    year: 2024,
    art: {
      motif: "crown",
      tone: 2
    },
    format: "Digital",
    platform: "Steam",
    status: "active",
    missables: "Read the final travel book on the Gauntlet Runner before 10/25.",
    achievements: [
      {
        id: "m1",
        name: "Bookworm",
        description: "Finish reading every book aboard the runner.",
        iconUrl: null,
        rarity: 8.4,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "m2",
        name: "Debate Me",
        description: "Win every candidate podium debate.",
        iconUrl: null,
        rarity: 6.1,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "m3",
        name: "Royal Archetype",
        description: "Awaken a Royal Archetype for one ally.",
        iconUrl: null,
        rarity: 38.2,
        unlocked: true,
        unlockedAt: "2026-12-02"
      }
    ],
    achievementTotals: {
      unlocked: 21,
      total: 44
    },
    source: "steam",
    runs: [
      {
        id: "g-metaphor-r1",
        number: 1,
        startedAt: "2026-11-01",
        finishedAt: null,
        progress: 0,
        timeMins: 2460
      }
    ]
  },
  {
    id: "g-celeste",
    kind: "game",
    title: "Celeste",
    deck: { valve: "verified", players: "platinum", notes: [], mac: true, app: "504230", at: "2026-12-20" },
    goal100: true,
    country: "CA",
    creator: "Maddy Makes Games",
    year: 2018,
    art: {
      motif: "peak",
      tone: 6
    },
    format: "Digital",
    platform: "Steam Deck",
    status: "finished",
    favorite: true,
    achievements: [
      {
        id: "ce1",
        name: "Wow",
        description: "Find the Moon Berry in Chapter 9: Farewell.",
        iconUrl: null,
        rarity: 1.8,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "ce2",
        name: "Sever the Skyline (C)",
        description: "Complete Chapter 1 C-Side.",
        iconUrl: null,
        rarity: 7.4,
        unlocked: false,
        unlockedAt: null
      },
      {
        id: "ce3",
        name: "Farewell",
        description: "Complete Chapter 9.",
        iconUrl: null,
        rarity: 6.2,
        unlocked: true,
        unlockedAt: "2026-08-19"
      },
      {
        id: "ce4",
        name: "Impress Your Friends",
        description: "Collect 175 strawberries.",
        iconUrl: null,
        rarity: 14.5,
        unlocked: true,
        unlockedAt: "2026-08-11"
      }
    ],
    achievementTotals: {
      unlocked: 30,
      total: 32
    },
    source: "steam",
    runs: [
      {
        id: "g-celeste-r1",
        number: 1,
        startedAt: "2026-07-28",
        finishedAt: "2026-08-21",
        progress: 1,
        timeMins: 2784,
        notes: "Only 2 left for 100%!"
      }
    ]
  },
  {
    id: "g-echoes",
    kind: "game",
    title: "Zelda: Echoes of Wisdom",
    country: "JP",
    creator: "Nintendo / Grezzo",
    year: 2024,
    art: {
      motif: "star",
      tone: 5
    },
    format: "Physical",
    platform: "Switch 1",
    status: "finished",
    missables: "No missables — all Might Crystals stay reachable post-game.",
    checklist: [
      {
        id: "e1",
        label: "Finish main story",
        done: true
      },
      {
        id: "e2",
        label: "Close all 51 Still World rifts",
        done: true
      },
      {
        id: "e3",
        label: "Collect all 40 Heart Pieces",
        done: true
      },
      {
        id: "e4",
        label: "Complete all Stamp Rally cards",
        done: true
      },
      {
        id: "e5",
        label: "Upgrade all Swordfighter gear",
        done: true
      },
      {
        id: "e6",
        label: "Learn all 127 Echoes",
        done: true
      },
      {
        id: "e7",
        label: "Find all 28 Accessories",
        done: true
      },
      {
        id: "e8",
        label: "Unlock all Outfits",
        done: true
      },
      {
        id: "e9",
        label: "Clear every Slumber Dojo trial",
        done: true
      },
      {
        id: "e10",
        label: "Find final Might Crystal (149/150)",
        done: false
      }
    ],
    source: "nx",
    runs: [
      {
        id: "g-echoes-r1",
        number: 1,
        startedAt: "2026-05-03",
        finishedAt: "2026-05-29",
        progress: 1,
        timeMins: 2496
      }
    ]
  },
  {
    id: "g-stardew",
    kind: "game",
    title: "Stardew Valley",
    country: "US",
    creator: "ConcernedApe",
    year: 2016,
    art: {
      motif: "leaf",
      tone: 3
    },
    format: "Digital",
    platform: "Steam",
    alsoOn: [{ platform: "Switch 1", mins: 1500 }],
    status: "finished",
    favorite: true,
    achievements: [
      {
        id: "s1",
        name: "Perfection",
        description: "Reach the summit of Stardew Valley.",
        iconUrl: null,
        rarity: 1.9,
        unlocked: true,
        unlockedAt: "2026-10-12"
      },
      {
        id: "s2",
        name: "Fector's Challenge",
        description: "Beat Journey of the Prairie King without dying.",
        iconUrl: null,
        rarity: 1.1,
        unlocked: true,
        unlockedAt: "2026-10-08"
      }
    ],
    achievementTotals: {
      unlocked: 49,
      total: 49
    },
    completedAt: "2026-10-12",
    source: "steam",
    runs: [
      {
        id: "g-stardew-r1",
        number: 1,
        startedAt: "2023-04-10",
        finishedAt: "2023-08-19",
        progress: 1,
        timeMins: 6200,
        notes: "First farm."
      },
      {
        id: "g-stardew-r2",
        number: 2,
        startedAt: "2026-07-04",
        finishedAt: "2026-10-12",
        progress: 1,
        timeMins: 5320,
        notes: "1.6 Perfection run."
      }
    ]
  },
  {
    id: "g-wonder",
    kind: "game",
    title: "Super Mario Bros. Wonder",
    country: "JP",
    creator: "Nintendo EPD",
    year: 2023,
    format: "Physical",
    platform: "Switch 1",
    status: "finished",
    checklist: [
      {
        id: "w1",
        label: "All 6 medals earned",
        done: true
      },
      {
        id: "w2",
        label: "Every Wonder Seed collected",
        done: true
      },
      {
        id: "w3",
        label: "All golden flagpoles",
        done: true
      },
      {
        id: "w4",
        label: "Clear Final-Final Test badge marathon",
        done: true
      }
    ],
    completedAt: "2026-07-11",
    source: "nx",
    runs: [
      {
        id: "g-wonder-r1",
        number: 1,
        startedAt: "2026-06-22",
        finishedAt: "2026-07-11",
        progress: 1,
        timeMins: 1704
      }
    ]
  },
  {
    id: "g-tunic",
    kind: "game",
    title: "Tunic",
    country: "CA",
    creator: "Isometricorp Games",
    year: 2022,
    art: {
      motif: "eye",
      tone: 1
    },
    format: "Digital",
    platform: "Steam Deck",
    status: "finished",
    favorite: true,
    achievements: [
      {
        id: "t1",
        name: "Golden Path",
        description: "Share your wisdom with the Heir.",
        iconUrl: null,
        rarity: 15.2,
        unlocked: true,
        unlockedAt: "2026-02-22"
      }
    ],
    achievementTotals: {
      unlocked: 36,
      total: 36
    },
    completedAt: "2026-02-22",
    source: "steam",
    runs: [
      {
        id: "g-tunic-r1",
        number: 1,
        startedAt: "2026-02-01",
        finishedAt: "2026-02-22",
        progress: 1,
        timeMins: 1488,
        notes: "Best instruction manual puzzle ever made."
      }
    ]
  },
  {
    id: "g-disco",
    kind: "game",
    title: "Disco Elysium",
    withWhom: ["Lucas"],
    deck: { valve: "verified", players: "gold", notes: [], mac: true, app: "632470", at: "2026-12-20" },
    country: "EE",
    creator: "ZA/UM",
    year: 2019,
    art: {
      motif: "eye",
      tone: 0
    },
    format: "Digital",
    platform: "Steam Deck",
    status: "queued",
    source: "steam",
    runs: []
  },
  {
    id: "g-civ6",
    kind: "game",
    title: "Civilization VI",
    deck: { valve: "playable", players: "gold", notes: ["smallText", "keyboard", "glyphs"], mac: true, app: "289070", at: "2026-12-20" },
    country: "US",
    creator: "Firaxis Games",
    year: 2016,
    art: {
      motif: "crown",
      tone: 1
    },
    format: "Digital",
    platform: "Steam",
    status: "queued",
    source: "steam",
    runs: []
  },
  {
    id: "g-outer",
    kind: "game",
    title: "Outer Wilds",
    deck: { valve: "verified", players: "platinum", notes: [], mac: false, app: "753640", at: "2026-12-20" },
    country: "US",
    creator: "Mobius Digital",
    year: 2019,
    art: {
      motif: "sun",
      tone: 5
    },
    format: "Digital",
    platform: "Steam",
    status: "queued",
    source: "steam",
    runs: []
  },
  {
    id: "g-astro",
    kind: "game",
    title: "Astro Bot",
    country: "JP",
    creator: "Team Asobi",
    year: 2024,
    art: {
      motif: "star",
      tone: 4
    },
    format: "Physical",
    platform: "PS5",
    status: "queued",
    source: "manual",
    runs: []
  },
  {
    id: "g-fe3h",
    kind: "game",
    title: "Fire Emblem: Three Houses",
    country: "JP",
    creator: "Intelligent Systems",
    year: 2019,
    format: "Physical",
    platform: "Switch 1",
    status: "queued",
    source: "manual",
    runs: []
  }
];

export const SAMPLE_PLAN: Omit<PlanItem, "updatedAt">[] = [
  {
    id: "p25-1",
    itemId: "mv-pastlives",
    year: 2025,
    quarter: "Q1",
    rolledFrom: null,
  },
  {
    id: "p25-2",
    itemId: "b-klara",
    year: 2025,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p25-3",
    itemId: "b-doet",
    year: 2025,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p25-4",
    itemId: "g-outer",
    year: 2025,
    quarter: "Q3",
    rolledFrom: null,
  },
  {
    id: "p1",
    itemId: "b-piranesi",
    year: 2026,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p2",
    itemId: "b-doet",
    year: 2026,
    quarter: "Q4",
    rolledFrom: 2025,
  },
  {
    id: "p3",
    itemId: "g-hades2",
    year: 2026,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p4",
    itemId: "mv-dune2",
    year: 2026,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p5",
    itemId: "anm-lookback",
    year: 2026,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p6",
    itemId: "b-posd",
    year: 2026,
    quarter: "Q4",
    rolledFrom: null,
  },
  {
    id: "p7",
    itemId: "g-stardew",
    year: 2026,
    quarter: "Q4",
    rolledFrom: 2025,
  },
  {
    id: "p8",
    itemId: "b-lhdark",
    year: 2026,
    quarter: "Q3",
    rolledFrom: null,
  },
  {
    id: "p9",
    itemId: "m-meshi",
    year: 2026,
    quarter: "Q3",
    rolledFrom: null,
  },
  {
    id: "p10",
    itemId: "g-wonder",
    year: 2026,
    quarter: "Q3",
    rolledFrom: null,
  },
  {
    id: "p11",
    itemId: "g-celeste",
    year: 2026,
    quarter: "Q3",
    rolledFrom: null,
  },
  {
    id: "p12",
    itemId: "b-interpreters",
    year: 2026,
    quarter: "Q2",
    rolledFrom: null,
  },
  {
    id: "p13",
    itemId: "b-pachinko",
    year: 2026,
    quarter: "Q2",
    rolledFrom: null,
  },
  {
    id: "p14",
    itemId: "tv-shogun",
    year: 2026,
    quarter: "Q2",
    rolledFrom: null,
  },
  {
    id: "p15",
    itemId: "b-4000w",
    year: 2026,
    quarter: "Q1",
    rolledFrom: null,
  },
  {
    id: "p16",
    itemId: "g-tunic",
    year: 2026,
    quarter: "Q1",
    rolledFrom: null,
  },
  {
    id: "p27-1",
    itemId: "b-hailmary",
    year: 2027,
    quarter: "Q1",
    rolledFrom: null,
  },
  {
    id: "p27-2",
    itemId: "g-disco",
    year: 2027,
    quarter: "Q1",
    rolledFrom: null,
  }
];
