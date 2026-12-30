import { toggleEpisode, toggleLater, startRun } from "@/domain/mutations";
import { episodeCode, hasAired, nextEpisode, progressOf, readyEpisodes, totalMins } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { airingText, episodeTitle } from "@/i18n/format";
import { describe, joined } from "@/features/shared/describe";
import { useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { Actions, TitleRow } from "@/features/shared/TitleRow";
import { editItem } from "@/store/shelfStore";
import { openItem } from "@/store/uiStore";
import { Button } from "@/ui/Button";

/** A show you are following: the next episode is one tap away. */
export function SeriesRow({ item, index, canPin }: { item: MediaItem; index: number; canPin: boolean }) {
  const now = useToday();
  const next = nextEpisode(item);
  if (item.status === "queued" || item.status === "dropped") {
    return (
      <TitleRow item={item} index={index} canPin={canPin} meta={joined(describe(item), item.episodes.length > 0 && t().describe.episodes(item.episodes.length))} tape="violet">
        <Actions>
          <Button onClick={() => editItem(item.id, startRun(now))}>{item.runs.length ? t().common.resume : t().watch.start}</Button>
        </Actions>
      </TitleRow>
    );
  }
  if (item.status === "finished") return <TitleRow item={item} index={index} meta={joined(describe(item), item.episodes.length > 0 && t().describe.episodes(item.episodes.length))} tape="violet" />;
  const ready = readyEpisodes(item, now).length;
  const canWatch = next && hasAired(next, now);
  return (
    <TitleRow
      item={item}
      index={index}
      canPin={canPin}
      tape="violet"
      isNew={ready > 0}
      meta={next ? (canWatch ? joined(episodeTitle(next), ready > 1 && t().watch.ready(ready)) : airingText(item, now)) : item.episodes.length ? t().watch.caughtUp : t().watch.noEpisodes}
    >
      <ProgressLine progress={progressOf(item)} mins={totalMins(item)} title={item.title} />
      <Actions>
        {next && canWatch && (
          <Button tone="sage" icon="check" onClick={() => editItem(item.id, toggleEpisode(next.id, now))}>
            {episodeCode(next)}
          </Button>
        )}
        {(item.later || canWatch) && (
          <Button tone="plain" onClick={() => editItem(item.id, toggleLater)}>
            {item.later ? t().watch.backInLine : t().watch.later}
          </Button>
        )}
        {!item.episodes.length && <Button onClick={() => openItem(item.id)}>{t().watch.addEpisodes}</Button>}
      </Actions>
    </TitleRow>
  );
}
