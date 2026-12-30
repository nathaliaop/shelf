"use client";

import { useRef, useState, type ReactNode } from "react";
import { today } from "@/domain/dates";
import { LANGUAGES, t, type LanguageChoice } from "@/i18n";
import { countryName } from "@/i18n/format";
import { errorText } from "@/i18n/errors";
import { STANDALONE } from "@/services/capabilities";
import { saveFile } from "@/services/files";
import { isSteamId } from "@/services/imports/steam";
import { hasCloud, signOut, useAuth } from "@/services/sync/auth";
import { useSync } from "@/services/sync/engine";
import { exportBackup, parseBackup } from "@/store/persistence";
import { editSettings, eraseDiary, loadBackup, startBlank, startDemo, useShelf } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { HOME } from "@/store/routes";
import { go, openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Filters, TextField, type Option } from "@/ui/controls";
import { CheckBox } from "@/ui/marks";
import { Select } from "@/ui/Select";
import css from "./Settings.module.css";
import { ReaderGroup } from "./ReaderGroup";
import { SignInForm } from "./SignInForm";

const COUNTRIES = "AR AT AU BE BO BR CA CH CL CN CO CR CU CZ DE DK DO EC EG ES FI FR GB GR GT HK HN HU ID IE IL IN IR IS IT JP KE KR MA MX MY NG NI NL NO NZ PA PE PH PL PR PT PY RO RU SE SG SN SV TH TR TW UA US UY VE VN ZA".split(" ");
const countryOptions = (mine: string): Option<string>[] =>
  [...new Set([...COUNTRIES, mine])].map((value) => ({ value, label: countryName(value) })).sort((a, b) => a.label.localeCompare(b.label));

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={css.group}>
    <h2>{title}</h2>
    {children}
  </section>
);

function SyncLine() {
  const { state, error } = useSync();
  if (state === "error") return <p role="alert">{t().settings.syncFailed(error)}</p>;
  return <p>{state === "syncing" ? t().settings.saving : state === "saved" ? t().settings.savedCloud : t().settings.savedHere}</p>;
}

function CloudGroup() {
  const email = useAuth((s) => s.email);
  const weeklyBackup = useShelf((s) => s.library.settings.weeklyBackup);
  return (
    <Group title={t().settings.sync}>
      <SyncLine />
      {hasCloud && !email && <SignInForm />}
      {email && (
        <>
          <p>{t().settings.signedIn(email)}</p>
          <CheckBox checked={weeklyBackup} onChange={() => editSettings({ weeklyBackup: !weeklyBackup })}>
            {t().settings.weeklyBackup}
          </CheckBox>
          <Button tone="plain" onClick={() => void signOut().then(() => notify(t().settings.signedOut), (reason: unknown) => notify(errorText(reason)))}>
            {t().settings.signOut}
          </Button>
        </>
      )}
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
  const [clearing, setClearing] = useState(false);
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
      {demo ? (
        <>
          <p>{t().settings.isSample}</p>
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
        </>
      ) : (
        library.items.length === 0 && (
          <Button
            tone="plain"
            onClick={() => {
              startDemo();
              go(HOME);
            }}
          >
            {t().settings.seeSample}
          </Button>
        )
      )}
      {!demo && library.items.length > 0 && !clearing && (
        <Button tone="danger" onClick={() => setClearing(true)}>
          {t().settings.erase}
        </Button>
      )}
      {clearing && (
        <div className={css.confirm} role="alert">
          <p>{t().settings.eraseWarning(library.items.length)}</p>
          <div className={css.row}>
            <Button
              tone="danger"
              onClick={() => {
                eraseDiary();
                go(HOME);
                notify(t().settings.erased);
              }}
            >
              {t().settings.eraseYes}
            </Button>
            <Button tone="plain" onClick={() => setClearing(false)}>
              {t().settings.eraseNo}
            </Button>
          </div>
        </div>
      )}
    </Group>
  );
}

export function Settings() {
  const settings = useShelf((s) => s.library.settings);
  const [steamId, setSteamId] = useState(settings.steamId);
  const steamOk = steamId === "" || isSteamId(steamId);
  return (
    <div className={css.page}>
      <Group title={t().settings.paper}>
        <Filters
          label={t().settings.paper}
          value={settings.theme}
          onChange={(theme) => editSettings({ theme })}
          options={(["light", "dark", "auto"] as const).map((value) => ({ value, label: t().settings[value] }))}
        />
      </Group>
      <Group title={t().settings.language}>
        <Filters<LanguageChoice>
          label={t().settings.language}
          value={settings.language}
          onChange={(language) => editSettings({ language })}
          options={[...LANGUAGES, { value: "auto", label: t().settings.auto }]}
        />
      </Group>
      <Group title={t().settings.homeCountry}>
        <Select bare label={t().settings.homeCountry} value={settings.homeCountry} onChange={(homeCountry) => editSettings({ homeCountry })} options={countryOptions(settings.homeCountry)} />
        <p>{t().settings.homeHint}</p>
      </Group>
      <CloudGroup />
      <ReaderSettings />
      <Group title={t().settings.history}>
        <Button tone="plain" onClick={() => openDialog({ type: "history" })}>
          {t().imports.historyApps}
        </Button>
      </Group>
      <Group title={t().settings.elsewhere}>
        {!STANDALONE && (
          <>
            <TextField
              label="Steam ID"
              hint={steamOk ? t().settings.steamHint : t().settings.steamWrong}
              inputMode="numeric"
              value={steamId}
              onChange={(e) => {
                const value = e.target.value.trim();
                setSteamId(value);
                if (value === "" || isSteamId(value)) editSettings({ steamId: value });
              }}
            />
            <Button tone="plain" disabled={!settings.steamId} onClick={() => openDialog({ type: "steam" })}>
              {t().common.syncSteam}
            </Button>
          </>
        )}
        <Button tone="plain" onClick={() => openDialog({ type: "nx" })}>
          {t().settings.importNx}
        </Button>
        <p>{t().settings.nxHint}</p>
      </Group>
      <BackupGroup />
    </div>
  );
}
