import { isBook } from "@/domain/kinds";
import { copiesOf } from "@/domain/progress";
import { BOOK_FORMATS, GAME_FORMATS } from "@/domain/schema";
import type { Copy, Format, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Button, IconButton } from "@/ui/Button";
import { BareInput, optionsOf } from "@/ui/controls";
import { Select } from "@/ui/Select";
import css from "./CopiesField.module.css";

/** Every copy you have of one book: its format, and the name of the edition when it is a special one. The first is the one you read. */
export function CopiesField({ item, onChange }: { item: MediaItem; onChange: (patch: Partial<MediaItem>) => void }) {
  const formats: readonly Format[] = isBook(item) ? BOOK_FORMATS : GAME_FORMATS;
  const copies: Copy[] = item.format ? copiesOf(item) : [{ format: formats[0]!, edition: "" }, ...item.alsoIn];
  const set = ([first, ...rest]: Copy[]): void => first && onChange({ format: first.format, edition: first.edition, alsoIn: rest });
  const change = (at: number, patch: Partial<Copy>): void => set(copies.map((copy, i) => (i === at ? { ...copy, ...patch } : copy)));
  const unused = formats.find((f) => !copies.some((c) => c.format === f)) ?? formats[0]!;
  return (
    <div className={css.copies} role="group" aria-label={t().detail.copies}>
      <h3>{t().detail.copies}</h3>
      <ul>
        {copies.map((copy, i) => (
          <li key={i}>
            <Select bare label={t().common.format} value={copy.format} onChange={(format) => change(i, { format })} options={optionsOf<Format>(formats, t().formats)} />
            <BareInput label={t().detail.edition} placeholder={t().detail.editionPlaceholder} value={copy.edition} onChange={(e) => change(i, { edition: e.target.value })} />
            {copies.length > 1 && <IconButton icon="trash" label={t().detail.removeGoal(copy.edition || t().formats[copy.format])} onClick={() => set(copies.filter((_, at) => at !== i))} />}
          </li>
        ))}
      </ul>
      <Button tone="plain" icon="plus" onClick={() => set([...copies, { format: unused, edition: "" }])}>
        {t().detail.anotherCopy}
      </Button>
    </div>
  );
}
