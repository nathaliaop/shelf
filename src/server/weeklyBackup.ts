import { today } from "@/domain/dates";
import { LOCALES } from "@/i18n";
import { backupMailOf, SHELF_ICON } from "./backupMail";
import { query } from "./db";
import { requireKey } from "./http";
import { sendEmail } from "./providers/resend";
import { wholeDiary } from "./wholeDiary";

/** Emails everyone their whole diary, if it changed since the last email, as the file "Load a backup" takes. One failure does not stop the rest. */
export async function sendWeeklyBackups(): Promise<{ sent: number; failed: number }> {
  // Versions and times are read before the diary, so a change made meanwhile goes in the next email too.
  const people = await query<{ id: string; email: string; version: string; now: string }>(
    `select u.id, u.email, v.version::text, now()::text as now from "user" u join diary_versions v on v.user_id = u.id
     where v.emailed_version is distinct from v.version or exists (select 1 from reader_books b where b.user_id = u.id and b.received_at > v.emailed_at)`,
  );
  // Only now: asking the database every week, even with no email set up, is what keeps a free one from counting as abandoned.
  if (people.length) requireKey("Resend", "RESEND_API_KEY");
  const date = today();
  let sent = 0;
  let failed = 0;
  for (const { id, email, version, now } of people) {
    try {
      const library = await wholeDiary(id, date);
      if (!library?.items.length) continue;
      const pt = library.settings.language === "pt";
      const words = LOCALES[pt ? "pt" : "en"].backupEmail;
      const mail = backupMailOf(library, date, pt);
      await sendEmail({
        to: email,
        subject: words.subject(date),
        text: mail.text,
        html: mail.html,
        file: { name: `shelf-${date}.json`, content: JSON.stringify(library, null, 2) },
        inlineIcon: { filename: "shelf.png", content: SHELF_ICON, contentId: "shelf-icon" },
        once: `shelf-backup-${id}-${date}`,
      });
      await query("update diary_versions set emailed_version = $2, emailed_at = $3 where user_id = $1", [id, version, now]);
      sent += 1;
    } catch (reason) {
      failed += 1;
      console.error("A weekly backup was not sent:", reason);
    }
  }
  return { sent, failed };
}
