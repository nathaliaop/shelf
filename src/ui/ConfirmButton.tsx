"use client";

import { useState } from "react";
import { t } from "@/i18n";
import { Button, IconButton } from "./Button";
import css from "./controls.module.css";

/** For what cannot be taken back: the first tap asks, the second does it. `small` is only a bin until then. */
export function ConfirmButton({ label, question, onConfirm, small }: { label: string; question: string; onConfirm: () => void; small?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return small ? (
      <IconButton icon="trash" label={label} onClick={() => setAsking(true)} />
    ) : (
      <Button tone="danger" icon="trash" onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  return (
    <div className={css.ask} role="alert">
      <p>{question}</p>
      <Button tone="danger" onClick={onConfirm}>
        {t().common.yesRemove}
      </Button>
      <Button tone="plain" onClick={() => setAsking(false)}>
        {t().common.cancel}
      </Button>
    </div>
  );
}
