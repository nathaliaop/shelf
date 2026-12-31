import { z } from "zod";
import { readerReportSchema } from "@/domain/reader";
import { TABLES, type Table } from "./rows";

/** What the browser and the server say to each other about a diary. */
const rowSchema = z.looseObject({ id: z.string() });
export const tableSchema = z.enum(TABLES);
export const versionSchema = z.object({ version: z.string() });
export const pageSchema = z.object({ rows: z.array(rowSchema), more: z.boolean() });
export type DiaryPage = z.infer<typeof pageSchema>;
export const snapshotSchema = z.object({
  version: z.string(),
  rows: z.object(Object.fromEntries(TABLES.map((table) => [table, z.array(rowSchema)])) as Record<Table, z.ZodArray<typeof rowSchema>>),
  more: z.array(tableSchema),
});
export type DiarySnapshot = z.infer<typeof snapshotSchema>;
export const changesSchema = z.object({ changes: z.array(z.object({ table: tableSchema, upserts: z.array(rowSchema), deletes: z.array(z.string()) })) });
export const seenSchema = z.object({ seen: z.record(z.string(), z.string()) });
export const reportsSchema = z.object({ reports: z.array(readerReportSchema), more: z.boolean() });
