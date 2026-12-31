"use client";

import type { ArchiveEntry } from "@/domain/archive";
import { origins, type OriginCount, type OriginRow, type OriginShelf } from "@/domain/origins";
import { useLibrary } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { countryName } from "@/i18n/format";
import { openArchive } from "@/store/uiStore";
import { cx } from "@/ui/cx";
import { crayon, type Tone } from "@/ui/marks";
import { Card } from "./Card";
import css from "./OriginsCard.module.css";
import stats from "./Stats.module.css";

/** In the order countries are named, and berry for the rest. */
const TONES: Tone[] = ["green", "honey", "blue", "plum", "coral", "teal"];
const shelfName = (shelf: OriginShelf): string => (shelf === "shows" ? t().stats.shows : t().categories[shelf]);

/** One full bar per shelf, split by country, with its key right under it. */
function Split({ row, named }: { row: OriginRow; named: string[] }) {
  const tone = ({ origin }: OriginCount): string | undefined => crayon((origin && TONES[named.indexOf(origin)]) || "berry");
  const name = ({ origin, countries }: OriginCount): string => (origin === "US" ? t().stats.us : origin || countries.length === 1 ? countryName(origin ?? countries[0]!) : t().stats.world);
  return (
    <li>
      <h3>{shelfName(row.shelf)}</h3>
      <div className={css.bar} aria-hidden="true">
        {row.origins.map((o) => (
          <span key={o.origin} className={tone(o)} style={{ flexGrow: o.count }} />
        ))}
      </div>
      <div className={css.key}>
        {row.origins.map((o) => (
          <button key={o.origin} type="button" onClick={() => openArchive({ kinds: row.kinds, countries: o.countries })}>
            <span className={cx(css.swatch, tone(o))} aria-hidden="true" />
            {name(o)} <strong>{o.count}</strong>
          </button>
        ))}
      </div>
      {row.unknown > 0 && (
        <button type="button" className={cx(stats.note, css.lost)} onClick={() => openArchive({ kinds: row.kinds, countries: [] })}>
          {t().stats.unplaced(row.unknown)}
        </button>
      )}
    </li>
  );
}

export function OriginsCard({ finished }: { finished: ArchiveEntry[] }) {
  const home = useLibrary().settings.homeCountry;
  const { rows, countries, named } = origins(finished, home);
  if (!rows.length) return null;
  const kinds = rows.flatMap((r) => r.kinds);
  return (
    <Card title={t().stats.origins}>
      <ul className={css.rows}>
        {rows.map((row) => (
          <Split key={row.shelf} row={row} named={named} />
        ))}
      </ul>
      <h3 className={css.together}>{t().stats.allCountries}</h3>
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
