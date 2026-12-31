import { readFileSync } from "node:fs";
import { choose, expect, goTo, nav, openSample, row, saved, test } from "./helpers";

test("a name written in Edit shows by the title, in the filter and in the plan", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "backlog");
  const sheet = page.getByRole("dialog");
  await row(page, "Astro Bot").getByRole("button", { name: "Astro Bot", exact: true }).click();
  // Nothing about company until there is some.
  await expect(sheet.getByText(/with/i)).toHaveCount(0);
  await sheet.getByRole("button", { name: "Edit" }).click();
  await sheet.getByLabel("With").fill("Bia");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByText("With Bia")).toBeVisible();
  await page.keyboard.press("Escape");
  await choose(page, "Platform", /^With Bia/);
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(row(page, "Astro Bot").getByRole("img", { name: "with Bia" })).toBeVisible();
  await nav(page, "Year");
  await goTo(page, "year", "plan");
  await expect(page.getByRole("heading", { name: "With Bia" })).toBeVisible();
  await expect(page.locator("section").filter({ has: page.getByRole("heading", { name: "With Bia" }) }).getByRole("button")).toHaveCount(1);
});

test("a game has everything on one page", async ({ page }) => {
  await page.route("**/api/about?*", (r) => r.fulfill({ json: { about: "Escape from the Underworld." } }));
  await openSample(page);
  await goTo(page, "play", "playing");
  await row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Escape from the Underworld.")).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Playthroughs" })).toBeVisible();
  // Nobody knew of its DLCs when it opened, so their tab holds its place.
  await expect(sheet.getByRole("group", { name: "About this title" }).getByRole("button")).toHaveText(["Overview", "Achievements", "DLCs"]);
  await sheet.getByLabel("Do not miss").fill("The library");
  await sheet.getByLabel("Do not miss").blur();
  await sheet.getByRole("button", { name: "See all" }).click();
  await expect(sheet.getByLabel("Add one")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row(page, "Metaphor: ReFantazio")).toContainText("The library");
});

test("a game with DLCs has a tab for the ones you have, and the others stay folded", async ({ page }) => {
  const dlcs = ["Magic", "Wild West", "Steampunk"].map((title, i) => ({ id: String(i + 1), title, coverUrl: null }));
  await page.route("**/api/about/dlc?*", (r) => r.fulfill({ json: { dlcs: r.request().url().includes("Metaphor") ? dlcs : [] } }));
  await openSample(page);
  await goTo(page, "play", "playing");
  await row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "DLCs", exact: true }).click();
  await sheet.getByRole("button", { name: "Magic", exact: true }).click();
  // Ticked already, because the game was played for many hours.
  await expect(sheet.getByText("1 of 1 played")).toBeVisible();
  // Still open, to pick the next one.
  await expect(sheet.getByRole("button", { name: "Steampunk", exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Magic", exact: true }).click();
  await expect(sheet.getByText("Tap the ones you played.")).toBeVisible();
  await sheet.getByText("2 others in the store").click();
  await expect(sheet.getByRole("button", { name: "Steampunk", exact: true })).toBeHidden();
  await sheet.getByText("2 others in the store").click();
  await expect(sheet.getByRole("button", { name: "Steampunk", exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "I do not have Magic" }).click();
  await expect(sheet.getByText("Tap the ones you have.")).toBeVisible();
});

test("the DLC tab is there from the start and stays, with or without any", async ({ page }) => {
  let answer = (): void => {};
  const held = new Promise<void>((go) => (answer = go));
  await page.route("**/api/about/dlc?*", async (r) => (await held, r.fulfill({ json: { dlcs: [] } })));
  await openSample(page);
  await goTo(page, "play", "playing");
  const open = () => row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
  await open();
  const tab = page.getByRole("dialog").getByRole("button", { name: "DLCs", exact: true });
  await tab.click();
  await expect(page.getByText("Looking for its DLCs.")).toBeVisible();
  answer();
  await expect(page.getByText("No DLCs found.")).toBeVisible();
  await expect(tab).toBeVisible();
  // Known now, so the next time there is no tab to open for nothing.
  await page.keyboard.press("Escape");
  await open();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Metaphor: ReFantazio" })).toBeVisible();
  await expect(tab).toHaveCount(0);
});

test("Steam's list of what you have marks the DLCs as each game is opened, and one taken off stays off", async ({ page }) => {
  await page.route("**/api/about/dlc?*", (r) => r.fulfill({ json: { dlcs: [{ id: "71", title: "Magic", coverUrl: null }, { id: "72", title: "Wild West", coverUrl: null }] } }));
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Bingers, Skoob, Obsidian" }).click();
  await page.locator("input[type=file]").last().setInputFiles({ name: "userdata.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ rgWishlist: [72], rgOwnedApps: [70, 71] })) });
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("The DLCs you have are marked");
  await page.keyboard.press("Escape");
  await goTo(page, "play", "playing");
  const open = () => row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
  await open();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "DLCs", exact: true }).click();
  await expect(sheet.getByText("1 of 1 played")).toBeVisible();
  await sheet.getByRole("button", { name: "I do not have Magic" }).click();
  await page.keyboard.press("Escape");
  await open();
  await sheet.getByRole("button", { name: "DLCs", exact: true }).click();
  await expect(sheet.getByText("Tap the ones you have.")).toBeVisible();
});

test("the userscript hands over Steam's list by itself", async ({ page }) => {
  await page.route("**/api/about/dlc?*", (r) => r.fulfill({ json: { dlcs: [{ id: "71", title: "Magic", coverUrl: null }] } }));
  await openSample(page);
  const source = readFileSync("public/steam-dlcs.user.js", "utf8");
  await page.evaluate((code) => {
    const values: Record<string, unknown> = {};
    const steam = ({ onload }: { onload: (r: object) => void }) => onload({ status: 200, responseText: '{"rgOwnedApps":[70,71],"rgWishlist":[]}' });
    new Function("GM_getValue", "GM_setValue", "GM_xmlhttpRequest", code)((k: string, other: unknown) => values[k] ?? other, (k: string, v: unknown) => void (values[k] = v), steam);
  }, source);
  await goTo(page, "play", "playing");
  await row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "DLCs", exact: true }).click();
  await expect(sheet.getByText("1 of 1 played")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Magic", exact: true })).toBeVisible();
});

test("the DLCs of every game are looked for at once, and checked in one list that ends", async ({ page }) => {
  await page.route("**/api/about/dlc?*", (r) =>
    r.fulfill({ json: { dlcs: r.request().url().includes("Metaphor") ? [{ id: "71", title: "Magic", coverUrl: null }, { id: "72", title: "Wild West", coverUrl: null }] : [] } }),
  );
  await openSample(page);
  await page.evaluate(() => localStorage.setItem("shelf:steam-page", '{"rgOwnedApps":[70,71,72]}'));
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "What is missing" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByText("DLCs to check · 1").click();
  const game = sheet.getByRole("region", { name: "Metaphor: ReFantazio" });
  await expect(game.getByRole("button", { name: "Magic" })).toHaveAttribute("aria-pressed", "true");
  await game.getByRole("button", { name: "Wild West" }).click();
  await expect(game.getByRole("button", { name: "Wild West" })).toHaveAttribute("aria-pressed", "false");
  await sheet.getByRole("button", { name: "Done", exact: true }).click();
  await expect(sheet.getByText(/DLCs to check/)).toHaveCount(0);
  // Still at hand, to put a tick right.
  await sheet.getByText("Checked DLCs · 1").click();
  await game.getByRole("button", { name: "Magic" }).click();
  await expect(game.getByRole("button", { name: "Magic" })).toHaveAttribute("aria-pressed", "false");
  await game.getByRole("button", { name: "Magic" }).click();
  await page.keyboard.press("Escape");
  await goTo(page, "play", "playing");
  await row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
  await sheet.getByRole("button", { name: "DLCs", exact: true }).click();
  await expect(sheet.getByText("1 of 2 played")).toBeVisible();
});

test("a dot on Settings stays until nothing is left to fill in", async ({ page }) => {
  await page.route("**/api/about/dlc?*", (r) => r.fulfill({ json: { dlcs: r.request().url().includes("Metaphor") ? [{ id: "71", title: "Magic", coverUrl: null }] : [] } }));
  await openSample(page);
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  await page.evaluate(() => localStorage.setItem("shelf:steam-page", '{"rgOwnedApps":[70,71]}'));
  await expect(settings).not.toHaveAttribute("aria-description");
  await expect(settings).toHaveAttribute("aria-description", "Something to fill in", { timeout: 20_000 });
  await settings.click();
  const missing = page.getByRole("button", { name: "What is missing" });
  await expect(missing).toHaveAttribute("aria-description", "Something to fill in");
  await missing.click();
  await expect(page.getByRole("dialog").getByText("DLCs to check · 1")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(missing).toHaveAttribute("aria-description", "Something to fill in");
  await missing.click();
  await page.getByText("DLCs to check · 1").click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByText("No country · 1").click();
  await page.getByRole("button", { name: /^Don't know: / }).click();
  await page.keyboard.press("Escape");
  await expect(missing).not.toHaveAttribute("aria-description");
  await expect(settings).not.toHaveAttribute("aria-description");
});

test("a game opened again has everything there at once, without asking anybody", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/about?*", (r) => (asked++, r.fulfill({ json: { about: "Escape from the Underworld, and what it is to go back to it." } })));
  await page.route("**/api/about/dlc?*", (r) => (asked++, r.fulfill({ json: { dlcs: [{ id: "71", title: "Magic", coverUrl: null }] } })));
  const open = async (): Promise<void> => {
    await goTo(page, "play", "playing");
    await row(page, "Metaphor: ReFantazio").getByRole("button", { name: "Metaphor: ReFantazio", exact: true }).click();
    await expect(page.getByRole("dialog").getByText("Escape from the Underworld")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("button", { name: "DLCs", exact: true })).toBeVisible();
  };
  await openSample(page);
  await open();
  const before = asked;
  await saved(page, "Metaphor");
  await page.reload();
  await open();
  expect(before).toBeGreaterThan(0);
  expect(asked).toBe(before);
});

test("what nobody wrote in Portuguese is translated by the browser, once a tap lets it", async ({ page }) => {
  await page.addInitScript(() => {
    let asked = 0;
    const create = async () => {
      if (++asked === 1) throw new DOMException("no tap", "NotAllowedError");
      return { translate: async (text: string) => `Traduzido: ${text.length}` };
    };
    Object.assign(globalThis, { Translator: { availability: async () => "downloadable", create } });
  });
  await page.route("**/api/about/book?*", (r) => r.fulfill({ json: { about: "The story of a man and the sea, in the words of the one who lived it." } }));
  await openSample(page, { locale: "pt" });
  await goTo(page, "read", "reading");
  await row(page, "Designing Data-Intensive Applications").getByRole("button", { name: "Designing Data-Intensive Applications", exact: true }).click();
  const story = page.getByRole("dialog").getByText("The story of a man and the sea");
  await expect(story).toBeVisible();
  await story.click();
  await expect(page.getByRole("dialog").getByText("Traduzido: 69")).toBeVisible();
});

test("a book told only in English is told in Portuguese when Wikipedia has it", async ({ page }) => {
  await page.route("**/api/about/book?*", (r) => r.fulfill({ json: { about: "The story of a man and the sea, in the words of the one who lived it." } }));
  await page.route(/pt\.wikipedia\.org/, (r) => r.fulfill({ json: { query: { pages: [{ title: "Designing Data-Intensive Applications", index: 1, extract: "É um livro de Martin Kleppmann sobre os dados e o que se faz com eles." }] } } }));
  await openSample(page, { locale: "pt" });
  await goTo(page, "read", "reading");
  await row(page, "Designing Data-Intensive Applications").getByRole("button", { name: "Designing Data-Intensive Applications", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("É um livro de Martin Kleppmann")).toBeVisible();
});
