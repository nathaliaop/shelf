"use client";

import { isPaused } from "@/domain/groups";
import { isGame } from "@/domain/kinds";
import { deckVerdict } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { useItems } from "@/features/shared/hooks";
import { glimpse, Shelf, ShelfTitle, Shelves } from "@/features/shared/Shelf";
import { FindButton, Rows, Toolbar } from "@/features/shared/TitleRow";
import { openTab } from "@/store/uiStore";
import { BELONGS, byGoal, percent, Play, PlayingRow } from "./Play";

const onDeck = (game: MediaItem): string => {
  const verdict = deckVerdict(game);
  return verdict ? t().play.deck[verdict] : game.creator;
};

/** Every shelf of Play on one wide page. */
export function PlaySpread() {
  const games = useItems(isGame);
  const playing = games.filter((g) => BELONGS.playing(g) && !g.later).sort(byWarmth);
  if (!games.length) return <Play />;
  return (
    <>
      <Toolbar>
        <FindButton />
      </Toolbar>
      {playing.length > 0 && (
        <section>
          <ShelfTitle onOpen={() => openTab("play", "playing")}>
            {t().tabs.playing}
          </ShelfTitle>
          <Rows>
            {playing.map((item, i) => (
              <PlayingRow key={item.id} item={item} index={i} />
            ))}
          </Rows>
        </section>
      )}
      <Shelves>
        <Shelf title={t().groups.paused} items={games.filter(isPaused).sort(byWarmth)} onOpen={() => openTab("play", "playing")} />
        <Shelf title={t().tabs.complete} items={games.filter((g) => BELONGS.complete(g) && !playing.includes(g)).sort(byGoal)} note={(g) => `${percent(g)}%`} onOpen={() => openTab("play", "complete")} />
        <Shelf title={t().tabs.backlog} items={glimpse(games.filter(BELONGS.backlog))} note={onDeck} onOpen={() => openTab("play", "backlog")} />
        <Shelf title={t().tabs.finished} items={glimpse(games.filter(BELONGS.finished))} onOpen={() => openTab("play", "finished")} />
      </Shelves>
    </>
  );
}
