"use client";

import { useSyncExternalStore } from "react";
import type { Settings } from "@/domain/types";
import { useShelf } from "@/store/shelfStore";

export type Paper = "light" | "dark";
const DARK = "(prefers-color-scheme: dark)";

/** A host that has its own light and dark switch writes it on the page as `data-theme`. */
function devicePaper(): Paper {
  const host = document.documentElement.dataset["theme"];
  if (host === "light" || host === "dark") return host;
  return window.matchMedia(DARK).matches ? "dark" : "light";
}
function watchDevice(changed: () => void): () => void {
  const query = window.matchMedia(DARK);
  const host = new MutationObserver(changed);
  query.addEventListener("change", changed);
  host.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    query.removeEventListener("change", changed);
    host.disconnect();
  };
}

export const resolvePaper = (choice: Settings["theme"], device: Paper): Paper => (choice === "auto" ? device : choice);

/** The paper on screen now, following the device when nothing was chosen. */
export function usePaper(): Paper {
  const choice = useShelf((s) => s.library.settings.theme);
  const device = useSyncExternalStore(watchDevice, devicePaper, () => "light" as const);
  return resolvePaper(choice, device);
}
