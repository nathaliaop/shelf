import { z } from "zod";
import { defaultSettings } from "@/domain/factory";
import { mediaItemSchema, planItemSchema, settingsSchema } from "@/domain/schema";
import type { Library } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";
import type { Remote } from "@/services/sync/remote";

const docSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("item"), value: mediaItemSchema }),
  z.object({ type: z.literal("plan"), value: planItemSchema }),
  z.object({ type: z.literal("settings"), value: settingsSchema, tombstones: z.record(z.string(), z.string()) }),
]);
type Doc = z.infer<typeof docSchema>;

const AT_ONCE = 4;
const SETTINGS = "settings";

function toDocs(library: Library): Map<string, Doc> {
  return new Map<string, Doc>([
    ...library.items.map((value): [string, Doc] => [`item-${value.id}`, { type: "item", value }]),
    ...library.plan.map((value): [string, Doc] => [`plan-${value.id}`, { type: "plan", value }]),
    [SETTINGS, { type: "settings", value: library.settings, tombstones: library.tombstones }],
  ]);
}

/** One document per title in the reader's own private corner of the artifact's database. */
export function artifactRemote(pages: ArtifactCollection): Remote {
  return {
    async pull() {
      const { docs, metadata } = await pages.get();
      // Unconfirmed answers could look empty when they are not.
      if (metadata.fromCache) throw new ReadableError(t().errors.pagesNotLoaded);
      if (!docs.length) return null;
      const library: Library = { version: 1, items: [], plan: [], settings: defaultSettings(), tombstones: {} };
      for (const snapshot of docs) {
        const kept = snapshot.data() as { value?: { quarter?: string } } | undefined;
        // An old plan for "anytime" now means being off the plan.
        if (kept?.value?.quarter === "anytime") continue;
        const doc = docSchema.parse(kept);
        if (doc.type === "item") library.items.push(doc.value);
        else if (doc.type === "plan") library.plan.push(doc.value);
        else {
          library.settings = doc.value;
          library.tombstones = doc.tombstones;
        }
      }
      return library;
    },
    async push(before, after) {
      const old = before ? toDocs(before) : new Map<string, Doc>();
      const next = toDocs(after);
      const writes = [
        ...[...next].filter(([id, doc]) => JSON.stringify(old.get(id)) !== JSON.stringify(doc)).map(([id, doc]) => () => pages.doc(id).set({ ...doc })),
        ...[...old.keys()].filter((id) => !next.has(id)).map((id) => () => pages.doc(id).delete()),
      ];
      for (let i = 0; i < writes.length; i += AT_ONCE) await Promise.all(writes.slice(i, i + AT_ONCE).map((write) => write()));
    },
  };
}
