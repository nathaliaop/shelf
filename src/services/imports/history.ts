import { isIsoDate, toIso } from "@/domain/dates";
import { countryCode } from "@/domain/schema";
import { normalizeTitle, plain } from "@/domain/text";
import type { Highlight, IsoDate, MediaKind, Status } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";
import { parseCsv, signs, type Row } from "./csv";
import type { TextFile } from "./zip";

export interface PastEpisode {
  season: number;
  number: number;
  /** Every day it was watched, the first one first. */
  days: IsoDate[];
}
/** One title out of another app's export, before anything is looked up. */
export interface Past {
  kind: "tv" | "movie" | "book";
  title: string;
  creator: string;
  year: number | null;
  /** Or the code of a Kindle edition. */
  isbn: string;
  /** Its number in a catalogue, when the file has one. Finds the title without guessing by name. */
  tmdb: string;
  tvdb: string;
  imdb: string;
  pages: number | null;
  state: Status | null;
  favorite: boolean;
  startedAt: IsoDate | null;
  finishedAt: IsoDate | null;
  notes: string;
  episodes: PastEpisode[];
  /** Only from notes: what was marked in the book, and which sort of book the notes say it is. */
  highlights: Highlight[];
  bookKind: MediaKind | null;
  /** The cover chosen in the notes, or the one of the edition the file names. */
  coverUrl: string | null;
  /** Only when the file has a column for it. */
  country: string | null;
}

export const emptyPast = (kind: Past["kind"], title: string): Past => ({
  kind,
  title,
  creator: "",
  year: null,
  isbn: "",
  tmdb: "",
  tvdb: "",
  imdb: "",
  pages: null,
  state: null,
  favorite: false,
  startedAt: null,
  finishedAt: null,
  notes: "",
  episodes: [],
  highlights: [],
  bookKind: null,
  coverUrl: null,
  country: null,
});

const COLUMNS = {
  show: ["series_name", "tv_show_name", "show_name", "show_title", "series_title", "show", "series"],
  movie: ["movie_name", "movie_title", "movie", "film"],
  title: ["title", "titulo", "name", "nome", "livro"],
  season: ["season_number", "episode_season_number", "s_no", "season", "temporada"],
  episode: ["episode_number", "ep_no", "episode", "episodio"],
  watched: ["watched_at", "watch_date", "date_watched", "last_watched_at", "created_at", "date", "data", "updated_at"],
  released: ["release_date", "year", "first_air_date", "ano", "original_publication_year", "year_published", "ano_de_publicacao"],
  creator: ["author", "autor", "autores", "authors"],
  isbn: ["isbn13", "isbn_13", "isbn", "isbn10", "isbn_10"],
  pages: ["number_of_pages", "paginas", "numero_de_paginas", "pages", "num_paginas"],
  state: ["exclusive_shelf", "list_status", "status", "situacao", "read_status", "status_de_leitura", "estante", "state", "shelves", "bookshelves"],
  finished: ["date_read", "last_date_read", "data_de_leitura", "data_leitura", "data_de_conclusao", "data_da_leitura", "data_fim", "data_de_termino", "lido_em", "finished_at", "read_at", "termino", "fim"],
  started: ["date_started", "started_at", "data_de_inicio", "data_inicio", "inicio"],
  notes: ["my_review", "review", "resenha", "minha_resenha"],
  favorite: ["favorite", "is_favorite", "favorited", "favorito"],
  cover: ["cover", "cover_url", "capa"],
  country: ["country", "pais", "author_country", "pais_do_autor"],
  tmdb: ["tmdb_id", "show_tmdb_id", "movie_tmdb_id", "series_tmdb_id", "tmdb"],
  tvdb: ["s_id", "tvdb_id", "show_tvdb_id", "series_tvdb_id", "tv_show_id", "tvdb"],
  imdb: ["imdb_id", "show_imdb_id", "movie_imdb_id", "imdb"],
} as const;

const get = (row: Row, what: keyof typeof COLUMNS): string => {
  for (const name of COLUMNS[what]) {
    // Some lists write numbers as ="123", so a spreadsheet leaves them alone, and an empty one as ="".
    const value = (row[name] ?? "").replace(/^="(.*)"$/, "$1");
    if (value) return value;
  }
  return "";
};
const has = (rows: Row[], what: keyof typeof COLUMNS): boolean => COLUMNS[what].some((name) => name in (rows[0] ?? {}));
const wholeNumber = (text: string): number | null => (/^\d+(\.0+)?$/.test(text) ? Math.trunc(Number(text)) : null);
const isYes = (text = ""): boolean => /^(true|1|yes|sim)$/i.test(text);
const catalogue = (text: string, shape = /^\d+$/): string => (shape.test(text) && text !== "0" ? text : "");

/** A moment is in UTC in every export; a day alone is taken as written. */
export function toDay(text: string): IsoDate | null {
  const moment = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d(?::\d\d)?)/.exec(text);
  if (moment) {
    const zone = /(Z|[+-]\d\d:?\d\d)$/.exec(text.replace(/ UTC$/, "Z"))?.[1] ?? "Z";
    const date = new Date(`${moment[1]}T${moment[2]}${zone}`);
    return Number.isNaN(date.getTime()) ? null : toIso(date);
  }
  const [a = "", b = "", c = ""] = text.split(/[/.-]/);
  // Day first, unless that cannot be a day of any month.
  const parts = a.length === 4 ? [a, b, c] : Number(b) > 12 ? [c, a, b] : [c, b, a];
  const day = parts.map((p, i) => p.padStart(i ? 2 : 4, "0")).join("-");
  return isIsoDate(day) && day > "1900" && new Date(`${day}T00:00:00Z`).toJSON()?.startsWith(day) ? day : null;
}

/** The first that fits: "quero ler" also has "ler" in it. */
const STATES: [RegExp, Status][] = [
  [/to.?read|to.?watch|want|plan|quero|desej|watch.?list|for.?later|queued|^follow/, "queued"],
  [/abandon|dropped|did.?not.?finish|dnf|stopped|archived|pausad|on.?hold/, "dropped"],
  [/currently|reading|lendo|relendo|watching|in.?progress|assistindo/, "active"],
  [/read|lido|finished|completed|watched|visto|concluid/, "finished"],
];
const stateFrom = (text: string): Status | null => STATES.find(([words]) => words.test(plain(text)))?.[1] ?? null;

/** Gathers rows about the same title, whichever file and order they come in. */
class Shelf {
  readonly all = new Map<string, Past>();
  /** The same titles by their catalogue numbers: one table may leave out the year another has. */
  private readonly numbered = new Map<string, Past>();
  at(kind: Past["kind"], title: string, row: Row): Past {
    const year = kind === "tv" ? null : Number(/\d{4}/.exec(get(row, "released"))?.[0]) || null;
    // Two movies may share a name, but not a year. A show is one show.
    const key = `${kind}:${normalizeTitle(title)}:${kind === "movie" ? (year ?? "") : ""}:${kind === "book" ? normalizeTitle(get(row, "creator")) : ""}`;
    const tmdb = catalogue(get(row, "tmdb"));
    const number = tmdb && `${kind}:${tmdb}`;
    const named = this.all.get(key);
    // Namesakes with numbers of their own are different titles, however alike the names.
    const other = Boolean(named?.tmdb && tmdb && named.tmdb !== tmdb);
    const known = this.numbered.get(number) ?? (other ? undefined : named);
    const past = known ?? {
      ...emptyPast(kind, title),
      creator: get(row, "creator"),
      year,
      isbn: get(row, "isbn").replace(/[^\dA-Za-z]/g, ""),
      pages: wholeNumber(get(row, "pages")) || null,
      coverUrl: /^https:\/\/\S+$/.test(get(row, "cover")) ? get(row, "cover") : null,
      country: countryCode.safeParse(get(row, "country").toUpperCase()).data ?? null,
    };
    past.year ??= year;
    past.tmdb ||= tmdb;
    past.tvdb ||= catalogue(get(row, "tvdb"));
    past.imdb ||= catalogue(get(row, "imdb"), /^tt\d+$/);
    past.favorite ||= isYes(get(row, "favorite"));
    if (number && !this.numbered.has(number)) this.numbered.set(number, past);
    if (!known) this.all.set(other ? `${key}:${tmdb}` : key, past);
    return past;
  }
}

function sawEpisode(past: Past, row: Row, onlyIfNew = false): void {
  const [season, number] = [wholeNumber(get(row, "season")), wholeNumber(get(row, "episode"))];
  // Season 0 is where catalogues put specials, and shelf does not list those.
  if (!season || !number) return;
  const known = past.episodes.find((e) => e.season === season && e.number === number);
  if (known && onlyIfNew) return;
  const day = toDay(row.created_at || get(row, "watched"));
  const episode = known ?? { season, number, days: [] };
  if (!known) past.episodes.push(episode);
  if (day && !episode.days.includes(day)) episode.days = [...episode.days, day].sort();
}

/** TV Time puts shows, episodes and movies through one table and says what each row is in `key` or `type`. */
function readTvTime(shelf: Shelf, name: string, rows: Row[]): void {
  for (const row of rows) {
    const show = get(row, "show");
    if (/seen_episode/.test(name)) {
      if (show) sawEpisode(shelf.at("tv", show, row), row, true);
    } else if (show) {
      const past = shelf.at("tv", show, row);
      if (/^(re)?watch-episode/.test(row.key ?? "")) sawEpisode(past, row);
      else if (row.key?.startsWith("user-series")) past.state = isYes(row.is_archived) ? "dropped" : isYes(row.is_for_later) ? "queued" : past.state;
    } else if (row.movie_name && (row.type === "watch" || row.type === "rewatch" || row.type === "towatch")) {
      const past = shelf.at("movie", row.movie_name, row);
      if (row.type === "towatch") past.state ??= "queued";
      else sawMovie(past, toDay(row.created_at || get(row, "watched")));
    }
  }
}

function sawMovie(past: Past, day: IsoDate | null): void {
  past.state = "finished";
  if (day && (!past.finishedAt || day < past.finishedAt)) past.finishedAt = past.startedAt = day;
}

/** Nobody watches this many episodes in a day: it is the day they were ticked off in the app. */
const MOST_IN_A_DAY = 60;

/** Where an episode also has a day of its own, that one is the truth. Where the ticked day is all there is, it stays: better than none. */
function preferRealDays(all: Past[]): void {
  const count = new Map<IsoDate, number>();
  const episodes = all.flatMap((p) => p.episodes);
  for (const day of episodes.flatMap((e) => e.days)) count.set(day, (count.get(day) ?? 0) + 1);
  for (const e of episodes) {
    const real = e.days.filter((day) => count.get(day)! <= MOST_IN_A_DAY);
    e.days = real.length ? real : e.days.slice(0, 1);
  }
}

/** On a list, but never started. */
export const isUnstarted = (p: Past): boolean => p.kind !== "book" && !p.episodes.length && p.state !== "finished" && p.state !== "dropped";

const READ_BY_NAME = /rating|comment|react|review|profile|friend|follower|following|message|notif|badge|character|(^|[^h])lists?\b/;

/** Bingers and other apps: goes by what the columns and the file are called. */
function readWatching(shelf: Shelf, name: string, rows: Row[]): void {
  if (READ_BY_NAME.test(name)) return;
  const said = stateFrom(name.replace(/[_-]/g, " "));
  for (const row of rows) {
    const type = plain(row.type || row.media_type || row.kind || "");
    const show = get(row, "show");
    const title = show || get(row, "movie") || get(row, "title");
    if (!title) continue;
    const state = stateFrom(get(row, "state")) ?? said;
    const isEpisode = get(row, "season") !== "" && get(row, "episode") !== "";
    if (isEpisode || show || /show|series|^tv/.test(type) || (!type && /show|series|episode/.test(name))) {
      const past = shelf.at("tv", title, row);
      if (isEpisode) sawEpisode(past, row);
      else if (state && state !== "finished") past.state = state;
    } else if (get(row, "movie") || /movie|film/.test(type) || /movie|film/.test(name)) {
      const past = shelf.at("movie", title, row);
      if (state === "queued" || state === "active") past.state ??= "queued";
      else sawMovie(past, toDay(get(row, "watched")));
    }
  }
}

/** Series and editions written after the name: "The Wise Man's Fear (The Kingkiller Chronicle, #2)", "O idiota (Coleção Leste)". */
const EDITION = /\s*\((?:[^()]*#[^()]*|cole[çc][ãa]o [^()]*|cl[áa]ssicos [^()]*|english edition)\)$/i;

/** The name of a book alone. */
export const bookTitle = (title: string): string => signs(title).replace(EDITION, "").replace(/\s*:$/, "");

/** Skoob through any of its extensions, and Goodreads, whose columns most of them copy. */
function readBooks(shelf: Shelf, rows: Row[]): void {
  for (const row of rows) {
    const title = bookTitle(get(row, "title"));
    if (!title) continue;
    const past = shelf.at("book", title, row);
    past.finishedAt = toDay(get(row, "finished"));
    past.startedAt = toDay(get(row, "started"));
    // The Skoob extension writes a favourite in place of where it was. Nobody has one unread.
    past.favorite ||= /favou?rit/.test(plain(row.bookshelves ?? ""));
    past.state = stateFrom(get(row, "state")) ?? (past.finishedAt || past.favorite ? "finished" : "queued");
    past.notes = get(row, "notes").replace(/<br\s*\/?>/gi, "\n").trim();
  }
}

const TV_TIME = /tracking-prod-records|seen_episode_latest/;

/** Everything found in the files, whichever app they came from. */
export function parseHistory(files: TextFile[]): Past[] {
  const shelf = new Shelf();
  const tables = files.map(({ name, text }) => ({ name: (name.split("/").at(-1) ?? name).toLowerCase(), rows: parseCsv(text) })).filter((f) => f.rows.length);
  const tvTime = tables.filter((f) => TV_TIME.test(f.name) || (f.rows[0] && "key" in f.rows[0] && ("series_name" in f.rows[0] || "movie_name" in f.rows[0])));
  // Its other fifty files repeat these, or are about people. The full log goes before the summary.
  const known = tvTime.length ? tvTime.sort((a, b) => Number(/seen_episode/.test(a.name)) - Number(/seen_episode/.test(b.name))) : tables;
  for (const { name, rows } of known) {
    if (tvTime.length) readTvTime(shelf, name, rows);
    else if (has(rows, "title") && (has(rows, "creator") || has(rows, "isbn"))) readBooks(shelf, rows);
    else readWatching(shelf, name, rows);
  }
  const found = [...shelf.all.values()].filter((p) => p.kind !== "tv" || p.episodes.length || p.state);
  preferRealDays(found);
  if (!found.length) throw new ReadableError(t().imports.notHistory);
  return found;
}
