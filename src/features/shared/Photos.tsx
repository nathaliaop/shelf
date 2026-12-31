import type { MediaItem } from "@/domain/types";
import { smallCover } from "@/services/search/shortlist";
import { Polaroid } from "@/ui/Polaroid";
import { joined } from "./describe";
import css from "./Photos.module.css";

/** Titles as loose photos, ready to be stuck on a page. */
export function Photos({ items, onPick, note }: { items: MediaItem[]; onPick: (item: MediaItem) => void; note?: (item: MediaItem) => string | false }) {
  return items.length === 0 ? null : (
    <ul className={css.photos}>
      {items.map((item, i) => (
        <li key={`${item.kind}-${item.externalId ?? `${item.title}-${item.id}`}`}>
          <Polaroid
            item={item.coverUrl ? { ...item, coverUrl: smallCover(item.coverUrl) } : item}
            index={i}
            mixed
            onOpen={() => onPick(item)}
            caption={
              <>
                <strong>{item.title}</strong>
                {note?.(item) || joined(item.year, item.creator)}
              </>
            }
          />
        </li>
      ))}
    </ul>
  );
}
