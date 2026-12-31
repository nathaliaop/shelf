import { DECK_PLAYERS, DECK_VALVE } from "@/domain/schema";
import { t } from "@/i18n";
import { useShelf } from "@/store/shelfStore";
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

export function About() {
  const demo = useShelf((s) => s.demo);
  const words = t().about;
  return (
    <div className={css.page}>
      <Paper className={css.card}>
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
        <p>{words.typedIn}</p>
      </Paper>
      <Paper className={css.card}>
        <h2>{words.deckTitle}</h2>
        {[
          { says: words.deckValve, ratings: DECK_VALVE.map((v) => t().detail.valve[v]) },
          { says: words.deckPlayers, ratings: DECK_PLAYERS.map((v) => t().detail.players[v]) },
        ].map(({ says, ratings }) => (
          <div key={says}>
            <p>{says}</p>
            <ul className={css.ratings}>
              {ratings.map((rating) => (
                <li key={rating}>{rating}</li>
              ))}
            </ul>
          </div>
        ))}
      </Paper>
      <div className={css.credit}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={TMDB_LOGO} alt="TMDB" width={123} height={16} />
        <p>{words.credit}</p>
      </div>
    </div>
  );
}
