import { isBook } from "@/domain/kinds";
import { copiesOf } from "@/domain/progress";
import { BOOK_FORMATS, GAME_FORMATS } from "@/domain/schema";
import type { Copy, Format, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Button, IconButton } from "@/ui/Button";
import { BareInput, optionsOf } from "@/ui/controls";
import { Select } from "@/ui/Select";
import css from "./CopiesField.module.css";

/** Every format you have one book in. The first is the one you read. Another edition, with a cover of its own, is a title of its own. */
export function CopiesField({ item, onChange }: { item: MediaItem; onChange: (patch: Partial<MediaItem>) => void }) {
  const formats: readonly Format[] = isBook(item) ? BOOK_FORMATS : GAME_FORMATS;
  const fallback: Format = isBook(item) ? "Ebook" : formats[0]!;
  const copies: Copy[] = item.format ? copiesOf(item) : [{ format: fallback, edition: "" }, ...item.alsoIn];
  const set = ([first, ...rest]: Copy[]): void => first && onChange({ format: first.format, edition: first.edition, alsoIn: rest });
  const change = (at: number, patch: Partial<Copy>): void => set(copies.map((copy, i) => (i === at ? { ...copy, ...patch } : copy)));
  const free = (own?: Format): Format[] => formats.filter((f) => f === own || !copies.some((c) => c.format === f));
  const unused = free()[0];
  return (
    <div className={css.copies} role="group" aria-label={t().detail.copies}>
      <h3>{t().detail.copies}</h3>
      <ul>
        {copies.map((copy, i) => (
          <li key={i}>
            <Select bare label={t().common.format} value={copy.format} onChange={(format) => change(i, { format })} options={optionsOf<Format>(copy.edition ? formats : free(copy.format), t().formats)} />
            {/* Names given before editions became titles of their own. */}
            {copy.edition && <BareInput label={t().detail.edition} placeholder={t().detail.editionPlaceholder} value={copy.edition} onChange={(e) => change(i, { edition: e.target.value })} />}
            {copies.length > 1 && <IconButton icon="trash" label={t().detail.removeGoal(copy.edition || t().formats[copy.format])} onClick={() => set(copies.filter((_, at) => at !== i))} />}
          </li>
        ))}
      </ul>
      {unused && <Button tone="plain" icon="plus" onClick={() => set([...copies, { format: unused, edition: "" }])}>
        {t().detail.anotherCopy}
      </Button>}
    </div>
  );
}
