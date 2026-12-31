import { z } from "zod";
import { getJson, requireKey } from "@/server/http";

export interface Email {
  to: string;
  subject: string;
  text: string;
  html?: string;
  file: { name: string; content: string };
  inlineIcon?: { filename: string; content: string; contentId: string };
  /** The same key twice sends one email, in case the schedule fires twice. */
  once: string;
}

/** Until a domain is verified, Resend's own address works but only writes to the owner of the Resend account. */
const sender = (): string => process.env.BACKUP_EMAIL_FROM || "shelf <onboarding@resend.dev>";

export async function sendEmail({ to, subject, text, html, file, inlineIcon, once }: Email): Promise<void> {
  const attachments: Record<string, string>[] = [
    { filename: file.name, content: Buffer.from(file.content).toString("base64") },
  ];
  if (inlineIcon) {
    attachments.push({
      filename: inlineIcon.filename,
      content: inlineIcon.content,
      content_type: "image/png",
      content_id: inlineIcon.contentId,
    });
  }
  await getJson("Resend", "https://api.resend.com/emails", z.object({ id: z.string() }), {
    method: "POST",
    headers: { Authorization: `Bearer ${requireKey("Resend", "RESEND_API_KEY")}`, "Content-Type": "application/json", "Idempotency-Key": once },
    body: JSON.stringify({ from: sender(), to: [to], subject, text, ...(html ? { html } : {}), attachments }),
  });
}
