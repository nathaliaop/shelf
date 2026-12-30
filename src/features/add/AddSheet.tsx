"use client";

import { useEffect, useRef, useState } from "react";
import { anotherEdition, makeItem } from "@/domain/factory";
import { CATEGORIES, categoryOf, isSeries, mediumOf } from "@/domain/kinds";
import { doneBefore, startRun } from "@/domain/mutations";
import { makePlanItem } from "@/domain/plan";
import { hasWords } from "@/domain/text";
import type { Category, IsoDate, MediaItem, Quarter } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { joined } from "@/features/shared/describe";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { STANDALONE } from "@/services/capabilities";
import { applyDetails, fetchDetails, hitToItem, isSameTitle } from "@/services/search";
import { picturesReady, shortlist, smallCover } from "@/services/search/shortlist";
import { isOf, searchEverywhere, type Found } from "@/services/search/everywhere";
import { addPlan, editItem, putItems } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { closeDialog, openItem, showItem } from "@/store/uiStore";
import { Icon } from "@/ui/Icon";
import { Polaroid, type TapeTone } from "@/ui/Polaroid";
import { BareInput } from "@/ui/controls";
import { Select } from "@/ui/Select";
import { Sheet } from "@/ui/Sheet";
import css from "./AddSheet.module.css";
import { ConfirmForm, type AddChoice } from "./ConfirmForm";

/** No catalogue knows courses: those are written in by hand. */
const SEARCHED = CATEGORIES.filter((c) => c !== "courses");

/** Pictures waited for before anything shows. The others load as you scroll. */
const IN_SIGHT = 9;

const NOTHING: Found = { hits: [], problems: [], done: true, waiting: [] };

/** A pause in the typing, long enough to look something up. */
const PAUSE = 450;

/** What was typed, once the typing paused. Half a word is in too many titles, and their covers would come and go. */
function useSettled(text: string): string {
  const [settled, settle] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => settle(text), PAUSE);
    return () => clearTimeout(timer);
  }, [text]);
  return text && settled;
}

/** Null while nothing was found yet. */
function useSearch(query: string, first: Category, only: Category | null): Found | null {
  const [found, setFound] = useState<Found | null>(NOTHING);
  useEffect(() => {
    if (!STANDALONE && query.length < 2) {
      setFound(NOTHING);
      return;
    }
    const controller = new AbortController();
    setFound(null);
    let latest = 0;
    const show = async (next: Found): Promise<void> => {
      const turn = ++latest;
      await picturesReady(shortlist(next.hits, query).best.slice(0, IN_SIGHT).flatMap((hit) => (hit.coverUrl ? smallCover(hit.coverUrl) : [])));
      if (turn === latest && !controller.signal.aborted) setFound(next);
    };
    const timer = setTimeout(() => void searchEverywhere(query, first, controller.signal, (next) => void show(next), only), STANDALONE ? 0 : PAUSE);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, first, only]);
  return found;
}

const DEFAULT_KIND = { books: "book_fiction", manga: "manga", tv: "tv", movies: "movie", anime: "anime_tv", courses: "course", games: "game" } as const;

const TAPES: TapeTone[] = ["teal", "amber", "violet", "pink"];
/** Titles as loose photos, ready to be stuck on a page. */
function Photos({ items, onPick, note }: { items: MediaItem[]; onPick: (item: MediaItem) => void; note?: (item: MediaItem) => string | false }) {
  return items.length === 0 ? null : (
    <ul className={css.photos}>
      {items.map((item, i) => (
        <li key={`${item.kind}-${item.externalId ?? `${item.title}-${item.id}`}`}>
          <Polaroid
            item={item.coverUrl ? { ...item, coverUrl: smallCover(item.coverUrl) } : item}
            index={i}
            tape={TAPES[i % TAPES.length]!}
            onOpen={() => onPick(item)}
            caption={
              <>
                <strong>{item.title}</strong>
                <span className={css.kind}>
                  <Icon name={mediumOf(item)} size={18} /> {t().add.types[categoryOf(item)]}
                </span>
                {note?.(item) || joined(item.year, item.creator)}
              </>
            }
          />
        </li>
      ))}
    </ul>
  );
}

export function AddSheet({ initial, plan, like }: { initial: Category; plan?: { year: number; quarter: Quarter } | undefined; like?: string | undefined }) {
  const now = useToday();
  const library = useLibrary();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<MediaItem | null>(() => {
    const known = library.items.find((i) => i.id === like);
    return known ? anotherEdition(known) : null;
  });
  const [byHandAsked, askByHand] = useState(false);
  const text = query.trim();
  const [only, setOnly] = useState<Category | null>(null);
  /** What was asked for. Narrowing down what is there already needs no new search. */
  const [asked, setAsked] = useState<Category | null>(null);
  const narrow = (value: Category | "all"): void => {
    const next = value === "all" ? null : value;
    setOnly(next);
    if (asked) setAsked(next);
  };
  const fits = (item: Pick<MediaItem, "kind">): boolean => isOf(item, only);
  const search = useSearch(text, initial, asked);
  const top = useRef<HTMLDivElement>(null);

  const pick = (item: MediaItem): void => {
    setDraft(item);
    top.current?.scrollIntoView({ block: "start" });
  };
  const byHand = (category: Category): void => pick(makeItem({ kind: DEFAULT_KIND[category], title: text }));
  /** What you have already is opened, never added twice. From the plan, it goes on the plan. */
  const useMine = (item: MediaItem): void => {
    if (!plan) return openItem(item.id);
    addPlan(makePlanItem(item.id, plan.year, plan.quarter));
    closeDialog();
  };
  const typed = useSettled(text);
  const mine = plan || typed.length > 1 ? library.items.filter((i) => fits(i) && !(plan && i.status === "finished") && hasWords(`${i.title} ${i.subtitle}`, typed)).slice(0, 6) : [];
  const [all, showAll] = useState("");
  const { best, rest } = shortlist((search?.hits ?? []).filter(fits), text);
  const isNew = (hit: MediaItem): boolean => !mine.some((i) => isSameTitle(i, hit));
  const more = rest.map(hitToItem).filter(isNew);
  const shown = [...best.map(hitToItem).filter(isNew), ...(all === text ? more : [])];

  /** Asked for, or the only way left. */
  const byHandOpen = byHandAsked || Boolean(search?.done && !shown.length && !more.length && !mine.length);

  const save = (item: MediaItem, choice: AddChoice, date?: IsoDate | null): void => {
    const over = date === undefined ? null : doneBefore(date, now);
    const added = over ? over(item) : choice === "now" ? startRun(now)(item) : item;
    putItems([added]);
    if (plan) addPlan(makePlanItem(item.id, plan.year, plan.quarter));
    if (choice === "seen") openItem(item.id);
    else if (plan) closeDialog();
    else showItem(added);
    fetchDetails(added, library.settings.homeCountry)
      .then((details) => {
        if (!details) return;
        // The episodes of a show seen already come now, so this is when they are ticked.
        const brings = applyDetails(details);
        editItem(added.id, over && isSeries(item) ? (i) => over(brings(i)) : brings);
      })
      .catch((e: unknown) => notify(t().add.detailsFailed(errorText(e))));
  };

  return (
    <Sheet title={plan ? t().add.planTitle(plan.quarter, plan.year) : t().add.title} onClose={closeDialog}>
      <div ref={top} className={css.page}>
        {draft ? (
          <ConfirmForm initial={draft} onBack={() => (like ? openItem(like) : setDraft(null))} onSave={save} />
        ) : (
          <>
            <form className={css.search} onSubmit={(e) => e.preventDefault()}>
              <BareInput type="search" autoFocus label={t().add.search} value={query} onChange={(e) => {
                setQuery(e.target.value);
                setAsked(only);
              }} />
              <Select narrow label={t().add.what} value={only ?? "all"} onChange={narrow} options={[{ value: "all" as const, label: t().add.anything }, ...SEARCHED.map((value) => ({ value, label: t().add.types[value] }))]} />
            </form>
            {text && !byHandOpen && (
              <button type="button" className={css.ask} onClick={() => askByHand(true)}>
                {t().add.byHandAsk}
              </button>
            )}
            {text && byHandOpen && (
              <div role="group" aria-label={t().add.byHand(text)}>
                <p>{t().add.byHand(text)}</p>
                <div className={css.kinds}>
                  {CATEGORIES.map((category) => (
                    <button key={category} type="button" onClick={() => byHand(category)}>
                      {t().add.types[category]}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {mine.length > 0 && (
              <>
                <h3>{t().add.onShelf}</h3>
                <Photos
                  items={mine}
                  onPick={useMine}
                />
              </>
            )}
            <div aria-live="polite" className={css.page}>
              <Photos
                items={shown}
                onPick={(hit) => {
                  const have = library.items.find((i) => isSameTitle(i, hit));
                  if (have) useMine(have);
                  else pick(hit);
                }}
                note={(hit) => library.items.some((i) => isSameTitle(i, hit)) && t().add.mine}
              />
              {search?.done && more.length > 0 && all !== text && (
                <button type="button" className={css.ask} onClick={() => showAll(text)}>
                  {t().common.seeMore(more.length)}
                </button>
              )}
              {search?.hits.some((hit) => hit.source === "rawg") && (
                <a className={css.source} href="https://rawg.io" target="_blank" rel="noreferrer">
                  {t().about.gameData}
                </a>
              )}
              {!search?.done && <p>{t().add.looking(search?.waiting.map((c) => t().categories[c].toLowerCase()) ?? [])}</p>}
              {search?.problems.map((problem) => (
                <p key={problem} role="alert">
                  {problem}
                </p>
              ))}
              {search?.done && !search.problems.length && shown.length + more.length + mine.length === 0 && text && <p>{t().add.noMatch(text)}</p>}
            </div>
            {STANDALONE && <p className={css.source}>{t().add.builtIn}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
