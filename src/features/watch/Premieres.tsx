import { isMovie } from "@/domain/kinds";
import { isComing, outDate } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { comesOut } from "@/i18n/format";
import { FewRows } from "@/features/shared/FewRows";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { Photos } from "@/features/shared/Photos";
import { SectionTitle } from "@/features/shared/TitleRow";
import { useComing } from "@/services/coming";
import { openDialog, openItem } from "@/store/uiStore";
import { EmptyPage } from "@/ui/marks";
import { MovieRow } from "./MovieRow";

/** Movies still to come out: the ones you wait for, and others you may want to. */
export function usePremieres(): { mine: MediaItem[]; others: MediaItem[]; pick: (item: MediaItem) => void } {
  const { items, settings } = useLibrary();
  const now = useToday();
  const mine = items.filter((i) => isMovie(i) && isComing(i, now)).sort((a, b) => outDate(a).localeCompare(outDate(b)));
  const others = useComing(settings.homeCountry, now, items);
  const pick = (item: MediaItem): void => (mine.includes(item) ? openItem(item.id) : openDialog({ type: "add", category: "movies", movie: item }));
  return { mine, others, pick };
}

export function Premieres() {
  const now = useToday();
  const { mine, others, pick } = usePremieres();
  if (!mine.length && !others.length) return <EmptyPage title={t().watch.noPremieres}>{null}</EmptyPage>;
  return (
    <>
      {mine.length > 0 && <FewRows items={mine}>{(item, i) => <MovieRow key={item.id} item={item} index={i} />}</FewRows>}
      {others.length > 0 && (
        <>
          {mine.length > 0 && <SectionTitle>{t().watch.otherPremieres}</SectionTitle>}
          <Photos items={others} onPick={pick} note={(item) => comesOut(outDate(item), now)} />
        </>
      )}
    </>
  );
}
