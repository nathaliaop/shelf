"use client";

import { useRef, useState, type ReactNode } from "react";
import { today } from "@/domain/dates";
import { LANGUAGES, t, type LanguageChoice } from "@/i18n";
import { countryOptions } from "@/i18n/format";
import { errorText } from "@/i18n/errors";
import { STANDALONE } from "@/services/capabilities";
import { saveFile } from "@/services/files";
import { useHasPending } from "@/features/imports/pending";
import { isSteamId } from "@/services/imports/steam";
import { hasCloud, signOut, useAuth } from "@/services/sync/auth";
import { useSync } from "@/services/sync/engine";
import { exportBackup, parseBackup } from "@/store/persistence";
import { editSettings, loadBackup, startBlank, startDemo, useShelf } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { HOME } from "@/store/routes";
import { go, openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Filters, TextField } from "@/ui/controls";
import { Select } from "@/ui/Select";
import css from "./Settings.module.css";
import { ReaderGroup } from "./ReaderGroup";
import { SignInForm } from "./SignInForm";

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={css.group}>
    <h2>{title}</h2>
    {children}
  </section>
);

function SyncLine() {
  const { state, error } = useSync();
  if (state === "error") return <p role="alert">{t().settings.syncFailed(error)}</p>;
  if (state === "saved") return <span className={css.statusOk}>{t().settings.savedCloud}</span>;
  return <p className={css.muted}>{state === "syncing" ? t().settings.saving : t().settings.savedHere}</p>;
}

function CloudGroup() {
  const email = useAuth((s) => s.email);
  return (
    <Group title={t().settings.sync}>
      <div className={css.item}>
        <SyncLine />
        {hasCloud && !email && <SignInForm />}
        {email && (
          <div className={css.itemHead}>
            <span className={css.muted}>{t().settings.signedIn(email)}</span>
            <Button tone="plain" onClick={() => void signOut().then(() => notify(t().settings.signedOut), (reason: unknown) => notify(errorText(reason)))}>
              {t().settings.signOut}
            </Button>
          </div>
        )}
      </div>
    </Group>
  );
}

/** Needs an account: that is where the e-reader leaves its books. */
const ReaderSettings = () => (useAuth((s) => s.email) ? <ReaderGroup /> : null);

function BackupGroup() {
  const library = useShelf((s) => s.library);
  const demo = useShelf((s) => s.demo);
  const email = useAuth((s) => s.email);
  const input = useRef<HTMLInputElement>(null);
  const load = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      loadBackup(backup);
      notify(t().settings.loaded(backup.items.length));
    } catch (error) {
      notify(errorText(error, t().common.fileUnreadable));
    }
  };
  return (
    <Group title={t().settings.pages}>
      <div className={css.item}>
        <div className={css.row}>
          <Button
            tone="plain"
            onClick={() => {
              saveFile(`shelf-${today()}.json`, exportBackup(library)).catch(() => notify(t().settings.backupFailed));
            }}
          >
            {t().settings.saveBackup}
          </Button>
          <Button tone="plain" onClick={() => input.current?.click()}>
            {t().settings.loadBackup}
          </Button>
          <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => void load(e.target.files?.[0]).finally(() => e.target.value && (e.target.value = ""))} />
        </div>
      </div>
      {demo ? (
        <div className={css.item}>
          <p className={css.muted}>{t().settings.isSample}</p>
          {(!hasCloud || email) && (
            <Button
              onClick={() => {
                startBlank();
                go(HOME);
              }}
            >
              {t().settings.startOwn}
            </Button>
          )}
        </div>
      ) : (
        library.items.length === 0 && (
          <div className={css.item}>
            <Button
              tone="plain"
              onClick={() => {
                startDemo();
                go(HOME);
              }}
            >
              {t().settings.seeSample}
            </Button>
          </div>
        )
      )}
    </Group>
  );
}

export function Settings() {
  const settings = useShelf((s) => s.library.settings);
  const [steamId, setSteamId] = useState(settings.steamId);
  const pending = useHasPending();
  const steamOk = steamId === "" || isSteamId(steamId);
  return (
    <div className={css.page}>
      <div className={css.col}>
        <CloudGroup />
        <BackupGroup />
      </div>

      <div className={css.col}>
        <Group title={t().settings.preferences}>
          <div className={css.item}>
            <span className={css.label}>{t().settings.paper}</span>
            <Filters
              label={t().settings.paper}
              value={settings.theme}
              onChange={(theme) => editSettings({ theme })}
              options={(["light", "dark", "auto"] as const).map((value) => ({ value, label: t().settings[value] }))}
            />
          </div>
          <div className={css.item}>
            <span className={css.label}>{t().settings.language}</span>
            <Filters<LanguageChoice>
              label={t().settings.language}
              value={settings.language}
              onChange={(language) => editSettings({ language })}
              options={[...LANGUAGES, { value: "auto", label: t().settings.auto }]}
            />
          </div>
          <div className={css.item}>
            <span className={css.label}>{t().settings.homeCountry}</span>
            <Select bare label={t().settings.homeCountry} value={settings.homeCountry} onChange={(homeCountry) => editSettings({ homeCountry })} options={countryOptions(settings.homeCountry)} />
          </div>
        </Group>
      </div>

      <div className={css.col}>
        <Group title={t().settings.history}>
          <div className={css.item}>
            <div className={css.row}>
              <Button tone="plain" onClick={() => openDialog({ type: "history" })}>
                {t().imports.historyApps}
              </Button>
              <Button tone={pending ? "sticky" : "plain"} dot={pending ? t().nav.settingsPending : undefined} onClick={() => openDialog({ type: "gaps" })}>
                {t().gaps.title}
              </Button>
            </div>
          </div>
        </Group>

        <Group title={t().settings.devices}>
          <ReaderSettings />
          {!STANDALONE && (
            <div className={css.item}>
              <div className={css.steamRow}>
                <TextField
                  label="Steam ID"
                  placeholder={t().settings.steamPlaceholder}
                  hint={steamOk ? undefined : t().settings.steamWrong}
                  inputMode="numeric"
                  value={steamId}
                  onChange={(e) => {
                    const value = e.target.value.trim();
                    setSteamId(value);
                    if (value === "" || isSteamId(value)) editSettings({ steamId: value });
                  }}
                />
                {settings.steamId && (
                  <Button tone="plain" onClick={() => openDialog({ type: "steam" })}>
                    {t().common.syncSteam}
                  </Button>
                )}
              </div>
            </div>
          )}
          <div className={css.item}>
            <span className={css.label}>{t().settings.switch1}</span>
            <Button tone="plain" onClick={() => openDialog({ type: "nx" })}>
              {t().settings.importNx}
            </Button>
          </div>
        </Group>
      </div>
    </div>
  );
}
