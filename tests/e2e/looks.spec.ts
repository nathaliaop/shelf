import { PLATFORMS } from "@/domain/schema";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { LOCALES, type Locale } from "@/i18n";
import { SECTION_NAMES, tabsOf } from "@/store/routes";
import { choose, expect, goTo, openSample, test } from "./helpers";

/** Phrases that belong to one language only, so finding one on the other's page means something was missed. */
function phrases(value: unknown, other: unknown): string[] {
  if (typeof value === "string") return value !== other && value.length > 4 ? [value] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => phrases(v, (other as Record<string, unknown>)[k]));
}
/** Each language is offered by its own name. */
const notAName = (phrase: string): boolean => !Object.values(LOCALES).some((l) => l.languageName === phrase) && !(PLATFORMS as readonly string[]).includes(phrase);
const FOREIGN: Record<Locale, string[]> = { en: phrases(LOCALES.pt, LOCALES.en).filter(notAName), pt: phrases(LOCALES.en, LOCALES.pt).filter(notAName) };

/** What a person would notice: the wrong language, sideways scrolling, clipped buttons, faint text, unnamed controls. */
async function inspect(page: Page, locale: Locale, where: string): Promise<void> {
  const seen = await page.evaluate(() => {
    const root = document.querySelector("dialog[open]") ?? document.body;
    const own = [...root.querySelectorAll<HTMLElement>("button, h1, h2, h3, label, p, small, option, input, textarea, [aria-label]")];
    return {
      sideways: document.documentElement.scrollWidth - innerWidth,
      clipped: own.filter((e) => e.matches("button:not([class*=polaroid])") && e.scrollWidth > e.clientWidth + 2 && e.offsetWidth > 0).map((e) => e.textContent),
      covered: [...root.querySelectorAll<HTMLElement>("[class*=caption] ~ [class*=star]")].filter((star) => {
        const words = star.parentElement!.querySelector("[class*=caption]")!.getBoundingClientRect();
        return star.getBoundingClientRect().bottom > words.top;
      }).length,
      words: own.flatMap((e) => [e.textContent, e.getAttribute("aria-label"), e.getAttribute("placeholder")]).filter((x): x is string => Boolean(x)).map((x) => x.trim()),
    };
  });
  expect.soft(seen.sideways, `${where}: scrolls sideways`).toBeLessThanOrEqual(0);
  expect.soft(seen.clipped, `${where}: clipped buttons`).toEqual([]);
  expect.soft(seen.covered, `${where}: a star over a caption`).toBe(0);
  expect.soft(seen.words.filter((w) => FOREIGN[locale].includes(w)), `${where}: wrong language`).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`), `${where}: accessibility`).toEqual([]);
}

for (const locale of ["en", "pt"] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`every page, ${locale}, ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openSample(page, { locale, theme });
      await expect(page.locator("html")).toHaveAttribute("data-paper", theme);
      await expect(page.locator("html")).toHaveAttribute("lang", locale === "pt" ? "pt-BR" : "en");
      for (const section of SECTION_NAMES) {
        await goTo(page, section);
        await inspect(page, locale, section);
        for (const tab of tabsOf(section)) {
          await goTo(page, section, tab);
          await inspect(page, locale, `${section}-${tab}`);
        }
      }
    });

    test(`every sheet, ${locale}, ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      const words = LOCALES[locale];
      await openSample(page, { locale, theme });
      const close = () => page.getByRole("dialog").getByRole("button", { name: words.common.close }).click();
      const sheet = async (where: string, open: () => Promise<void>, panes: string[] = []): Promise<void> => {
        await open();
        await expect(page.getByRole("dialog")).toBeVisible();
        await inspect(page, locale, where);
        for (const pane of panes) {
          await page.getByRole("dialog").getByRole("group", { name: words.detail.about }).getByRole("button", { name: new RegExp(`^${pane}`) }).click();
          await inspect(page, locale, `${where} ${pane}`);
        }
        await close();
      };
      for (const side of ["settings", "about"] as const) {
        await page.getByRole("button", { name: words.nav[side], exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: words[side].title })).toBeVisible();
        await inspect(page, locale, side);
      }
      await sheet("add", () => page.getByRole("button", { name: words.common.addTitle }).click());
      await goTo(page, "year", "plan");
      await sheet("roll over", () => page.getByRole("button", { name: words.plan.rollOver }).click());
      await goTo(page, "play", "playing");
      await sheet("switch", async () => {
        await page.getByRole("button", { name: words.nav.settings, exact: true }).click();
        await page.getByRole("button", { name: words.settings.importNx }).click();
      });
      await page.route("**/api/steam?**", (r) => r.fulfill({ json: { games: [{ appId: "1", name: "A Game With Quite a Long Name", playtimeMins: 900, deckMins: 300, lastPlayed: 1_600_000_000 }] } }));
      await page.route("**/api/steam/achievements?**", (r) => r.fulfill({ json: { achievements: [] } }));
      await sheet("steam", async () => {
        await page.getByLabel("Steam ID").fill("76561190000000000");
        await page.getByRole("button", { name: words.common.syncSteam }).click();
        await expect(page.getByRole("dialog").getByRole("combobox")).toBeVisible();
      });
      await goTo(page, "play", "playing");
      const first = () => page.getByRole("article").first().getByRole("heading").getByRole("button").click();
      const { runs, achievements } = words.detail;
      await sheet("game", first, [achievements]);
      await goTo(page, "read", "reading");
      await sheet("book", first, [words.quotes.tab]);
      await goTo(page, "watch", "next");
      await sheet("show", first, [runs.watch]);
      await choose(page, words.tabs.next, words.categories.courses);
      await sheet("course", first);
      await goTo(page, "watch", "movies");
      // Only one page, so there are no tabs.
      await sheet("movie", first);
      await sheet("what is missing", async () => {
        await page.getByRole("button", { name: words.nav.settings, exact: true }).click();
        await page.getByRole("button", { name: words.gaps.title }).click();
      });
    });
  }
}

test("the open section in the bar has the colour of its titles' tapes", async ({ page }) => {
  await openSample(page);
  const tapeIn = (where: string) => page.locator(where).first().evaluate((e) => (e as HTMLElement).style.getPropertyValue("--tape"));
  for (const [section, tab] of [["read", "done"], ["watch", "tv"], ["play", "finished"]] as const) {
    await goTo(page, section, tab);
    expect(await tapeIn("nav [aria-current]"), section).toBe(await tapeIn('main article [style*="--tape"]'));
  }
});
