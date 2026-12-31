import type { ReactNode } from "react";
import { DECK_PLAYERS, DECK_VALVE } from "@/domain/schema";
import { t } from "@/i18n";
import { useShelf } from "@/store/shelfStore";
import { DeckMark, Medal } from "@/ui/DeckMarks";
import { Paper } from "@/ui/marks";
import { TMDB_LOGO } from "./tmdbLogo";
import css from "./About.module.css";

/** Each service, and what only it knows. */
const SOURCES = [
  {
    covers: "tvMovies",
    from: [
      ["TMDB", "https://www.themoviedb.org", "titlesAbout"],
      ["TVmaze", "https://www.tvmaze.com", "episodes"],
    ],
  },
  {
    covers: "animeManga",
    from: [
      ["AniList", "https://anilist.co", "titles"],
      ["TVmaze", "https://www.tvmaze.com", "episodes"],
    ],
  },
  {
    covers: "books",
    from: [
      ["Open Library", "https://openlibrary.org", "titles"],
      ["Amazon", "https://www.amazon.com", "isbnCovers"],
      ["Wikidata", "https://www.wikidata.org", "country"],
      ["Wikipedia", "https://www.wikipedia.org", "about"],
      ["Audible", "https://www.audible.com", "audioLength"],
    ],
  },
  {
    covers: "games",
    from: [
      ["RAWG", "https://rawg.io", "titles"],
      ["Steam", "https://store.steampowered.com", "yourGames"],
      ["ProtonDB", "https://www.protondb.com", "deck"],
      ["Wikidata", "https://www.wikidata.org", "country"],
      ["Wikipedia", "https://www.wikipedia.org", "about"],
    ],
  },
] as const;

const Marks = ({ of }: { of: { mark: ReactNode; words: string[] }[] }) => (
  <ul className={css.marks}>
    {of.map(({ mark, words: [name, means] }) => (
      <li key={name}>
        {mark}
        <strong>{name}</strong>
        <span>{means}</span>
      </li>
    ))}
  </ul>
);

export function About() {
  const demo = useShelf((s) => s.demo);
  const words = t().about;
  return (
    <div className={css.page}>
      <Paper className={css.card}>
        <h2>{words.deckTitle}</h2>
        <p>{words.deckValve}</p>
        <Marks of={DECK_VALVE.map((v) => ({ mark: <DeckMark valve={v} />, words: t().detail.valve[v]! }))} />
        <p>{words.deckPlayers}</p>
        <Marks of={DECK_PLAYERS.map((v) => ({ mark: <Medal tier={v} />, words: t().detail.players[v]! }))} />
      </Paper>
      <Paper className={`${css.card} ${css.dataCard}`}>
        <h2>{words.dataTitle}</h2>
        {demo && <p>{words.demo}</p>}
        <dl className={css.sources}>
          {SOURCES.map(({ covers, from }) => (
            <div key={covers}>
              <dt>{words.covers[covers]}</dt>
              <dd>
                {from.map(([name, href, gives]) => (
                  <span key={name}>
                    {`${words.gives[gives]}: `}
                    <a href={href} target="_blank" rel="noreferrer">
                      {name}
                    </a>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </Paper>
      <div className={css.credit}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={TMDB_LOGO} alt="TMDB" width={123} height={16} />
        <p>{words.credit}</p>
      </div>
    </div>
  );
}
