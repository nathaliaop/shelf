import { create } from "zustand";
import { z } from "zod";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";
import { notify } from "@/store/toastStore";
import { cloudRemote } from "./cloudRemote";
import { startSync } from "./engine";

/** Set when the page was built with everything accounts need. See next.config.ts. */
export const hasCloud = process.env.NEXT_PUBLIC_ACCOUNTS === "on";
/** Who was signed in last, so the app opens the same without internet. */
const REMEMBERED = "shelf:account";

export const useAuth = create<{ email: string | null }>()(() => ({ email: null }));

const sessionSchema = z.object({ user: z.object({ email: z.string() }) }).nullable();
const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

let stopSync: (() => void) | undefined;
function setAccount(email: string | null): void {
  if (email === useAuth.getState().email) return;
  stopSync?.();
  stopSync = undefined;
  useAuth.setState({ email });
  if (email) {
    try {
      localStorage.setItem(REMEMBERED, email);
    } catch {
      // Restricted browser storage.
    }
    stopSync = startSync(cloudRemote(), { demo: "discard" });
  } else {
    try {
      localStorage.removeItem(REMEMBERED);
    } catch {
      // Restricted browser storage.
    }
  }
}

/** Null when nobody is signed in; undefined when there was no way to know. */
async function whoAmI(): Promise<string | null | undefined> {
  try {
    const response = await fetch("/api/auth/get-session", { cache: "no-store" });
    return response.ok ? (sessionSchema.parse(await response.json())?.user.email ?? null) : undefined;
  } catch {
    return undefined;
  }
}

/** Google came back with someone who is not on the list. */
function tellRefusal(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("error")) return;
  url.search = "";
  history.replaceState(null, "", url);
  notify(t().errors.notInvited);
}

/** Follows the account: signed in, the diary syncs. Signing out stops it, and the diary stays on the device. */
export function connectCloud(): () => void {
  if (!hasCloud) return () => undefined;
  let cancelled = false;
  let sure = false;
  const check = async (): Promise<void> => {
    if (sure) return;
    const email = await whoAmI();
    if (cancelled) return;
    sure = email !== undefined;
    let remembered: string | null = null;
    if (email === undefined) {
      try {
        remembered = localStorage.getItem(REMEMBERED);
      } catch {
        remembered = null;
      }
    }
    setAccount(email === undefined ? remembered : email);
  };
  tellRefusal();
  void check();
  const again = (): void => void check();
  window.addEventListener("online", again);
  return () => {
    cancelled = true;
    window.removeEventListener("online", again);
    stopSync?.();
    stopSync = undefined;
    useAuth.setState({ email: null });
  };
}

/** Leaves for Google and comes back signed in. */
export async function signInWithGoogle(): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/auth/sign-in/social", json({ provider: "google", callbackURL: "/", errorCallbackURL: "/" }));
  } catch {
    throw new ReadableError(t().errors.offline);
  }
  const answer = z.object({ url: z.url() }).safeParse(await response.json().catch(() => null));
  if (!response.ok || !answer.success) throw new ReadableError(t().errors.noCloud);
  window.location.assign(answer.data.url);
}

export async function signOut(): Promise<void> {
  const response = await fetch("/api/auth/sign-out", json({})).catch(() => null);
  if (!response?.ok) throw new ReadableError(t().errors.offline);
  setAccount(null);
}
