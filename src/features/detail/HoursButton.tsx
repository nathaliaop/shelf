"use client";

import { useState } from "react";
import { setHoursOn } from "@/domain/mutations";
import { bringsHours, minsOn, sendsHours } from "@/domain/progress";
import { PLATFORMS } from "@/domain/schema";
import type { MediaItem, Platform } from "@/domain/types";
import { PlaceForm } from "@/features/shared/PlaceButton";
import { useToday } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { platformName } from "@/i18n/format";
import { editItem } from "@/store/shelfStore";
import { Button } from "@/ui/Button";
import { BareInput } from "@/ui/controls";
import { Select } from "@/ui/Select";

/** Consoles show the total played, so that is what you type, not what to add. One game can have hours on many platforms. */
export function HoursButton({ item }: { item: MediaItem }) {
  const now = useToday();
  const typedOn = PLATFORMS.filter((p) => !sendsHours(p));
  const usual = typedOn.find((p) => p === item.platform) ?? typedOn.find((p) => item.alsoOn.some((o) => o.platform === p)) ?? "Switch 2";
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [platform, setPlatform] = useState<Platform>(usual);
  if (!open) {
    return (
      <Button tone="plain" onClick={() => setOpen(true)}>
        {bringsHours(item) ? t().detail.hoursElsewhere : t().detail.updateHours}
      </Button>
    );
  }
  const save = (): void => {
    if (typed) editItem(item.id, setHoursOn(platform, Math.round(Number(typed) * 60), now));
    setTyped("");
    setOpen(false);
  };
  return (
    <PlaceForm onSubmit={save}>
      <Select bare label={t().common.platform} value={platform} onChange={setPlatform} options={typedOn.map((value) => ({ value, label: platformName(value) }))} />
      <BareInput type="number" inputMode="decimal" min={0} max={99_999} step="any" autoFocus label={t().detail.totalHours} placeholder={String(Math.round(minsOn(item, platform) / 6) / 10)} value={typed} onChange={(e) => setTyped(e.target.value)} />
      <span>h</span>
    </PlaceForm>
  );
}
