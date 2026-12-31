"use client";

import { isGame } from "@/domain/kinds";
import { canPin, deckVerdict } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { useItems } from "@/features/shared/hooks";
import { glimpse, Shelf, ShelfTitle, Shelves } from "@/features/shared/Shelf";
import { FindButton, Rows, Toolbar } from "@/features/shared/TitleRow";
import { goSection } from "@/store/uiStore";
import { BELONGS, byGoal, percent, Play, PlayingRow } from "./Play";

const onDeck = (game: MediaItem): string => {
  const verdict = deckVerdict(game);
  return verdict ? t().play.deck[verdict] : game.creator;
};

/** Every shelf of Play on one wide page. */
export function PlaySpread() {
  const games = useItems(isGame);
  const playing = games.filter(BELONGS.playing).sort(byWarmth);
  if (!games.length) return <Play />;
  return (
    <>
      <Toolbar>
        <FindButton />
      </Toolbar>
      {playing.length > 0 && (
        <section>
          <ShelfTitle onOpen={() => goSection("play", "playing")}>
            {t().tabs.playing}
          </ShelfTitle>
          <Rows>
            {playing.map((item, i) => (
              <PlayingRow key={item.id} item={item} index={i} canPin={canPin(playing, item)} />
            ))}
          </Rows>
        </section>
      )}
      <Shelves>
        <Shelf title={t().tabs.complete} items={games.filter((g) => BELONGS.complete(g) && !playing.includes(g)).sort(byGoal)} note={(g) => `${percent(g)}%`} onOpen={() => goSection("play", "complete")} />
        <Shelf title={t().tabs.backlog} items={glimpse(games.filter(BELONGS.backlog))} note={onDeck} onOpen={() => goSection("play", "backlog")} />
        <Shelf title={t().tabs.finished} items={glimpse(games.filter(BELONGS.finished))} onOpen={() => goSection("play", "finished")} />
      </Shelves>
    </>
  );
}
