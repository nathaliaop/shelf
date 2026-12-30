"use client";

import { useState } from "react";
import { hasOwnDetails } from "@/domain/kinds";
import { switchCopy } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { countryName } from "@/i18n/format";
import { YourFields } from "@/features/shared/YourFields";
import { editItem, removeItem } from "@/store/shelfStore";
import { closeDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { ConfirmButton } from "@/ui/ConfirmButton";
import css from "./ItemSheet.module.css";

function EditForm({ item, onDone }: { item: MediaItem; onDone: () => void }) {
  const [patch, setPatch] = useState<Partial<MediaItem>>({});
  return (
    <form
      className={css.stack}
      onSubmit={(e) => {
        e.preventDefault();
        editItem(item.id, (i) => ({ ...(patch.format ? switchCopy({ format: patch.format, edition: patch.edition ?? i.edition })(i) : i), ...patch, title: patch.title?.trim() || i.title }));
        onDone();
      }}
    >
      <YourFields item={{ ...item, ...patch }} onChange={(more) => setPatch({ ...patch, ...more })} />
      <Button className={css.row} type="submit">
        {t().common.save}
      </Button>
    </form>
  );
}

/** What the title is, and the way to take it off the shelf. */
export function Details({ item, onDone }: { item: MediaItem; onDone: () => void }) {
  return (
    <div className={css.stack}>
      {item.country && (
        <p>
          {t().detail.country}: {countryName(item.country)}
        </p>
      )}
      {hasOwnDetails(item) && <EditForm item={item} onDone={onDone} />}
      <div className={css.leave}>
        <ConfirmButton
          label={t().detail.delete}
          question={t().detail.deleteAsk(item.title)}
          onConfirm={() => {
            closeDialog();
            removeItem(item.id);
          }}
        />
      </div>
    </div>
  );
}
