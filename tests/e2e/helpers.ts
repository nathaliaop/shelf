import { expect, test as base, type Page } from "@playwright/test";
import { LOCALES, type Locale } from "@/i18n";
import type { Section, Tab } from "@/store/routes";

/** Any error on the page fails the test it happened in. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    // The covers of the sample are on other sites. The drawings under them are always there.
    await page.route(/image\.tmdb\.org|covers\.openlibrary\.org|s4\.anilist\.co|steamstatic\.com|media\.rawg\.io|wikipedia\.org|api\.tvmaze\.com/, (r) => r.abort());
    page.on("pageerror", (e) => errors.push(e.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});
export { expect };

export const row = (page: Page, title: string) => page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
export const nav = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();
/** A tab on a phone, an arrow on a wide page. */
export async function tab(page: Page, name: string): Promise<void> {
  const link = page.getByRole("group", { name: /pages$|^Páginas/ }).or(page.locator("main h2")).getByRole("button", { name, exact: true });
  const back = page.getByRole("button", { name: /^(Back to|Voltar para) / });
  await expect(link.or(back).first()).toBeVisible();
  if (!(await link.count())) await back.click();
  await link.first().click();
}

/** Waits until the diary is really on disk. */
export const saved = (page: Page, text: string) => expect.poll(() => onDisk(page)).toContain(text);
export const onDisk = (page: Page): Promise<string> =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const opening = indexedDB.open("shelf", 1);
        opening.onerror = () => reject(opening.error);
        // Not made yet: leave that to the app.
        opening.onupgradeneeded = () => opening.transaction!.abort();
        opening.onsuccess = () => {
          const reading = opening.result.transaction("kept").objectStore("kept").get("shelf:v1");
          reading.onsuccess = () => {
            opening.result.close();
            resolve((reading.result as string | undefined) ?? "");
          };
        };
      }),
  );

export async function openSample(page: Page, look: { locale?: Locale; theme?: "light" | "dark" } = {}): Promise<void> {
  const locale = look.locale ?? "en";
  if (look.theme) await page.emulateMedia({ colorScheme: look.theme, reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: LOCALES[locale].languageName, exact: true }).click();
  await page.getByRole("button", { name: LOCALES[locale].welcome.sample }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
}

export async function goTo(page: Page, section: Section, name?: Tab): Promise<void> {
  const address = name ? `${section}-${name}` : section;
  await page.evaluate((hash) => void (location.hash = hash), address);
  await expect(page.locator(`main[data-page="${address}"]`)).toBeVisible();
  await page.waitForTimeout(60);
}

/** Picks from one of the app's own dropdowns. */
export async function choose(page: Page, label: string, option: string | RegExp): Promise<void> {
  await page.getByRole("combobox", { name: label, exact: true }).last().click();
  await page.getByRole("option", { name: option }).click();
}
