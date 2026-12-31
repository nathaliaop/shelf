import { z } from "zod";
import { useUi } from "@/store/uiStore";

const answer = z.object({ build: z.string().min(1) });
const EVERY = 5 * 60 * 1000;
/** So a page that comes back the same is not opened again and again. */
const OPENED_FOR = "shelf:build";

/**
 * A page left open for days does not know what newer ones write, and would save the diary without it.
 * Coming back to one, it opens again as it is now, unless something is open on it.
 */
export function keepUpToDate(): () => void {
  const mine = process.env.NEXT_PUBLIC_BUILD;
  let asked = Date.now();
  const check = async (): Promise<void> => {
    if (!mine || document.visibilityState !== "visible" || Date.now() - asked < EVERY) return;
    asked = Date.now();
    const response = await fetch("/api/build", { cache: "no-store" }).catch(() => null);
    const build = response?.ok ? answer.safeParse(await response.json().catch(() => null)).data?.build : undefined;
    if (!build || build === mine || useUi.getState().dialog || sessionStorage.getItem(OPENED_FOR) === build) return;
    sessionStorage.setItem(OPENED_FOR, build);
    location.reload();
  };
  const look = (): void => void check();
  document.addEventListener("visibilitychange", look);
  return () => document.removeEventListener("visibilitychange", look);
}
