"use client";

import { byMonth, finishedIn, matches, perfectIn, type ArchiveFilter } from "@/domain/archive";
import { BOOK_KINDS, CATEGORIES, categoryOf } from "@/domain/kinds";
import { isComplete100 } from "@/domain/progress";
import type { MediaKind } from "@/domain/types";
import { company, formatNames, joined, place } from "@/features/shared/describe";
import { t } from "@/i18n";
import { countryName, hours, monthTitle, platformName, shortDate } from "@/i18n/format";
import { useLibrary } from "@/features/shared/hooks";
import { SectionTitle, Toolbar } from "@/features/shared/TitleRow";
import { openArchive, openItem, setArchive, setArchiveView, useUi } from "@/store/uiStore";
import { Button, IconButton } from "@/ui/Button";
import { Cover } from "@/ui/Cover";
import { EmptyPage } from "@/ui/marks";
import { Kind, Polaroid } from "@/ui/Polaroid";
import { Select } from "@/ui/Select";
import css from "./Archive.module.css";
import { YearPicker } from "./Year";

/** Every kind of book is just "books". */
const kindNames = (kinds: MediaKind[]): string => (BOOK_KINDS.every((k) => kinds.includes(k)) ? joined(t().categories.books, kindNames(kinds.filter((k) => !BOOK_KINDS.some((b) => b === k)))) : kinds.map((k) => t().kinds[k]).join(t().archive.and));

/** The narrowing Stats brought along, in words. */
function facetOf(f: ArchiveFilter): string {
  return joined(
    f.month !== undefined && monthTitle(`2000-${String(f.month + 1).padStart(2, "0")}`),
    f.perfect && "100%",
    f.kinds && kindNames(f.kinds),
    f.location && (f.location === "theater" ? t().archive.inTheater : t().archive.atHome),
    f.format && t().formats[f.format],
    f.platform && platformName(f.platform),
    f.countries && (f.countries.map(countryName).join(", ") || t().archive.noCountry),
    f.person && t().describe.with(f.person),
  );
}

export function Archive() {
  const library = useLibrary();
  const year = useUi((s) => s.year);
  const filter = useUi((s) => s.archive);
  const view = useUi((s) => s.archiveView);
  const all = (filter.perfect ? perfectIn : finishedIn)(library, year);
  const inCategory = (category: ArchiveFilter["category"]): number => all.filter(matches({ ...filter, category })).length;
  const months = byMonth(all.filter(matches(filter)));
  const facet = facetOf(filter);
  return (
    <>
      <Toolbar
        filters={<YearPicker />}
      >
        <Select
          narrow
          label={t().archive.category}
          value={filter.category}
          onChange={(category) => setArchive({ category })}
          options={[{ value: "all" as const, label: t().archive.everything }, ...CATEGORIES.map((value) => ({ value, label: t().categories[value] }))].map((o) => ({ ...o, count: inCategory(o.value) }))}
        />
        <IconButton icon="star" label={t().archive.onlyFavorites} aria-pressed={filter.favorites} onClick={() => setArchive({ favorites: !filter.favorites })} />
        <IconButton icon={view === "list" ? "grid" : "list"} label={view === "list" ? t().archive.asPhotos : t().archive.asList} onClick={() => setArchiveView(view === "list" ? "grid" : "list")} />
      </Toolbar>
      {facet && (
        <Button tone="sage" icon="close" className={css.facet} onClick={() => openArchive({})}>
          {t().archive.only(facet)}
        </Button>
      )}
      {months.length === 0 && (
        <EmptyPage title={t().archive.emptyTitle}>{all.length ? t().archive.emptyFiltered : t().archive.empty(year)}</EmptyPage>
      )}
      {months.map(({ month, entries }) => (
        <section key={month}>
          <SectionTitle aside={entries.length}>{monthTitle(month)}</SectionTitle>
          {view === "grid" ? (
            <div className={css.grid}>
              {entries.map(({ item, run, date }, i) => (
                <Polaroid mixed key={run.id} item={item} index={i} badge={run.number > 1 ? `×${run.number}` : undefined} onOpen={() => openItem(item.id)} caption={<><strong>{item.title}</strong>{shortDate(date)}</>} />
              ))}
            </div>
          ) : (
            <ul className={css.list}>
              {entries.map(({ item, run, date }) => (
                <li key={run.id}>
                  <button type="button" onClick={() => openItem(item.id)}>
                    <span className={css.cover}>
                      <Cover item={item} />
                    </span>
                    <span className={css.text}>
                      <strong>
                        {item.title}
                        {item.favorite && " ★"}
                        {isComplete100(item) && <em>100%</em>}
                      </strong>
                      <small>
                        <Kind item={item} />
                        {joined(
                          t().kinds[item.kind] !== t().add.types[categoryOf(item)] && t().kinds[item.kind],
                          (item.platform && platformName(item.platform)) ?? (formatNames(item)),
                          item.provider,
                          run.location === "theater" && run.venue ? run.venue : place(run),
                          company(run),
                          run.number > 1 && t().describe.run(run.number),
                          run.timeMins > 0 && hours(run.timeMins),
                        )}
                      </small>
                    </span>
                    <span className={css.date}>{shortDate(date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
