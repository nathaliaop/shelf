"use client";

import { useEffect, useRef, useState } from "react";
import { makeItem } from "@/domain/factory";
import { CATEGORIES, categoryOf } from "@/domain/kinds";
import { startRun } from "@/domain/mutations";
import { makePlanItem } from "@/domain/plan";
import { plain } from "@/domain/text";
import type { Category, MediaItem, Quarter } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { joined } from "@/features/shared/describe";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { STANDALONE } from "@/services/capabilities";
import { applyDetails, fetchDetails, hitToItem, isSameTitle } from "@/services/search";
import { searchEverywhere, type Found } from "@/services/search/everywhere";
import { addPlan, editItem, putItems } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { closeDialog, openItem } from "@/store/uiStore";
import { Polaroid, type TapeTone } from "@/ui/Polaroid";
import { BareInput } from "@/ui/controls";
import { Sheet } from "@/ui/Sheet";
import css from "./AddSheet.module.css";
import { ConfirmForm, type AddChoice } from "./ConfirmForm";

const NOTHING: Found = { hits: [], problems: [], done: true };

/** Null while nothing was found yet. */
function useSearch(query: string, first: Category): Found | null {
  const [found, setFound] = useState<Found | null>(NOTHING);
  useEffect(() => {
    if (!STANDALONE && query.length < 2) {
      setFound(NOTHING);
      return;
    }
    const controller = new AbortController();
    setFound(null);
    const timer = setTimeout(() => void searchEverywhere(query, first, controller.signal, setFound), STANDALONE ? 0 : 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, first]);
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
            item={item}
            index={i}
            tape={TAPES[i % TAPES.length]!}
            onOpen={() => onPick(item)}
            caption={
              <>
                <strong>{item.title}</strong>
                {joined(t().add.types[categoryOf(item)], note?.(item) || joined(item.year, item.creator))}
              </>
            }
          />
        </li>
      ))}
    </ul>
  );
}

export function AddSheet({ initial, plan }: { initial: Category; plan?: { year: number; quarter: Quarter } | undefined }) {
  const now = useToday();
  const library = useLibrary();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<MediaItem | null>(null);
  const [byHandAsked, askByHand] = useState(false);
  const text = query.trim();
  const search = useSearch(text, initial);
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
  const mine = plan || text.length > 1 ? library.items.filter((i) => !(plan && i.status === "finished") && plain(`${i.title} ${i.subtitle}`).includes(plain(text))).slice(0, 6) : [];
  const shown = (search?.hits ?? []).map(hitToItem).filter((hit) => !mine.some((i) => isSameTitle(i, hit)));

  /** Asked for, or the only way left. */
  const byHandOpen = byHandAsked || Boolean(search?.done && !shown.length && !mine.length);

  const save = (item: MediaItem, choice: AddChoice): void => {
    const added = choice === "now" ? startRun(now)(item) : item;
    putItems([added], t().add.added(item.title));
    if (plan) addPlan(makePlanItem(item.id, plan.year, plan.quarter));
    if (choice === "seen") openItem(item.id);
    else closeDialog();
    fetchDetails(added, library.settings.homeCountry)
      .then((details) => details && editItem(added.id, applyDetails(details)))
      .catch((e: unknown) => notify(t().add.detailsFailed(errorText(e))));
  };

  return (
    <Sheet title={plan ? t().add.planTitle(plan.quarter, plan.year) : t().add.title} onClose={closeDialog}>
      <div ref={top} className={css.page}>
        {draft ? (
          <ConfirmForm initial={draft} onBack={() => setDraft(null)} onSave={save} />
        ) : (
          <>
            <form className={css.search} onSubmit={(e) => e.preventDefault()}>
              <BareInput type="search" autoFocus label={t().add.search} value={query} onChange={(e) => setQuery(e.target.value)} />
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
              {search?.hits.some((hit) => hit.source === "rawg") && (
                <a className={css.source} href="https://rawg.io" target="_blank" rel="noreferrer">
                  {t().about.gameData}
                </a>
              )}
              {!search?.done && <p>{t().add.looking}</p>}
              {search?.problems.map((problem) => (
                <p key={problem} role="alert">
                  {problem}
                </p>
              ))}
              {search?.done && !search.problems.length && shown.length === 0 && mine.length === 0 && text && <p>{t().add.noMatch(text)}</p>}
            </div>
            {STANDALONE && <p className={css.source}>{t().add.builtIn}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
