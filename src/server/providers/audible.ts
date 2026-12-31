import { z } from "zod";
import { normalizeTitle } from "@/domain/text";
import { getJson } from "../http";

const schema = z.object({
  products: z.array(
    z.object({
      title: z.string().nullish(),
      runtime_length_min: z.number().int().positive().nullish(),
      format_type: z.string().nullish(),
      authors: z.array(z.object({ name: z.string() })).nullish(),
    }),
  ),
});
/** Brazilian narrations are only in the Brazilian shop. */
const SHOPS = ["api.audible.com", "api.audible.com.br"];
const main = (title: string): string => normalizeTitle(title.split(":")[0] ?? "");
const surname = (name: string): string => normalizeTitle(name.trim().split(/\s+/).at(-1) ?? "");

/** How long the audiobook is, from Audible's public catalogue. Only a whole reading of the same book counts. */
export async function audiobookMins(title: string, author: string): Promise<number | null> {
  const results = await Promise.all(
    SHOPS.map(async (shop) => {
      const url = new URL(`https://${shop}/1.0/catalog/products`);
      url.search = new URLSearchParams({ title: title.split(":")[0] ?? title, author, num_results: "10", response_groups: "product_desc,product_attrs,contributors" }).toString();
      const { products } = await getJson("Audible", url, schema).catch(() => ({ products: [] }));
      return (
        products.find(
          (p) => p.runtime_length_min && p.format_type === "unabridged" && main(p.title ?? "") === main(title) && (!author || p.authors?.some((a) => surname(a.name) === surname(author))),
        )?.runtime_length_min ?? null
      );
    }),
  );
  return results.find((m): m is number => m !== null) ?? null;
}
