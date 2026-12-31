"use client";

import { useState } from "react";
import { t } from "@/i18n";
import { fingerprint, newReaderKey } from "@/services/readerKey";
import { editSettings, useShelf } from "@/store/shelfStore";
import { Button } from "@/ui/Button";
import css from "./Settings.module.css";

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
    await navigator.clipboard.writeText(text);
    setCopied(which);
    window.setTimeout(() => setCopied((cur) => (cur === which ? "" : cur)), 1800);
  };
  const apiUrl = key ? `${window.location.origin}/api` : "";
  const both = key ? `SHELF_API_URL=${apiUrl}\nSHELF_API_TOKEN=${key}` : "";
  return (
    <section className={css.group}>
      <h3>{t().reader.title}</h3>
      <p>{connected ? t().reader.connected : t().reader.intro}</p>
      {key && (
        <div className={css.keyBlock}>
          <p>{t().reader.paste}</p>
          <pre className={css.key}>{both}</pre>
          <div className={css.row}>
            <Button tone="sticky" onClick={() => void copy("all", both)}>
              {copied === "all" ? t().reader.copied : t().reader.copyAll}
            </Button>
            <Button tone="plain" onClick={() => void copy("token", key)}>
              {copied === "token" ? t().reader.copied : t().reader.copyToken}
            </Button>
            <Button tone="plain" onClick={() => void copy("url", apiUrl)}>
              {copied === "url" ? t().reader.copied : t().reader.copyUrl}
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
    </section>
  );
}
