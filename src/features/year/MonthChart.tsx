"use client";

import { useState } from "react";
import { monthOf, yearOf } from "@/domain/dates";
import { BOOK_KINDS } from "@/domain/kinds";
import type { YearStats } from "@/domain/stats";
import { sumMins } from "@/domain/time";
import type { MediaKind, Medium } from "@/domain/types";
import { t } from "@/i18n";
import { hours } from "@/i18n/format";
import { useToday } from "@/features/shared/hooks";
import { openArchive } from "@/store/uiStore";
import { Filters } from "@/ui/controls";
import { cx } from "@/ui/cx";
import { crayon, Paper, TONE_OF } from "@/ui/marks";
import { Tape } from "@/ui/Polaroid";
import css from "./MonthChart.module.css";

const MEDIA = ["read", "watch", "play"] as const;
const VIEWS = ["all", ...MEDIA] as const;
const MEDIUM_KINDS: Record<Medium, MediaKind[]> = {
  read: [...BOOK_KINDS, "manga"],
  watch: ["tv", "movie", "anime_tv", "anime_movie", "course"],
  play: ["game"],
};

/** Hours each month, in crayon, one colour for each way to spend them. Hover for exact hours, or tap a month to open its archive. */
export function MonthChart({ stats, year }: { stats: YearStats; year: number }) {
  const now = useToday();
  const [view, setView] = useState<Medium | "all">("all");
  const [picked, setPicked] = useState<number | null>(null);
  const names = t().monthsShort;
  const months = stats.months[view];
  const peak = Math.max(...months, 1);
  const current = yearOf(now) === year ? monthOf(now) : -1;
  const shown = view === "all" ? MEDIA : [view];
  const split = (month: number | null): string =>
    MEDIA.map((m) => `${t().sections[m]} ${hours(month === null ? sumMins(stats.months[m]) : (stats.months[m][month] ?? 0))}`).join(" · ");
  return (
    <Paper className={css.card} label={t().months.title}>
      <Tape tone="yellow" tilt={4} />
      <div className={css.head}>
        <h2>{t().months.title}</h2>
        <strong aria-live="polite">{picked === null ? hours(sumMins(months)) : `${names[picked]}: ${hours(months[picked] ?? 0)}`}</strong>
      </div>
      <Filters label={t().months.showFor} options={VIEWS.map((value) => ({ value, label: value === "all" ? t().common.all : t().sections[value], swatch: value === "all" ? undefined : crayon(TONE_OF[value]) }))} value={view} onChange={setView} />
      <div className={css.plot} onPointerLeave={() => setPicked(null)}>
        {months.map((mins, i) => (
          <button
            key={i}
            type="button"
            className={css.month}
            aria-label={`${names[i]}: ${hours(mins)}${view === "all" ? ` (${split(i)})` : ""}`}
            aria-current={i === current ? "date" : undefined}
            onPointerEnter={() => setPicked(i)}
            onFocus={() => setPicked(i)}
            onBlur={() => setPicked(null)}
            onClick={() => openArchive({ month: i, ...(view === "all" ? {} : { kinds: MEDIUM_KINDS[view] }) })}
          >
            <span className={css.column}>
              <span className={cx(css.bar, i === picked && css.picked)} style={{ height: `${(mins / peak) * 100}%` }}>
                {shown.map((m) => {
                  const own = stats.months[m][i] ?? 0;
                  return own > 0 && <span key={m} className={crayon(TONE_OF[m])} style={{ flexGrow: own }} />;
                })}
              </span>
            </span>
            <span className={css.name} aria-hidden="true">{names[i]?.[0]?.toUpperCase()}</span>
          </button>
        ))}
      </div>
      {view === "all" && <p className={css.split}>{split(picked)}</p>}
    </Paper>
  );
}
