"use client";

import { useEffect, type ComponentType } from "react";
import { SAMPLE_YEAR } from "@/data/sample";
import { today, yearOf } from "@/domain/dates";
import { About } from "@/features/about/About";
import { Play } from "@/features/play/Play";
import { PlaySpread } from "@/features/play/PlaySpread";
import { Read } from "@/features/read/Read";
import { ReadSpread } from "@/features/read/ReadSpread";
import { Find } from "@/features/find/Find";
import { useWide } from "@/features/shared/hooks";
import { Watch } from "@/features/watch/Watch";
import { WatchSpread } from "@/features/watch/WatchSpread";
import { Settings } from "@/features/settings/Settings";
import { Welcome } from "@/features/welcome/Welcome";
import { Year } from "@/features/year/Year";
import { YearSpread } from "@/features/year/YearSpread";
import { resolveLocale, setLocale, t } from "@/i18n";
import { useAuth } from "@/services/sync/auth";
import { useSync } from "@/services/sync/engine";
import type { Section, SidePage } from "@/store/routes";
import { connectStorage, speakSample, useShelf } from "@/store/shelfStore";
import { connectHash, setYear, useUi } from "@/store/uiStore";
import { EmptyPage } from "@/ui/marks";
import { usePaper, type Paper } from "./appearance";
import { Chrome } from "./Chrome";
import { DialogHost } from "./DialogHost";
import { ToastHost } from "./ToastHost";

const PAGES: Record<Section, ComponentType> = { year: Year, read: Read, watch: Watch, play: Play };

/** Where there is room, a section is one page and its tabs are behind arrows. */
const SPREADS: Record<Section, ComponentType> = { year: YearSpread, read: ReadSpread, watch: WatchSpread, play: PlaySpread };

const SIDES: Record<SidePage, ComponentType> = { settings: Settings, about: About };

/** The phone's own bars match the page. */
const PAPER_COLOR: Record<Paper, string> = { light: "#fafcff", dark: "#1c2138" };

interface Props {
  /** Open on the sample shelf instead of asking. */
  openDemo?: boolean;
  /** Starts whichever sync this host offers. Returns its clean-up. */
  connect?: () => () => void;
}

export function ShelfApp({ openDemo = false, connect }: Props) {
  const ready = useShelf((s) => s.ready);
  const welcomed = useShelf((s) => s.welcomed);
  const paper = usePaper();
  const language = resolveLocale(useShelf((s) => s.library.settings.language));
  // Set before the children draw, so every `t()` below already answers in the new language.
  setLocale(language);
  const demo = useShelf((s) => s.demo);
  const empty = useShelf((s) => !s.demo && s.library.items.length === 0);
  const signedIn = useAuth((s) => Boolean(s.email));
  const sync = useSync();
  const section = useUi((s) => s.route.section);
  const side = useUi((s) => s.side);
  const finding = useUi((s) => s.find !== null);
  /** The page stays under the empty field, and gives way to what was found. */
  const typed = useUi((s) => Boolean(s.find?.trim()));
  const whole = useUi((s) => s.whole);
  const wide = useWide();

  useEffect(() => {
    const stops = [connectStorage(openDemo), connectHash()];
    return () => stops.forEach((stop) => stop());
  }, [openDemo]);

  // Only once the diary is open, so what is elsewhere joins it.
  useEffect(() => (ready ? connect?.() : undefined), [ready, connect]);

  useEffect(() => setYear(demo ? SAMPLE_YEAR : yearOf(today())), [demo]);

  useEffect(() => {
    document.documentElement.dataset["paper"] = paper;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAPER_COLOR[paper]);
  }, [paper]);

  useEffect(() => {
    document.documentElement.lang = language === "pt" ? "pt-BR" : "en";
    if (ready) speakSample(language);
  }, [language, ready, demo]);

  if (!ready) return null;
  const Page = side ? SIDES[side] : (whole && wide ? SPREADS : PAGES)[section];
  const waiting = signedIn && empty && !side && (sync.state === "syncing" || sync.state === "error");
  return (
    <>
      {welcomed || signedIn ? (
        <Chrome>
          {finding && !side && !waiting && <Find />}
          {waiting ? (
            <EmptyPage title={sync.state === "error" ? t().settings.sync : t().settings.loadingDiary}>
              {sync.state === "error" ? t().settings.syncFailed(sync.error) : null}
            </EmptyPage>
          ) : (
            (side || !typed) && <Page />
          )}
        </Chrome>
      ) : (
        <Welcome />
      )}
      <DialogHost />
      <ToastHost />
    </>
  );
}
