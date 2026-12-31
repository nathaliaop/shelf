import { z } from "zod";
import { DECK_NOTES, DECK_PLAYERS, type DeckReport } from "@/domain/schema";
import { normalizeTitle } from "@/domain/text";
import { getJson } from "../http";

type Found = Omit<DeckReport, "at">;

const storeSchema = z.object({ items: z.array(z.object({ id: z.number().int(), name: z.string(), type: z.string() })) });
/** A game nobody tested answers with an empty list in place of a report. */
const valveSchema = z.object({ results: z.union([z.object({ resolved_category: z.number().int(), resolved_items: z.array(z.object({ loc_token: z.string() })).catch([]) }), z.array(z.unknown())]) });
const playersSchema = z.object({ tier: z.string() });
const storePageSchema = z.record(z.string(), z.object({ data: z.object({ platforms: z.object({ mac: z.boolean() }) }) }));
const NOTES: Record<string, DeckReport["notes"][number]> = {
  InterfaceTextIsNotLegible: "smallText",
  DefaultControllerConfigNotFullyFunctional: "controls",
  GamepadNotEnabledByDefault: "gamepadOff",
  TextInputDoesNotAutomaticallyInvokesKeyboard: "keyboard",
  LauncherInteractionIssues: "launcher",
  NativeResolutionNotDefault: "resolution",
  DefaultConfigurationIsNotPerformant: "slow",
  ControllerGlyphsDoNotMatchDeckDevice: "glyphs",
  GameOrLauncherDoesntExitCleanly: "exit",
  DeviceCompatibilityWarningsShown: "warning",
  SingleplayerGameplayRequiresActiveInternetConnection: "online",
  FirstTimeSetupRequiresActiveInternetConnection: "firstOnline",
  UnsupportedAntiCheatConfiguration: "antiCheat",
  UnsupportedAntiCheat_Other: "antiCheat",
  UnsupportedGraphicsPerformance: "tooHeavy",
  SteamOSDoesNotSupport: "system",
};
const VALVE: Record<number, DeckReport["valve"]> = { 1: "unsupported", 2: "playable", 3: "verified" };

export async function steamId(title: string): Promise<string | null> {
  const url = new URL("https://store.steampowered.com/api/storesearch/");
  url.search = new URLSearchParams({ term: title, cc: "US", l: "en" }).toString();
  const { items } = await getJson("Steam", url, storeSchema);
  const named = (cut: (name: string) => string) => items.find((i) => i.type === "app" && normalizeTitle(cut(i.name.replace(/[™®©]/g, ""))) === normalizeTitle(title));
  // Some are sold only as an edition: "Disco Elysium - The Final Cut".
  const same = named((name) => name) ?? named((name) => (/\b(soundtrack|artbook|demo)\b/i.test(name) ? "" : (name.split(" - ")[0] ?? "")));
  return same ? String(same.id) : null;
}

async function byValve(id: string): Promise<Pick<DeckReport, "valve" | "notes">> {
  const { results } = await getJson("Steam", `https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=${id}`, valveSchema);
  if (Array.isArray(results)) return { valve: null, notes: [] };
  const found = new Set(results.resolved_items.map((i) => NOTES[i.loc_token.replace("#SteamDeckVerified_TestResult_", "")]));
  return { valve: VALVE[results.resolved_category] ?? null, notes: DECK_NOTES.filter((n) => found.has(n)) };
}

async function byPlayers(id: string): Promise<DeckReport["players"]> {
  const { tier } = await getJson("ProtonDB", `https://www.protondb.com/api/v1/reports/summaries/${id}.json`, playersSchema);
  return DECK_PLAYERS.find((t) => t === tier) ?? null;
}

async function onMac(id: string): Promise<boolean | null> {
  const page = await getJson("Steam", `https://store.steampowered.com/api/appdetails?appids=${id}&filters=platforms`, storePageSchema);
  return page[id]?.data.platforms.mac ?? null;
}

/** How a game runs on a Steam Deck, and whether it does on a Mac: Valve's own test, what players report and the store page. Any can be missing. */
export async function deckReport(steam: string | undefined, title: string): Promise<Found> {
  const id = steam ?? (await steamId(title));
  if (!id) return { valve: null, players: null, notes: [], mac: null, app: null };
  const [valve, players, mac] = await Promise.allSettled([byValve(id), byPlayers(id), onMac(id)]);
  // ProtonDB has no page for a game without reports, so only Valve not answering is a failure.
  if (valve.status === "rejected") throw valve.reason;
  return { ...valve.value, players: players.status === "fulfilled" ? players.value : null, mac: mac.status === "fulfilled" ? mac.value : null, app: id };
}
