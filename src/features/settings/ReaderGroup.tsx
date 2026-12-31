"use client";

import { useState } from "react";
import { t } from "@/i18n";
import { fingerprint, newReaderKey } from "@/services/readerKey";
import { editSettings, useShelf } from "@/store/shelfStore";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import css from "./Settings.module.css";

const URL_VAR = "SHELF_API_URL";
const TOKEN_VAR = "SHELF_API_TOKEN";

/** Lets the server that looks after the Kindle send its books here. The key is shown once; only its fingerprint is kept. */
export function ReaderGroup() {
  const connected = useShelf((s) => s.library.settings.readerKey !== "");
  const [key, setKey] = useState("");
  const [copied, setCopied] = useState<"" | "url" | "token" | "all">("");
  const make = async (): Promise<void> => {
    const fresh = newReaderKey();
    editSettings({ readerKey: await fingerprint(fresh) });
    setKey(fresh);
    setCopied("");
  };
  const copy = async (which: "url" | "token" | "all", text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      window.setTimeout(() => setCopied((cur) => (cur === which ? "" : cur)), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts; value remains user-select: all.
    }
  };
  const apiUrl = key ? `${window.location.origin}/api` : "";
  const both = key ? `${URL_VAR}=${apiUrl}\n${TOKEN_VAR}=${key}` : "";
  return (
    <div className={css.item}>
      <div className={css.itemHead}>
        <span className={css.label}>{t().reader.title}</span>
        {connected && <span className={css.statusOk}>{t().reader.connected}</span>}
      </div>
      {key && (
        <div className={css.keyBlock}>
          <p className={css.muted}>{t().reader.paste}</p>
          <div className={css.copyField}>
            <span className={css.copyLabel}>{URL_VAR}</span>
            <div className={css.copyBox}>
              <span className={css.copyVal}>{apiUrl}</span>
              <button
                type="button"
                className={copied === "url" ? `${css.copyIcon} ${css.copyDone}` : css.copyIcon}
                aria-label={copied === "url" ? t().reader.copied : t().reader.copyUrl}
                title={copied === "url" ? t().reader.copied : t().reader.copyUrl}
                onClick={() => void copy("url", apiUrl)}
              >
                <Icon name={copied === "url" ? "check" : "copy"} size={18} />
              </button>
            </div>
          </div>
          <div className={css.copyField}>
            <span className={css.copyLabel}>{TOKEN_VAR}</span>
            <div className={css.copyBox}>
              <span className={css.copyVal}>{key}</span>
              <button
                type="button"
                className={copied === "token" ? `${css.copyIcon} ${css.copyDone}` : css.copyIcon}
                aria-label={copied === "token" ? t().reader.copied : t().reader.copyToken}
                title={copied === "token" ? t().reader.copied : t().reader.copyToken}
                onClick={() => void copy("token", key)}
              >
                <Icon name={copied === "token" ? "check" : "copy"} size={18} />
              </button>
            </div>
          </div>
          <div className={css.row}>
            <Button tone="sticky" onClick={() => void copy("all", both)}>
              {copied === "all" ? t().reader.copied : t().reader.copyAll}
            </Button>
          </div>
        </div>
      )}
      <div className={key ? `${css.row} ${css.keyFooter}` : css.row}>
        <Button tone="plain" onClick={() => void make()}>
          {connected ? t().reader.newKey : t().reader.connect}
        </Button>
        {connected && (
          <Button
            tone="danger"
            onClick={() => {
              editSettings({ readerKey: "" });
              setKey("");
            }}
          >
            {t().reader.disconnect}
          </Button>
        )}
      </div>
    </div>
  );
}
