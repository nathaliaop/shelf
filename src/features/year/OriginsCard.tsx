"use client";

import type { ArchiveEntry } from "@/domain/archive";
import { origins, type Origin, type OriginRow, type OriginShelf } from "@/domain/origins";
import { useLibrary } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { countryName } from "@/i18n/format";
import { openArchive } from "@/store/uiStore";
import { cx } from "@/ui/cx";
import { crayon, type Tone } from "@/ui/marks";
import { Card } from "./Card";
import css from "./OriginsCard.module.css";
import stats from "./Stats.module.css";

const TONE: Record<Origin, Tone> = { home: "green", us: "honey", japan: "blue", world: "berry" };
const shelfName = (shelf: OriginShelf): string => (shelf === "shows" ? t().stats.shows : t().categories[shelf]);

/** One full bar per shelf, split between home, the US and everywhere else, with its key right under it. */
function Split({ row, home }: { row: OriginRow; home: string }) {
  const name = (origin: Origin): string => (origin === "home" ? countryName(home) : origin === "japan" ? countryName("JP") : t().stats[origin]);
  return (
    <li>
      <h3>{shelfName(row.shelf)}</h3>
      <div className={css.bar} aria-hidden="true">
        {row.origins.map((o) => (
          <span key={o.origin} className={crayon(TONE[o.origin])} style={{ flexGrow: o.count }} />
        ))}
      </div>
      <div className={css.key}>
        {row.origins.map((o) => (
          <button key={o.origin} type="button" onClick={() => openArchive({ kinds: row.kinds, countries: o.countries })}>
            <span className={cx(css.swatch, crayon(TONE[o.origin]))} aria-hidden="true" />
            {name(o.origin)} <strong>{o.count}</strong>
          </button>
        ))}
      </div>
      {row.unknown > 0 && <p className={stats.note}>{t().stats.unplaced(row.unknown)}</p>}
    </li>
  );
}

export function OriginsCard({ finished }: { finished: ArchiveEntry[] }) {
  const home = useLibrary().settings.homeCountry;
  const { rows, countries } = origins(finished, home);
  if (!rows.length) return null;
  const kinds = rows.flatMap((r) => r.kinds);
  return (
    <Card title={t().stats.origins} tape="violet">
      <ul className={css.rows}>
        {rows.map((row) => (
          <Split key={row.shelf} row={row} home={home} />
        ))}
      </ul>
      <div className={stats.chips}>
        {countries.map(({ country, count }) => (
          <button key={country} type="button" onClick={() => openArchive({ kinds, countries: [country] })}>
            {countryName(country)} {count}
          </button>
        ))}
      </div>
    </Card>
  );
}
