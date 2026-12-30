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
  const make = async (): Promise<void> => {
    const fresh = newReaderKey();
    editSettings({ readerKey: await fingerprint(fresh) });
    setKey(fresh);
  };
  return (
    <section className={css.group}>
      <h3>{t().reader.title}</h3>
      <p>{connected ? t().reader.connected : t().reader.intro}</p>
      {key && (
        <>
          <p>{t().reader.paste}</p>
          <pre className={css.key}>{`SHELF_API_URL=${window.location.origin}/api\nSHELF_API_TOKEN=${key}`}</pre>
        </>
      )}
      <div className={css.row}>
        <Button tone="plain" onClick={() => void make()}>
          {connected ? t().reader.newKey : t().reader.connect}
        </Button>
        {connected && (
          <Button
            tone="plain"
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
