"use client";

import { useState } from "react";
import { categoryOf, hasOwnDetails, isBook, isManga } from "@/domain/kinds";
import { switchCopy } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { YourFields } from "@/features/shared/YourFields";
import { editItem, removeItem } from "@/store/shelfStore";
import { closeDialog, openDialog } from "@/store/uiStore";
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

/** The little there is to do about the title itself, quietly under its first page: correct your copy, take it off the shelf, and see where its data came from. */
export function TitleFoot({ item, editing, onEdit }: { item: MediaItem; editing: boolean; onEdit: (editing: boolean) => void }) {
  return (
    <footer className={css.foot}>
      {editing && <EditForm item={item} onDone={() => onEdit(false)} />}
      <div className={css.quiet}>
        {hasOwnDetails(item) && !editing && (
          <Button tone="plain" icon="edit" onClick={() => onEdit(true)}>
            {t().common.edit}
          </Button>
        )}
        {(isBook(item) || isManga(item)) && !editing && (
          <Button tone="plain" icon="plus" onClick={() => openDialog({ type: "add", category: categoryOf(item), like: item.id })}>
            {t().detail.anotherEdition}
          </Button>
        )}
        <ConfirmButton
          label={t().detail.delete}
          question={t().detail.deleteAsk(item.title)}
          onConfirm={() => {
            closeDialog();
            removeItem(item.id);
          }}
        />
        {item.source === "rawg" && (
          <a href={`https://rawg.io/games/${item.externalId}`} target="_blank" rel="noreferrer">
            {t().about.gameData}
          </a>
        )}
      </div>
    </footer>
  );
}
