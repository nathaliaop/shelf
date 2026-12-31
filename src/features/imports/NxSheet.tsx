"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { useToday } from "@/features/shared/hooks";
import { applyNxMatch, matchNxTitles, parseNxLog, type NxTitle } from "@/services/imports/nx";
import { canScan } from "@/services/camera/qr";
import { STANDALONE } from "@/services/capabilities";
import { fetchSwitchNames, isSwitchCode, parseSwitchCode, switchTitles } from "@/services/imports/switchCode";
import { editSettings, putItems, startBlank, useShelf } from "@/store/shelfStore";
import { closeDialog, go } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { TextField } from "@/ui/controls";
import { Sheet } from "@/ui/Sheet";
import { DropBox } from "./DropBox";
import { Scanner } from "./Scanner";

/** Brings in the play times of a Switch 1, from its code or from a file. Reading it is all it takes: nothing to pick. */
export function NxSheet({ code = "" }: { code?: string }) {
  const now = useToday();
  const [error, setError] = useState("");
  const [scanner, setScanner] = useState<"none" | "ready" | "open">("none");

  const [loading, setLoading] = useState(Boolean(code));
  const bringIn = async (titles: () => Promise<NxTitle[]>): Promise<void> => {
    setLoading(true);
    setError("");
    try {
      const read = await titles();
      // Looked up only now, so reading the same code twice adds nothing the second time.
      const found = matchNxTitles(read, useShelf.getState().library).filter((m) => m.addedMins > 0);
      if (!found.length) return setError(t().imports.upToDate);
      const games = found.map((m) => applyNxMatch(m, now));
      // Scanned on a phone that never opened shelf before.
      if (!useShelf.getState().welcomed) startBlank();
      putItems(games);
      editSettings({ lastNxImport: new Date().toISOString() });
      go({ section: "play", tab: games.some((g) => g.status === "active") ? "playing" : "finished" });
    } catch (e) {
      setError(errorText(e, t().common.fileUnreadable));
    } finally {
      setLoading(false);
    }
  };
  const readFile = async (file: File | undefined): Promise<void> => {
    if (file) await bringIn(async () => parseNxLog(await file.text()));
  };
  const readCode = async (text: string): Promise<void> => {
    if (text.trim()) await bringIn(async () => switchTitles(parseSwitchCode(text), await fetchSwitchNames()));
  };
  const readScanned = useEffectEvent(() => void readCode(code));
  useEffect(() => {
    readScanned();
    void canScan().then((can) => can && setScanner("ready"));
  }, []);
  return (
    <Sheet title={t().imports.nxTitle} onClose={closeDialog}>
      {!STANDALONE && !code && (
        <>
          <p>
            {t().imports.codeIntro}{" "}
            <a href="/shelf.nro" download>
              {t().imports.getApp}
            </a>
          </p>
          {scanner === "ready" && <Button onClick={() => setScanner("open")}>{t().imports.scan}</Button>}
          {scanner === "open" && (
            <Scanner
              wanted={isSwitchCode}
              onFound={(text) => {
                setScanner("ready");
                void readCode(text);
              }}
            />
          )}
          <TextField label={t().imports.pasteCode} onChange={(e) => void readCode(e.target.value)} />
        </>
      )}
      {!code && (
        <>
          <p>{t().imports.nxIntro}</p>
          <DropBox label={t().imports.drop} accept="application/json,.json" onFiles={([file]) => void readFile(file)} />
        </>
      )}
      {loading && <p role="status">{t().imports.syncing}</p>}
      {error && <p role="alert">{error}</p>}
    </Sheet>
  );
}
