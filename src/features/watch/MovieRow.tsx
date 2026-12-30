import { logViewing } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { currentRun, isComing, lastFinished } from "@/domain/progress";
import { t } from "@/i18n";
import { comesOut, shortDate } from "@/i18n/format";
import { company, joined, place } from "@/features/shared/describe";
import { useToday } from "@/features/shared/hooks";
import { Actions, TitleRow } from "@/features/shared/TitleRow";
import { editItem } from "@/store/shelfStore";
import { openItem } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Stamp } from "@/ui/marks";
import css from "./MovieRow.module.css";

export function MovieRow({ item, index, canPin }: { item: MediaItem; index: number; canPin?: boolean }) {
  const now = useToday();
  const run = currentRun(item);
  const seen = lastFinished(item);
  return (
    <TitleRow item={item} index={index} canPin={canPin} tape="pink" meta={joined(item.creator, item.minsPerUnit && `${item.minsPerUnit} min`, seen && t().describe.seenOn(shortDate(seen)))}>
      {seen && run ? (
        <div className={css.stubs}>
          {run.location && (
            <span className={css.stub} data-place={run.location}>
              {place(run)}
            </span>
          )}
          {company(run) && <span className={css.people}>{company(run)}</span>}
        </div>
      ) : isComing(item, now) ? (
        <Stamp>{comesOut(item.releaseDate!, now)}</Stamp>
      ) : (
        <Actions>
          <Button
            tone="sage"
            icon="check"
            onClick={() => {
              editItem(item.id, logViewing({ finishedAt: now, location: "home" }));
              openItem(item.id);
            }}
          >
            {t().watch.watchedIt}
          </Button>
        </Actions>
      )}
    </TitleRow>
  );
}
