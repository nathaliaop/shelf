import type { ReactNode } from "react";
import { useDlcLook } from "@/features/imports/DlcCheck";
import { useHasPending, useWatchPending } from "@/features/imports/pending";
import type { Category } from "@/domain/types";
import { t } from "@/i18n";
import { useWide } from "@/features/shared/hooks";
import { useSync } from "@/services/sync/engine";
import { addressOf, SECTION_NAMES, tabsOf, toHash, type Route, type Section, type Tab } from "@/store/routes";
import { goBack, goSection, openDialog, openSide, useUi } from "@/store/uiStore";
import { Button, IconButton } from "@/ui/Button";
import { Tabs } from "@/ui/controls";
import { Icon } from "@/ui/Icon";
import { tapeColor, type TapeTone } from "@/ui/Polaroid";
import css from "./Chrome.module.css";
import { ThemeToggle } from "./ThemeToggle";
import { Brand } from "./Wordmark";

const ADD_HERE: Record<string, Category> = {
  "watch-tv": "tv",
  "watch-next": "tv",
  "watch-movies": "movies",
  "watch-anime": "anime",
};
function categoryHere(route: Route, showing: Record<string, string>): Category {
  if (route.section === "read") return showing["read-genre"] === "manga" ? "manga" : "books";
  if (toHash(route) === "watch-next" && showing["watch-next"] === "courses") return "courses";
  return ADD_HERE[toHash(route)] ?? (route.section === "play" ? "games" : "books");
}

/** The open section wears the tape of its titles. */
const TAB_OF: Record<Section, TapeTone> = { year: "yellow", read: "teal", watch: "violet", play: "green" };

const nameOf = ({ route, whole }: { route: Route; whole: boolean }): string => (whole ? t().sections[route.section] : t().tabs[route.tab]);

function MainNav() {
  const current = useUi((s) => (s.side ? null : s.route.section));
  return (
    <nav className={css.nav} aria-label={t().nav.main}>
      {SECTION_NAMES.map((name) => (
        <button key={name} type="button" aria-current={name === current ? "page" : undefined} data-section={name} style={tapeColor(TAB_OF[name])} onClick={() => goSection(name)}>
          <Icon name={name} size={22} />
          {t().sections[name]}
        </button>
      ))}
    </nav>
  );
}

export function Chrome({ children }: { children: ReactNode }) {
  const route = useUi((s) => s.route);
  const filters = useUi((s) => s.filters);
  const side = useUi((s) => s.side);
  const whole = useUi((s) => s.whole);
  const cameFrom = useUi((s) => s.cameFrom);
  const typed = useUi((s) => Boolean(s.find?.trim()));
  const wide = useWide();
  const syncFailed = useSync((s) => s.state === "error");
  const pending = useHasPending();
  useWatchPending();
  useDlcLook();
  return (
    <>
      <header className={css.header}>
        <button type="button" className={css.home} onClick={() => goSection("year")} aria-label={t().nav.home}>
          <Brand />
        </button>
        <MainNav />
        <div className={css.tools}>
          <Button onClick={() => openDialog({ type: "add", category: categoryHere(route, filters) })}>{t().common.addTitle}</Button>
          <IconButton icon="info" label={t().nav.about} aria-current={side === "about" ? "page" : undefined} onClick={() => openSide("about")} />
          <ThemeToggle />
          <IconButton icon="settings" label={syncFailed ? t().nav.settingsAlert : t().nav.settings} dot={pending ? t().nav.settingsPending : undefined} className={syncFailed ? css.alert : undefined} aria-current={side === "settings" ? "page" : undefined} onClick={() => openSide("settings")} />
        </div>
      </header>
      <main className={css.main} data-page={side ?? addressOf(route, whole)} data-finding={typed && !side ? "" : undefined}>
        {side ? (
          <h1 className={css.title}>{t()[side].title}</h1>
        ) : wide && !whole ? (
          <div data-back className={css.back}>
            <IconButton icon="left" label={t().nav.back(cameFrom ? nameOf(cameFrom) : t().sections[route.section])} onClick={() => (cameFrom ? goBack() : goSection(route.section))} />
            <h1>{t().tabs[route.tab]}</h1>
          </div>
        ) : wide ? (
          <h1 className="visually-hidden">{t().sections[route.section]}</h1>
        ) : (
          <>
            <h1 className="visually-hidden">{t().sections[route.section]}</h1>
            <Tabs
              label={t().nav.pages(t().sections[route.section])}
              options={tabsOf(route.section).map((value) => ({ value, label: t().tabs[value] }))}
              value={route.tab as Tab}
              onChange={(tab) => goSection(route.section, tab)}
            />
            {cameFrom && (
              <button data-back type="button" className={css.wayBack} aria-label={t().nav.back(nameOf(cameFrom))} onClick={goBack}>
                <Icon name="left" size={18} /> {nameOf(cameFrom)}
              </button>
            )}
          </>
        )}
        {children}
      </main>
    </>
  );
}
