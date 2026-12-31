import { CATEGORIES } from "@/domain/kinds";
import { LOCALES } from "@/i18n";
import { onDisk, choose, expect, goTo, nav, openSample, row, saved, tab, test } from "./helpers";

const KIND = { books: "book_fiction", manga: "manga", tv: "tv", movies: "movie", anime: "anime_tv", courses: "course", games: "game" } as const;
for (const locale of ["en", "pt"] as const) {
  const w = LOCALES[locale];
  test(`every kind of title can be added by hand, ${locale}`, async ({ page }) => {
    await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
    await openSample(page, { locale });
    for (const category of CATEGORIES) {
      await page.getByRole("button", { name: w.common.addTitle }).click();
      const sheet = page.getByRole("dialog");
      await sheet.getByRole("searchbox").fill(`Test ${category}`);
      await sheet.getByRole("group", { name: w.add.byHand(`Test ${category}`) }).getByRole("button", { name: w.add.types[category], exact: true }).click();
      await expect(page.getByRole("combobox", { name: w.add.what })).toHaveText(w.kinds[KIND[category]]);
      await sheet.getByRole("button", { name: w.add.later }).click();
      await expect(sheet).toHaveCount(0);
      await expect(row(page, `Test ${category}`)).toBeInViewport();
    }
    const homes = [["read", "want", "books"], ["read", "want", "manga"], ["watch", "tv", "tv"], ["watch", "anime", "anime"], ["play", "backlog", "games"]] as const;
    for (const [section, name, category] of homes) {
      await goTo(page, section, name);
      await expect(row(page, `Test ${category}`), category).toBeVisible();
    }
  });
}

test("a show: write a season in, tick it, put it down, pick it up, finish it", async ({ page }) => {
  await openSample(page);
  await nav(page, "Watch");
  await tab(page, "TV");
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByRole("searchbox").fill("Homemade");
  await page.getByRole("dialog").getByRole("button", { name: "TV", exact: true }).click();
  await page.getByRole("button", { name: "Watching", exact: true }).click();
  await row(page, "Homemade").getByRole("button", { name: "Add episodes" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Episodes", { exact: true }).fill("3");
  await sheet.getByRole("button", { name: "Write it in" }).click();
  await sheet.getByRole("checkbox", { name: "1. Episode 1" }).click();
  await sheet.getByRole("button", { name: "Drop it" }).click();
  await sheet.getByRole("button", { name: "Pick it up again" }).click();
  await expect(sheet.getByRole("button", { name: "I finished it" })).toHaveCount(0);
  await sheet.getByRole("checkbox", { name: "2. Episode 2" }).click();
  await sheet.getByRole("checkbox", { name: "3. Episode 3" }).click();
  await expect(sheet.getByRole("button", { name: "Watch it again" })).toBeVisible();
});

test("a game: hours, own goals and the 100% they add up to", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "backlog");
  const card = page.getByRole("article").filter({ hasText: "Astro Bot" });
  const title = (await card.getByRole("heading").textContent()) ?? "";
  await card.getByRole("button", { name: "Start playing" }).click();
  await goTo(page, "play", "playing");
  await row(page, title).getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  // What a console without a link shows is typed in, as a total: 90 minutes, not 3h and then 90 more.
  for (const total of ["3", "1.5"]) {
    await sheet.getByRole("button", { name: "Update hours" }).click();
    await sheet.getByLabel("Hours in total").fill(total);
    await page.keyboard.press("Enter");
  }
  // Still playing: it is a goal only if you say so.
  await expect(sheet.getByLabel("Add one")).toHaveCount(0);
  await sheet.getByRole("button", { name: "100%", exact: true }).click();
  await sheet.getByRole("button", { name: "Achievements" }).click();
  await sheet.getByLabel("Add one").fill("See the ending");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await sheet.getByText("See the ending").click();
  await page.keyboard.press("Escape");
  await expect(row(page, title)).toContainText("1.5h");
  // At 100% it is no longer a goal.
  await goTo(page, "play", "complete");
  await expect(row(page, title)).toHaveCount(0);
  await goTo(page, "play", "finished");
  await expect(row(page, title)).toContainText("100%");
});

test("a game finished on a console asks for its hours, and stays in one place", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "backlog");
  await row(page, "Astro Bot").getByRole("button", { name: "Start playing" }).click();
  await goTo(page, "play", "playing");
  await row(page, "Astro Bot").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  // Zero hours say nothing.
  await expect(sheet.getByText("0h", { exact: true })).toHaveCount(0);
  await sheet.getByRole("button", { name: "I finished it" }).click();
  await sheet.getByLabel("Hours in total").fill("14");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await goTo(page, "play", "finished");
  await expect(row(page, "Astro Bot")).toContainText("14h");
  await row(page, "Astro Bot").getByRole("heading").getByRole("button").click();
  await sheet.getByRole("button", { name: "100%", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(row(page, "Astro Bot")).toHaveCount(0);
  await goTo(page, "play", "complete");
  await expect(row(page, "Astro Bot")).toBeVisible();
});

test("100% has only the games you add, playing or finished", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "complete");
  const metaphor = row(page, "Metaphor: ReFantazio");
  const celeste = row(page, "Celeste");
  await expect(celeste).toBeVisible();
  await expect(metaphor).toHaveCount(0);
  await expect(row(page, "Zelda: Echoes of Wisdom")).toHaveCount(0);
  await celeste.getByRole("button", { name: "Take off 100%" }).click();
  await expect(celeste).toHaveCount(0);
  await goTo(page, "play", "playing");
  await expect(metaphor).not.toContainText("ach.");
  await metaphor.getByRole("heading").getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: "100%", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(metaphor).toContainText("21/44 ach.");
  await goTo(page, "play", "complete");
  await expect(metaphor).toBeVisible();
  await goTo(page, "play", "finished");
  // Finished with every achievement: the stamp says so, with no heading of its own.
  await expect(row(page, "Stardew Valley")).toContainText("100%");
  await expect(celeste).toBeVisible();
});

test("say which copy you own, and remove it only after saying yes", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Piranesi").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  // The title, the author and the year come from the search, so they are not questions.
  for (const known of ["Title", "By", "Year"]) await expect(sheet.getByLabel(known, { exact: true })).toHaveCount(0);
  await choose(page, "Format", "Ebook");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet.getByText(/Ebook/)).toBeVisible();
  await sheet.getByRole("button", { name: "Remove from shelf" }).click();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Piranesi")).toHaveCount(1);
  await sheet.getByRole("button", { name: "Remove from shelf" }).click();
  await sheet.getByRole("button", { name: "Yes, remove" }).click();
  await expect(row(page, "Piranesi")).toHaveCount(0);
});

test("the archive narrows by category and favourites, as photos or as a list", async ({ page }) => {
  await openSample(page);
  await goTo(page, "year", "archive");
  const all = await page.getByRole("listitem").count();
  await choose(page, "Category", "Books (6)");
  await expect(page.getByRole("listitem")).toHaveCount(6);
  await page.getByRole("button", { name: "Only favourites" }).click();
  expect(await page.getByRole("listitem").count()).toBeLessThan(6);
  await page.getByRole("button", { name: "Only favourites" }).click();
  await choose(page, "Category", "All (");
  await expect(page.getByRole("listitem")).toHaveCount(all);
  await page.getByRole("button", { name: "Show as photos" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

test("plan a title for a quarter from the plan itself", async ({ page }) => {
  await openSample(page);
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
  await goTo(page, "year", "plan");
  await choose(page, "Year", "2027");
  await choose(page, "Quarter", "Q3");
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await page.getByRole("button", { name: "Add to Q3" }).click();
  await page.getByRole("searchbox").fill("Database Internals");
  await page.getByRole("dialog").getByRole("listitem").getByRole("button").first().click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  // Ticks when the book is finished, and leaves from the title itself.
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("listitem").getByRole("button").click();
  await choose(page, "Plan", "Anytime");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

test("Steam: hours and achievements arrive together", async ({ page }) => {
  const played = Math.floor(Date.now() / 1000);
  await page.route("**/api/steam?**", (r) => r.fulfill({ json: { games: ["Hollow Test", "Only a Demo", "Still Wrapped"].map((name, i) => ({ appId: `${i}`, name, playtimeMins: i === 2 ? 0 : 120, lastPlayed: i === 2 ? null : played })) } }));
  let answer = (): void => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/api/steam/achievements?**", async (r) => {
    await held;
    await r.fulfill({ json: { achievements: [1, 2].map((n) => ({ id: `a${n}`, name: `Goal ${n}`, description: "", iconUrl: null, rarity: 3.2, unlocked: n === 1, unlockedAt: null })) } });
  });
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Steam ID").fill("76561190000000000");
  await page.getByRole("button", { name: "Sync Steam" }).click();
  // The count goes from 1 to everything that came, with the one never played.
  await expect(page.getByText("Looking at your library… 1 of 3")).toBeVisible();
  answer();
  // Everything comes, but for what is unticked.
  await expect(page.getByRole("checkbox", { name: "Hollow Test" })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "How Hollow Test goes in" })).toHaveText("Playing");
  await page.getByText("Only a Demo").click();
  // One never opened comes too, unless you say no. That is remembered.
  await expect(page.getByRole("checkbox", { name: "Still Wrapped" })).toBeChecked();
  await page.getByText("Still Wrapped").click();
  await page.getByRole("button", { name: /^Add \d/ }).click();
  // The games are shown, with no notice on top of them.
  await expect(page).toHaveURL(/#play/);
  await expect(page.getByText(/synced/i)).toHaveCount(0);
  await goTo(page, "play", "playing");
  await expect(row(page, "Hollow Test")).toContainText("2h");
  await expect(row(page, "Only a Demo")).toHaveCount(0);
  await page.getByRole("button", { name: "Hollow Test", exact: true }).last().click();
  // The achievements are there to look at, whether or not it is for the 100%.
  await page.getByRole("dialog").getByRole("button", { name: "Achievements" }).click();
  await expect(page.getByRole("dialog").getByText("Goal 2")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "100%", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(row(page, "Hollow Test")).toContainText("1/2 ach.");
  // What was left out waits at the end of the list, in case you change your mind.
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Sync Steam" }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { level: 3 })).toHaveText(["Left out · 2"]);
  await expect(page.getByRole("checkbox", { name: "Only a Demo" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Still Wrapped" })).not.toBeChecked();
  await page.getByText("Still Wrapped").click();
  await page.getByRole("button", { name: "Sync 2" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await goTo(page, "play", "backlog");
  await expect(page.getByRole("article").filter({ hasText: "Still Wrapped" })).toBeVisible();
});

test("episodes that have not aired are grayed out and cannot be ticked", async ({ page }) => {
  await openSample(page);
  await goTo(page, "watch", "tv");
  await row(page, "Severance").getByRole("heading").getByRole("button").click();
  const look = (name: RegExp) => page.getByRole("dialog").locator("label").filter({ hasText: name });
  await expect(look(/^6\. Attila/).getByRole("checkbox")).toBeEnabled();
  await expect(look(/^6\. Attila/)).toHaveCSS("opacity", "1");
  await expect(look(/^7\. Chikhai Bardo/).getByRole("checkbox")).toBeDisabled();
  await expect(look(/^7\. Chikhai Bardo/)).toHaveCSS("opacity", "0.6");
  await expect(page.getByRole("button", { name: /All \d+ watched|Add a season/ })).toHaveCount(0);
});

test("a dropdown works by touch and by keyboard, and Esc closes only the list", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "backlog");
  await page.getByRole("article").filter({ hasText: "Astro Bot" }).getByRole("heading").getByRole("button").click();
  const plan = page.getByRole("combobox", { name: "Plan" });
  await expect(page.locator("select")).toHaveCount(0);
  await expect(plan).toHaveText("Anytime");
  await plan.click();
  await expect(page.getByRole("option")).toHaveCount(6);
  await plan.click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await plan.press("ArrowDown");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(plan).toHaveText(/^Q\d 20\d\d$/);
  await plan.press("a");
  await page.keyboard.press("Enter");
  await expect(plan).toHaveText("Anytime");
  await plan.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("books, shows and movies can be pinned too, above the ones like them", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await expect(page.getByRole("article").first()).not.toContainText("コンビニ人間");
  const pin = page.getByRole("dialog").getByRole("button", { name: "Pin", exact: true });
  await row(page, "コンビニ人間").getByRole("heading").getByRole("button").click();
  await pin.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("article").first()).toContainText("コンビニ人間");
  // What is over has nothing to be kept above.
  await goTo(page, "read", "done");
  await page.getByRole("article").first().getByRole("heading").getByRole("button").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(pin).toHaveCount(0);
  await page.keyboard.press("Escape");
  await goTo(page, "watch", "next");
  const show = (await page.getByRole("article").nth(1).getByRole("heading").innerText()).trim();
  await row(page, show).getByRole("heading").getByRole("button").click();
  await pin.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("article").first()).toContainText(show);
});

test("manga is paper or digital, and can be filtered by it", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await choose(page, "Genre", /^Manga/);
  await expect(page.getByRole("article")).toHaveCount(2);
  await choose(page, "Format", "Digital (1)");
  await expect(page.getByRole("article")).toHaveCount(1);
  // The number is in the list only.
  await expect(page.getByRole("combobox", { name: "Format" })).toHaveText("Digital");
  await page.getByRole("article").first().getByRole("heading").getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Format" })).toHaveText("Digital");
});

test("pinning a game keeps it on top until it is unpinned", async ({ page }) => {
  await openSample(page);
  await nav(page, "Play");
  const first = page.getByRole("article").first();
  await expect(first).toContainText("Metaphor");
  const pin = page.getByRole("dialog").getByRole("button", { name: "Pin", exact: true });
  await row(page, "Metaphor: ReFantazio").getByRole("heading").getByRole("button").click();
  await pin.click();
  await page.keyboard.press("Escape");
  await row(page, "Hollow Knight: Silksong").getByRole("heading").getByRole("button").click();
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(first).toContainText("Silksong");
  await saved(page, '"pinned":true');
  await page.reload();
  await expect(first).toContainText("Silksong");
  await row(page, "Hollow Knight: Silksong").getByRole("heading").getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: "I finished it" }).click();
  await expect(pin).toHaveCount(0);
});

test("the buttons in a game stay in one row, and only finished games offer no plan", async ({ page }) => {
  await openSample(page, { locale: "pt" });
  await page.setViewportSize({ width: 360, height: 740 });
  const plan = page.getByRole("dialog").getByRole("combobox", { name: "Plano" });
  for (const [where, title, plans] of [["playing", "Metaphor: ReFantazio", 1], ["finished", "Zelda: Echoes of Wisdom", 0], ["backlog", "Astro Bot", 1]] as const) {
    await goTo(page, "play", where);
    await row(page, title).getByRole("heading").getByRole("button").click();
    await expect(plan).toHaveCount(plans);
    const tops = await page.getByRole("dialog").locator("[class*=status] button").evaluateAll((all) => all.map((e) => (e as HTMLElement).offsetTop));
    expect(new Set(tops).size).toBe(1);
    await page.keyboard.press("Escape");
  }
});

test("a book asks only for the page, and for its length only when the page goes past it", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Designing Data-Intensive Applications").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("spinbutton")).toHaveCount(1);
  await sheet.getByLabel("Page", { exact: true }).fill("640");
  await sheet.getByLabel("Total pages").fill("672");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toContainText("640/672 p");
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(sheet.getByLabel("Total pages")).toHaveCount(0);
});

test("Read is reading, want to read and finished, narrowed by genre everywhere", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "want");
  await expect(page.getByRole("article")).toHaveCount(4);
  await choose(page, "Genre", /^Fiction/);
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(row(page, "Project Hail Mary")).toBeVisible();
  await goTo(page, "read", "done");
  await expect(page.getByRole("article")).toHaveCount(3);
  await choose(page, "Genre", /^Manga/);
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("a show can wait: put out of the way on its own page, back with one tap", async ({ page }) => {
  await openSample(page);
  await goTo(page, "watch", "next");
  await row(page, "Severance").getByRole("heading").getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: "Pause", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await goTo(page, "year", "overview");
  await expect(page.getByRole("main").getByText("Severance")).toHaveCount(0);
  await goTo(page, "watch", "next");
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await row(page, "Severance").getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("heading", { name: "Paused" })).toHaveCount(0);
  await expect(row(page, "Severance")).toBeVisible();
});

test("many shows in line: a phone shows the first few, and the rest on request", async ({ page }) => {
  await openSample(page);
  await saved(page, "Severance");
  await page.evaluate((disk) => {
    const saved = JSON.parse(disk);
    const show = saved.library.items.find((i: { title: string }) => i.title === "Severance");
    for (let n = 0; n < 9; n++) saved.library.items.push({ ...show, id: `many-${n}`, externalId: null, source: "manual", title: `Many ${n}`, runs: [{ ...show.runs[0], id: `many-run-${n}` }] });
    // Where the diary was kept before. It is taken in from there.
    localStorage.setItem("shelf:v1", JSON.stringify(saved));
  }, await onDisk(page));
  await page.reload();
  await goTo(page, "watch", "next");
  const rows = page.getByRole("main").getByRole("article").filter({ hasText: "S2 E05" });
  const more = page.getByRole("button", { name: /^See \d+ more$/ });
  if (await more.count()) {
    await expect(rows).toHaveCount(6);
    await more.click();
  }
  await expect(rows).toHaveCount(10);
  // Moved, and the old place is left empty.
  await saved(page, "Many 8");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("shelf:v1"))).toBeNull();
  await page.reload();
  await expect(page.getByRole("main").getByRole("article").first()).toBeVisible();
  expect(await onDisk(page)).toContain("Many 8");
});

test("Steam: a wrong guess is corrected in the list, before it comes", async ({ page }) => {
  const old = Math.floor(Date.now() / 1000) - 400 * 86_400;
  await page.route("**/api/steam?**", (r) => r.fulfill({ json: { games: [["Tiny Gem", 45], ["Whole Thing", 300], ["Long One", 900]].map(([name, playtimeMins], i) => ({ appId: `${i}`, name, playtimeMins, lastPlayed: old })) } }));
  await page.route("**/api/steam/achievements?**", (r) =>
    r.fulfill({ json: { achievements: r.request().url().includes("appId=1&") ? [{ id: "a", name: "All", description: "", iconUrl: null, rarity: 3.2, unlocked: true, unlockedAt: "2025-01-02" }] : [] } }),
  );
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Steam ID").fill("76561190000000000");
  await page.getByRole("button", { name: "Sync Steam" }).click();
  const how = (title: string) => page.getByRole("combobox", { name: `How ${title} goes in` });
  await expect(how("Tiny Gem")).toHaveText("Dropped");
  await expect(how("Whole Thing")).toHaveText("100%");
  await expect(how("Long One")).toHaveText("Finished");
  const groups = page.getByRole("dialog").getByRole("heading", { level: 3 });
  await expect(groups).toHaveText(["Dropped · 1", "100% · 1", "Finished · 1"]);
  await how("Tiny Gem").click();
  await page.getByRole("option", { name: "Finished" }).click();
  // Corrected, and still in its place.
  await expect(how("Tiny Gem")).toHaveText("Finished");
  await expect(groups).toHaveText(["Dropped · 1", "100% · 1", "Finished · 1"]);
  // A game already at 100% has nothing left to go for.
  await how("Whole Thing").click();
  await expect(page.getByRole("option")).toHaveText([/Playing/, /Later/, /100%/, /Dropped/]);
  await page.keyboard.press("Escape");
  await how("Long One").click();
  await page.getByRole("option", { name: "Chasing 100%" }).click();
  await expect(how("Long One")).toHaveText("Chasing 100%");
  await page.getByRole("button", { name: /^Add \d/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await goTo(page, "play", "finished");
  await expect(row(page, "Tiny Gem")).toBeVisible();
  await goTo(page, "play", "complete");
  await expect(row(page, "Long One")).toBeVisible();
});

test("the story of an episode opens only when its name is tapped, and the tick is still its own", async ({ page }) => {
  const hit = { source: "tmdb", externalId: "1", kind: "tv", title: "Station Eleven", subtitle: "", creator: "", year: 2022, coverUrl: null };
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: r.request().url().includes("category=tv") ? [hit] : [] } }));
  await page.route("**/api/details?**", (r) =>
    r.fulfill({ json: { creator: "Patrick Somerville", episodes: [1, 2].map((number) => ({ id: `s1e${number}`, season: 1, number, title: `Part ${number}`, mins: 40, airDate: "2022-09-21" })) } }),
  );
  await page.route("**/api/about/screen?**", (r) => r.fulfill({ json: { about: "", episodes: { 1: "Somebody opens a door." } } }));
  await openSample(page);
  await nav(page, "Watch");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Search for a title").fill("Station Eleven");
  await page.getByRole("dialog").getByRole("listitem").getByRole("button", { name: /Station Eleven/ }).click();
  await page.getByRole("button", { name: "Watching", exact: true }).click();
  await row(page, "Station Eleven").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  const name = sheet.getByRole("button", { name: "1. Part 1", exact: true });
  await expect(name).toBeVisible();
  // Nobody has said what the second one is about, but it opens too, for who was there.
  await sheet.getByRole("button", { name: "2. Part 2", exact: true }).click();
  await sheet.getByRole("button", { name: "+ someone" }).click();
  await sheet.getByRole("textbox", { name: /^With/ }).fill("Ana");
  await page.keyboard.press("Enter");
  await expect(sheet.getByRole("button", { name: "With Ana", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.getByText("Somebody opens a door.")).toHaveCount(0);
  await name.click();
  await expect(sheet.getByText("Somebody opens a door.")).toBeVisible();
  await expect(sheet.getByRole("checkbox", { name: "1. Part 1" })).not.toBeChecked();
});

test("a paused book has its own heading, and going on brings it back", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await expect(page.getByRole("heading", { name: "Paused" })).toHaveCount(0);
  await row(page, "Piranesi").getByRole("heading").getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: "Pause", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await row(page, "Piranesi").getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("heading", { name: "Paused" })).toHaveCount(0);
});
