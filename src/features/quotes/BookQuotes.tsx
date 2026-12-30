"use client";

import { useDeferredValue, useState } from "react";
import { byChapter, minutesOf, removeQuote, searchQuotes, searchWords, timeMark, writeQuote } from "@/domain/highlights";
import type { Highlight, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { placeUnit } from "@/domain/progress";
import { ClockInputs, isSet, minutesIn, NO_CLOCK } from "@/features/shared/ClockInputs";
import { useToday } from "@/features/shared/hooks";
import { editItem } from "@/store/shelfStore";
import { Button, IconButton } from "@/ui/Button";
import { ConfirmButton } from "@/ui/ConfirmButton";
import { BareInput, TextArea, TextField } from "@/ui/controls";
import css from "./Quotes.module.css";
import { QuoteCard } from "./QuoteCard";

/** With fewer than this, reading them is quicker than searching. */
const SEARCH_FROM = 6;

/** For paper and audio: what an e-reader would have copied. */
function QuoteForm({ item, quote, onDone }: { item: MediaItem; quote?: Highlight; onDone: () => void }) {
  const now = useToday();
  const [text, setText] = useState(quote?.text ?? "");
  const [note, setNote] = useState(quote?.note ?? "");
  const [chapter, setChapter] = useState(quote?.chapter ?? "");
  const chapters = [...new Set(item.highlights.map((h) => h.chapter).filter(Boolean))];
  const [page, setPage] = useState(quote?.page ?? "");
  const from = minutesOf(quote?.page ?? null);
  const [time, setTime] = useState(from === null ? NO_CLOCK : { h: String(Math.floor(from / 60)), m: String(from % 60) });
  const heard = from !== null || (placeUnit(item) === "minutes" && !quote?.page);
  const place = heard ? (isSet(time) ? timeMark(minutesIn(time)) : null) : page.trim() || null;
  return (
    <form
      className={css.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        editItem(item.id, writeQuote({ text: text.trim(), note: note.trim(), chapter: chapter.trim(), page: place }, now, quote?.id));
        onDone();
      }}
    >
      <TextArea label={t().quotes.text} value={text} onChange={(e) => setText(e.target.value)} required autoFocus />
      <TextArea label={t().quotes.note} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      {heard ? (
        <fieldset className={css.time}>
          <legend>{t().quotes.time}</legend>
          <ClockInputs name={t().quotes.time} value={time} onChange={setTime} />
        </fieldset>
      ) : (
        <TextField label={t().quotes.pageField} inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value)} />
      )}
      <TextField label={t().quotes.chapter} list="shelf-chapters" value={chapter} onChange={(e) => setChapter(e.target.value)} />
      <datalist id="shelf-chapters">
        {chapters.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <div className={css.row}>
        <Button type="submit">{t().common.save}</Button>
        <Button tone="plain" onClick={onDone}>
          {t().common.cancel}
        </Button>
      </div>
    </form>
  );
}

/** Every passage kept from one book, or the ones marked there to look up later. This is where they are changed, wherever they came from. */
export function BookQuotes({ item, kind }: { item: MediaItem; kind: Highlight["kind"] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const highlights = item.highlights.filter((h) => h.kind === kind);
  const searchable = highlights.length >= SEARCH_FROM;
  const query = useDeferredValue(searchable ? typed : "");
  const found = searchQuotes(highlights, query);
  const words = searchWords(query);
  const done = (): void => setEditing(null);
  const waiting = found.filter((h) => !h.done);
  const over = found.filter((h) => h.done);
  const card = (h: Highlight) =>
    editing === h.id ? (
      <QuoteForm key={h.id} item={item} quote={h} onDone={done} />
    ) : (
      <QuoteCard key={h.id} item={item} highlight={h} words={words} open={open === h.id} onOpen={() => setOpen(open === h.id ? null : h.id)}>
        <IconButton icon="edit" label={t().common.edit} onClick={() => setEditing(h.id)} />
        <ConfirmButton small label={t().common.remove} question={t().quotes.removeAsk} onConfirm={() => editItem(item.id, removeQuote(h.id))} />
      </QuoteCard>
    );
  return (
    <div className={css.stack}>
      {!highlights.length && editing !== "new" && <p>{item.reader ? t().quotes.noneReader : t().quotes.none}</p>}
      {searchable && <BareInput type="search" label={t().quotes.search} value={typed} onChange={(e) => setTyped(e.target.value)} />}
      {searchable && !found.length && <p role="status">{t().quotes.noMatch}</p>}
      {byChapter(waiting).map((chapter) => (
        <section key={chapter.name} className={css.chapter}>
          {chapter.name && <h3>{chapter.name}</h3>}
          {chapter.quotes.map(card)}
        </section>
      ))}
      {over.length > 0 && (
        <section className={css.chapter}>
          <h3>{t().quotes.lookedUp(over.length)}</h3>
          {over.map(card)}
        </section>
      )}
      {highlights.some((h) => h.synced) && <p className={css.soft}>{t().quotes.fromReader}</p>}
      {kind === "lookup" ? null : editing === "new" ? (
        <QuoteForm item={item} onDone={done} />
      ) : (
        <Button className={css.add} onClick={() => setEditing("new")}>
          {t().quotes.write}
        </Button>
      )}
    </div>
  );
}
