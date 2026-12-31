"use client";

import { useState } from "react";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { useToday } from "@/features/shared/hooks";
import { STANDALONE } from "@/services/capabilities";
import { alreadyHere, bringAll, findOwn } from "@/services/imports/bringIn";
import { fillIn, parseFill, tidyNames, type Fill } from "@/services/imports/fill";
import { isUnstarted, parseHistory, type Past } from "@/services/imports/history";
import { hasIsbn, withIsbnCovers } from "@/services/imports/isbnCovers";
import { lookUpAll } from "@/services/imports/lookUp";
import { parseNotes } from "@/services/imports/notes";
import { parseOwned, rememberOwned } from "@/services/imports/steamOwned";
import { readTexts } from "@/services/imports/zip";
import { putItems, startBlank, useShelf } from "@/store/shelfStore";
import { closeDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { DropBox } from "./DropBox";
import { Gaps } from "./Gaps";
import css from "./Imports.module.css";

/** Up to here, titles never started just go to the queue. A longer list is worth a question. */
const FEW = 30;

/** Brings in years of shows, movies and books from the apps they were kept in. */
export function HistorySheet() {
  const now = useToday();
  const [step, setStep] = useState<{ done: number; total: number; books: boolean } | null>(null);
  const [asking, setAsking] = useState<Past[] | null>(null);
  const [said, setSaid] = useState("");
  /** Those of the file, by their ids here. */
  const [came, setCame] = useState<Set<string> | null>(null);
  const [finished, setFinished] = useState(false);

  const read = async (files: File[]): Promise<void> => {
    if (!files.length) return;
    putItems(tidyNames(useShelf.getState().library.items));
    setSaid("");
    setCame(null);
    try {
      const texts = await readTexts(files);
      const notes = parseNotes(texts.filter((f) => /\.md$/i.test(f.name)));
      const owned = texts.map((f) => parseOwned(f.text)).find(Boolean);
      if (owned) {
        rememberOwned(owned);
        setFinished(true);
        return setSaid(t().imports.ownedDone);
      }
      const fills: Fill[] = [];
      const tables = texts.filter((f) => {
        const fill = /\.md$/i.test(f.name) ? [] : parseFill(f);
        if (fill) fills.push(...fill);
        return !fill;
      });
      if (fills.length) fillGaps(fills);
      if (fills.length && !tables.length && !notes.length) return;
      const all = [...notes, ...(tables.length || !notes.length ? parseHistory(tables) : [])];
      const unstarted = all.filter(isUnstarted).length;
      if (unstarted > FEW && unstarted < all.length) setAsking(all);
      else await bring(all);
    } catch (e) {
      setSaid(errorText(e, t().common.fileUnreadable));
    }
  };

  /** A list with countries or covers for what is already here. */
  const fillGaps = (fills: Fill[]): void => {
    const filled = fillIn(useShelf.getState().library.items, fills);
    putItems(filled);
    setSaid(filled.length ? t().imports.historyFilled(filled.length) : t().imports.upToDate);
    setCame(null);
    setFinished(true);
  };

  const bring = async (listed: Past[]): Promise<void> => {
    setAsking(null);
    try {
      const { items, settings } = useShelf.getState().library;
      const known = listed.map((past) => alreadyHere(past, items));
      const news = listed.filter((_, i) => !known[i]);
      const covers = listed.filter(hasIsbn).length;
      const total = news.length + covers;
      const books = listed.every((past) => past.kind === "book");
      setStep({ done: 0, total, books });
      const answers = await lookUpAll(news, settings.homeCountry, (done) => setStep({ done, total, books }));
      let done = news.length;
      const all = await withIsbnCovers(listed, () => setStep({ done: ++done, total, books }));
      const found = all.map((_, i) => known[i] ?? answers[news.indexOf(listed[i]!)] ?? null);
      if (!useShelf.getState().welcomed) startBlank();
      const changed = bringAll(all, found, useShelf.getState().library.items, now);
      if (changed.length) putItems(changed);
      const shelf = useShelf.getState().library.items;
      setCame(new Set(all.flatMap((past, i) => findOwn(past, found[i] ?? null, shelf)?.id ?? [])));
      if (!changed.length) return setSaid(t().imports.upToDate);
      setFinished(true);
      setSaid(t().imports.historyDone(changed.length));
    } catch (e) {
      setSaid(errorText(e, t().common.fileUnreadable));
    } finally {
      setStep(null);
    }
  };

  const from = t().imports.historyFrom;
  return (
    <Sheet title={t().imports.historyTitle} onClose={closeDialog}>
      {step ? (
        <>
          <p role="status">{(step.books ? t().imports.historyBooks : t().imports.historyLooking)(step.done, step.total)}</p>
          <progress className={css.progress} value={step.done} max={step.total} aria-label={t().imports.historyTitle} />
          <p>{t().imports.historyStay}</p>
        </>
      ) : asking ? (
        <>
          <p>{t().imports.historyUnstarted(asking.filter(isUnstarted).length)}</p>
          <div className={css.answers}>
            <Button onClick={() => void bring(asking.filter((p) => !isUnstarted(p)))}>{t().imports.historyOnlySeen}</Button>
            <Button tone="plain" onClick={() => void bring(asking)}>
              {t().imports.historyAll}
            </Button>
          </div>
        </>
      ) : (
        !finished && (
          <>
            <p>{t().imports.historyIntro}</p>
            <ul className={css.from}>
              {[from.bingers, from.skoob, from.obsidian, from.steam].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <DropBox label={t().imports.historyDrop} accept=".zip,.csv,.md,.json,.txt,.html,.htm,application/json,application/zip,text/csv,text/markdown,text/plain,text/html" multiple onFiles={(files) => void read(files)} />
          </>
        )
      )}
      {said && <p role={finished ? "status" : "alert"}>{said}</p>}
      {came && !STANDALONE && <Gaps ids={came} />}
      {finished && <Button onClick={closeDialog}>{t().common.close}</Button>}
    </Sheet>
  );
}
