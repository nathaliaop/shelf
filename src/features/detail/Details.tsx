"use client";

import { useState } from "react";
import { parsePeople } from "@/domain/company";
import { categoryOf, isBook, isCourse, isManga } from "@/domain/kinds";
import { switchCopy } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { countryOptions } from "@/i18n/format";
import { PeopleField } from "@/features/shared/PeopleField";
import { YourFields } from "@/features/shared/YourFields";
import { editItem, removeItem } from "@/store/shelfStore";
import { closeDialog, openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { ConfirmButton } from "@/ui/ConfirmButton";
import { Select } from "@/ui/Select";
import css from "./ItemSheet.module.css";

/** Corrects your copy, in the place of the first page. */
export function EditForm({ item, onDone }: { item: MediaItem; onDone: () => void }) {
  const [patch, setPatch] = useState<Partial<MediaItem>>({});
  const [people, setPeople] = useState(item.withWhom.join(", "));
  return (
    <form
      className={css.stack}
      onSubmit={(e) => {
        e.preventDefault();
        editItem(item.id, (i) => ({ ...(patch.format ? switchCopy({ format: patch.format, edition: patch.edition ?? i.edition })(i) : i), ...patch, title: patch.title?.trim() || i.title, withWhom: parsePeople(people) }));
        onDone();
      }}
    >
      <YourFields
        editTitle
        item={{ ...item, ...patch }}
        onChange={({ coverUrl, ...more }) => {
          // A cover is chosen by looking at it: there is nothing left to confirm.
          if (coverUrl !== undefined) editItem(item.id, (i) => ({ ...i, coverUrl }));
          setPatch({ ...patch, ...more });
        }}
      />
      {!isCourse(item) && (
        <Select
          label={t().detail.country}
          value={(patch.country ?? item.country) || ""}
          onChange={(country) => setPatch({ ...patch, country: country || null })}
          options={[...(item.country ? [] : [{ value: "", label: t().detail.notSet }]), ...countryOptions(item.country ?? "US")]}
        />
      )}
      <PeopleField value={people} onChange={setPeople} />
      <div className={css.row}>
        <Button type="submit">{t().common.save}</Button>
        {(isBook(item) || isManga(item)) && (
          <Button tone="plain" icon="plus" onClick={() => openDialog({ type: "add", category: categoryOf(item), like: item.id })}>
            {t().detail.anotherEdition}
          </Button>
        )}
      </div>
    </form>
  );
}

/** The little there is to do about the title itself, quietly: correct your copy, take it off the shelf, and see where its data came from. */
export function TitleTools({ item, editing, onEdit }: { item: MediaItem; editing: boolean; onEdit: () => void }) {
  return (
    <div className={css.quiet}>
      {!editing && (
        <Button tone="plain" icon="edit" onClick={() => onEdit()}>
          {t().common.edit}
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
  );
}
