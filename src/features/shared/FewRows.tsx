"use client";

import { useState, type ReactNode } from "react";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Button } from "@/ui/Button";
import { useWide } from "./hooks";
import { Actions, Rows } from "./TitleRow";

/** Enough for tonight. */
export const TONIGHT = 6;

/** The first few titles on a phone, and the rest behind a button. A wide page has room for all of them. */
export function FewRows({ items, most = TONIGHT, children }: { items: MediaItem[]; most?: number; children: (item: MediaItem, index: number) => ReactNode }) {
  const wide = useWide();
  const [all, showAll] = useState(false);
  // Never a button to show just one more.
  const fits = wide || all || items.length <= most + 1;
  return (
    <>
      <Rows>{(fits ? items : items.slice(0, most)).map(children)}</Rows>
      {!fits && (
        <Actions>
          <Button tone="plain" onClick={() => showAll(true)}>
            {t().common.seeMore(items.length - most)}
          </Button>
        </Actions>
      )}
    </>
  );
}
