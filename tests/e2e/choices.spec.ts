import { LOCALES } from "@/i18n";
import { expect, nav, openSample, row, saved, test } from "./helpers";

const { en, pt } = LOCALES;
const html = "html";

test.describe("on a device in Portuguese", () => {
  test.use({ locale: "pt-BR", colorScheme: "dark" });
  test("opens in Portuguese and in the dark, without being asked", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: pt.welcome.start })).toBeVisible();
    await expect(page.locator(html)).toHaveAttribute("lang", "pt-BR");
    await expect(page.locator(html)).toHaveAttribute("data-paper", "dark");
  });
});

test("the language changes everything on screen, the settings page and the sample's notes included, and is remembered", async ({ page }) => {
  await openSample(page);
  await nav(page, "Play");
  await expect(page.getByText("Speak to Shakra", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: en.nav.settings, exact: true }).click();
  await page.getByRole("button", { name: "Português" }).click();
  await expect(page.getByRole("heading", { name: pt.settings.title, exact: true })).toBeVisible();
  await nav(page, pt.sections.play);
  await expect(page.getByText("Fale com Shakra", { exact: false })).toBeVisible();
  await saved(page, '"language":"pt"');
  await page.reload();
  await expect(page.getByRole("navigation").getByRole("button", { name: pt.sections.play })).toBeVisible();
});

test("light and dark: one tap on top, remembered, and no flash on the way in", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openSample(page);
  await page.getByRole("button", { name: en.nav.toNight }).click();
  await expect(page.locator(html)).toHaveAttribute("data-paper", "dark");
  await saved(page, '"theme":"dark"');
  await page.addInitScript(() => {
    // The paper at the moment the page first has a body to paint.
    new MutationObserver((_, o) => {
      if (document.querySelector("body > script ~ *")) {
        (window as unknown as { first: string | undefined }).first = document.documentElement.dataset["paper"];
        o.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { first: string }).first)).toBe("dark");
  await page.getByRole("button", { name: en.nav.toDay }).click();
  await expect(page.locator(html)).toHaveAttribute("data-paper", "light");
});

test("the same as the device: follows it while the page is open", async ({ page }) => {
  await openSample(page, { theme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator(html)).toHaveAttribute("data-paper", "dark");
  await page.getByRole("button", { name: en.nav.settings, exact: true }).click();
  const paper = page.getByRole("group", { name: en.settings.paper });
  await paper.getByRole("button", { name: en.settings.light }).click();
  await expect(page.locator(html)).toHaveAttribute("data-paper", "light");
  await paper.getByRole("button", { name: en.settings.auto }).click();
  await expect(page.locator(html)).toHaveAttribute("data-paper", "dark");
});

test("a diary written in Portuguese, from the first book to the backup", async ({ page }) => {
  await page.route("**/api/search?**", (r) => {
    expect(new URL(r.request().url()).searchParams.get("lang")).toBe("pt");
    return r.fulfill({ status: 429, json: { error: "slow_down", service: "Open Library" } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Português" }).click();
  await page.getByRole("button", { name: pt.welcome.start }).click();
  await page.getByLabel(pt.add.search).fill("Torto Arado");
  await expect(page.getByText("Open Library pediu para irmos mais devagar", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: pt.add.types.books, exact: true }).click();
  await page.getByLabel(pt.units.pages.total).fill("264");
  await page.getByRole("button", { name: pt.add.now.read }).click();
  await nav(page, pt.sections.read);
  await row(page, "Torto Arado").getByRole("button", { name: pt.read.update }).click();
  await row(page, "Torto Arado").getByLabel(pt.read.nowOn).fill("15");
  await page.keyboard.press("Enter");
  await expect(row(page, "Torto Arado")).toContainText("15/264 pág.");
  await page.getByRole("button", { name: pt.nav.settings, exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: pt.settings.saveBackup }).click();
  const file = await (await download).path();
  await page.getByRole("button", { name: pt.settings.erase }).click();
  await page.getByRole("button", { name: pt.settings.eraseYes }).click();
  await expect(row(page, "Torto Arado")).toHaveCount(0);
  await page.getByRole("button", { name: pt.nav.settings, exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles(file);
  await nav(page, pt.sections.read);
  await expect(page.getByRole("heading", { name: "Torto Arado" })).toHaveCount(1);
});
