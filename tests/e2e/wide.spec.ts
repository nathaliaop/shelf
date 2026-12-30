import { expect, goTo, nav, openSample, row, test } from "./helpers";

test("a wide screen shows a whole section, with an arrow to each page", async ({ page }) => {
  await openSample(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await nav(page, "Play");
  const main = page.getByRole("main");
  await expect(main.getByRole("group", { name: "Play pages" })).toHaveCount(0);
  for (const title of ["Playing", "100%", "Backlog", "Finished"]) await expect(main.getByRole("heading", { level: 2, name: title, exact: true })).toBeVisible();
  await expect(main.getByRole("listitem").filter({ hasText: "Disco Elysium" })).toContainText("Steam Deck: runs well");
  await main.getByRole("button", { name: "Backlog", exact: true }).click();
  await expect(page).toHaveURL(/#play-backlog$/);
  await expect(main.getByRole("heading", { level: 1, name: "Backlog" })).toBeVisible();
  await row(page, "Astro Bot").getByRole("button", { name: "Start playing" }).click();
  await main.getByRole("button", { name: "Back to Play" }).click();
  await expect(row(page, "Astro Bot")).toBeVisible();
  // The same address on a phone is the first tab.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(main.getByRole("group", { name: "Play pages" }).getByRole("button", { name: "Playing" })).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "Astro Bot")).toBeVisible();
});

test("one game keeps its hours on each platform", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "playing");
  await row(page, "Metaphor: ReFantazio").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Hours on another platform" }).click();
  await sheet.getByLabel("Hours in total").fill("10");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet.getByText("Steam 41h · Switch 2 10h")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row(page, "Metaphor: ReFantazio")).toContainText("Steam 41h · Switch 2 10h");
});

test("a game in the backlog says what to change on a Steam Deck, and that it runs on a Mac", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "backlog");
  const game = row(page, "Civilization VI");
  await expect(game.getByText("Runs on Mac")).toBeVisible();
  await game.getByRole("button", { name: "Steam Deck: with adjustments" }).click();
  const why = page.getByRole("dialog", { name: "Steam Deck: with adjustments" });
  await expect(why.getByRole("listitem")).toHaveCount(3);
  await expect(why.getByRole("link")).toHaveAttribute("href", "https://www.protondb.com/app/289070");
  await why.getByRole("button", { name: "Close" }).click();
  // Over the game's own sheet, closing it leaves the sheet open.
  await game.getByRole("heading").getByRole("button").click();
  await page.getByRole("dialog", { name: "Civilization VI" }).getByRole("button", { name: "Steam Deck: with adjustments" }).click();
  await expect(why).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(why).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Civilization VI" })).toBeVisible();
});
