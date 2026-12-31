import { expect, goTo, nav, openSample, row, test, choose } from "./helpers";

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
  // A plain sheet, with its title over what it says, and not a book half empty.
  const [title, note] = [await why.getByRole("heading").boundingBox(), await why.getByRole("listitem").first().boundingBox()];
  expect(note!.y).toBeGreaterThan(title!.y + title!.height);
  await page.keyboard.press("Escape");
  await expect(why).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Civilization VI" })).toBeVisible();
});

test("your latest notes sit under the cover on a desk, and stay with the log on a phone", async ({ page }) => {
  await openSample(page);
  await goTo(page, "watch", "next");
  await row(page, "Severance").getByRole("heading").getByRole("button").click();
  const notes = page.getByRole("dialog").getByText("Includes S1 rewatch", { exact: false });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(notes).toBeVisible();
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(notes).toBeHidden();
});

test("a book has its log on the first page, so its notes are there once", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Piranesi").getByRole("heading").getByRole("button").click();
  const notes = page.getByRole("dialog").getByText("Slow chapters before sleep.", { exact: false });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(notes).toHaveCount(1);
    await expect(notes).toBeVisible();
  }
});

test("a title opens like a book on a desk, and the year fills the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSample(page);
  const box = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!;
  // The seal never covers the words of the note.
  await page.setViewportSize({ width: 880, height: 800 });
  const trips = await box(page.getByRole("button", { name: /theater trip/ }));
  const seal = await box(page.getByRole("button", { name: /games at/ }));
  expect(trips.y + trips.height).toBeLessThanOrEqual(seal.y + 8);
  const chart = await box(page.getByRole("region", { name: "hours each month" }));
  expect(chart.width).toBeGreaterThan(800);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Read", exact: true }).first().click();
  await page.getByRole("button", { name: "Piranesi" }).first().click();
  const sheet = page.getByRole("dialog");
  const name = await box(sheet.getByRole("heading", { name: "Piranesi" }));
  const tabs = await box(sheet.getByText("Highlights", { exact: true }));
  expect(name.x + name.width).toBeLessThan(tabs.x);
  expect(tabs.y).toBeLessThan(name.y);
});

test("on an empty shelf nothing on the page climbs over the bar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Start my own diary" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
  for (const section of ["year", "read", "watch", "play"] as const) {
    await goTo(page, section);
    const over = await page.evaluate(() => {
      const bar = document.querySelector("header")!.getBoundingClientRect().bottom;
      return [...document.querySelectorAll("main button")].filter((b) => b.getBoundingClientRect().top < bar).map((b) => b.textContent);
    });
    expect(over).toEqual([]);
  }
  await expect(page.getByRole("combobox", { name: "Platform" })).toHaveCount(0);
});

test("on a wide page, what is on top is not repeated further down", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSample(page);
  for (const section of ["read", "watch", "play"] as const) {
    await goTo(page, section);
    const names = await page.locator("main article h2").allInnerTexts();
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: name })).toHaveCount(0);
  }
});

test("a number in Stats leads to its titles, and back to the same spot", async ({ page }) => {
  await openSample(page);
  await goTo(page, "year", "stats");
  const number = page.getByRole("button", { name: /100%/ });
  await number.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(0);
  await number.click();
  await expect(page.getByRole("button", { name: "Only 100%" })).toBeVisible();
  await page.getByRole("button", { name: "Back to Stats" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
});

test("the backlog can show only what would run on a Deck, the best first, or on a Mac", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "backlog");
  await choose(page, "Platform", "Steam Deck");
  await expect(page.getByRole("heading", { name: "Run well" })).toBeVisible();
  await expect(row(page, "Astro Bot")).toHaveCount(0);
  await choose(page, "Platform", "Mac");
  await expect(row(page, "Civilization VI")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Run well" })).toHaveCount(0);
});

test("a year to come stays in the plan", async ({ page }) => {
  await openSample(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await choose(page, "Year", "2027");
  await page.getByRole("button", { name: "Back to Year" }).click();
  await expect(page.getByRole("heading", { name: /so far$/ })).toBeVisible();
});

test("every heading and number leads back to where you were, one step at a time", async ({ page }) => {
  await openSample(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  const top = (): Promise<number> => page.evaluate(() => scrollY);
  const main = page.getByRole("main");
  for (const [section, heading] of [["Read", "Finished"], ["Watch", "Movies"], ["Play", "Finished"], ["Year", "Stats"]] as const) {
    await nav(page, section);
    const arrow = main.getByRole("heading", { level: 2 }).getByRole("button", { name: heading, exact: true });
    await arrow.scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, 40));
    const before = await top();
    expect(before, section).toBeGreaterThan(0);
    await arrow.click();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(heading);
    if (section === "Year") {
      await main.getByRole("button", { name: /100%/ }).click();
      await main.getByRole("button", { name: "Back to Stats" }).click();
    }
    // The arrow on the page and the browser's own do the same.
    if (section === "Watch") await page.goBack();
    else await main.getByRole("button", { name: `Back to ${section}` }).click();
    await expect.poll(top, section).toBe(before);
  }
});

test("a filter with nothing in it says so on a wide page too", async ({ page }) => {
  await openSample(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await nav(page, "Read");
  await choose(page, "Format", "Audiobook");
  await choose(page, "Genre", "Manga");
  await expect(page.getByRole("heading", { name: "Nothing on this page" })).toBeVisible();
});
