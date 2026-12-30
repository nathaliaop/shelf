"use client";

import type { ComponentType } from "react";
import type { TabOf } from "@/store/routes";
import { useUi } from "@/store/uiStore";
import { Anime } from "./Anime";
import { Movies } from "./Movies";
import { Tv } from "./Tv";
import { UpNext } from "./UpNext";

const TABS: Record<TabOf<"watch">, ComponentType> = { next: UpNext, tv: Tv, movies: Movies, anime: Anime };

export function Watch() {
  const Tab = TABS[useUi((s) => (s.route.section === "watch" ? s.route.tab : "next"))];
  return <Tab />;
}
