"use client";

import { ThemeToggle } from "@/features/shell/ThemeToggle";
import { ShelfMark, Wordmark } from "@/features/shell/Wordmark";
import { LANGUAGES, locale, t } from "@/i18n";
import { hasCloud } from "@/services/sync/auth";
import { editSettings, startBlank, startDemo } from "@/store/shelfStore";
import { openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Filters } from "@/ui/controls";
import { Paper } from "@/ui/marks";
import { Tape } from "@/ui/Polaroid";
import { SignInForm } from "@/features/settings/SignInForm";
import css from "./Welcome.module.css";

/** Without an account there is no search and there are no covers, so a site with accounts offers visitors only the sample. */
export function Welcome() {
  return (
    <main className={css.page}>
      <div className={css.choices}>
        <Filters label={t().welcome.language} value={locale()} onChange={(language) => editSettings({ language })} options={LANGUAGES} />
        <ThemeToggle />
      </div>
      <div className={css.cover}>
        <ShelfMark size={72} />
        <h1>
          <Wordmark />
        </h1>
        <p>{t().tagline}</p>
      </div>
      <Paper className={css.card}>
        <Tape />
        {hasCloud ? (
          <SignInForm main />
        ) : (
          <Button
            onClick={() => {
              startBlank();
              openDialog({ type: "add", category: "books" });
            }}
          >
            {t().welcome.start}
          </Button>
        )}
        <Button tone="plain" onClick={startDemo}>
          {t().welcome.sample}
        </Button>
      </Paper>
      <p className={css.small}>{hasCloud ? t().welcome.invited : t().welcome.privacy}</p>
    </main>
  );
}
