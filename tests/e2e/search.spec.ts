import { choose, expect, openSample, row, saved, goTo, test } from "./helpers";

const hit = (kind: string, title: string, year: number) => ({ source: "manual", externalId: `${kind}-${title}`, kind, title, subtitle: "", creator: "", year, coverUrl: null });

test("one search finds a title in every form it has", async ({ page }) => {
  const answers: Record<string, unknown[]> = { books: [hit("book_fiction", "The Witcher", 1993)], tv: [hit("tv", "The Witcher", 2019)], games: [hit("game", "The Witcher 3", 2015)] };
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: answers[new URL(r.request().url()).searchParams.get("category")!] ?? [] } }));
  await openSample(page);
  await goTo(page, "watch", "tv");
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("the witcher");
  const found = sheet.getByRole("listitem");
  await expect(found).toHaveCount(3);
  await expect(found.nth(0)).toContainText("TV · 2019");
  await expect(found.nth(1)).toContainText("Book · 1993");
  await expect(found.nth(2)).toContainText("Game · 2015");
  await found.nth(2).getByRole("button").click();
  await sheet.getByRole("button", { name: "Save for later" }).click();
  await goTo(page, "play", "backlog");
  await expect(row(page, "The Witcher 3")).toBeVisible();
});

test("from the shows page, a game with the name of a show is told apart", async ({ page }) => {
  const answers: Record<string, unknown[]> = { tv: [hit("tv", "Metaphor", 2020), hit("tv", "Metaphor Lane", 2011)], games: [hit("game", "Metaphor: ReFantazio 2", 2030)] };
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: answers[new URL(r.request().url()).searchParams.get("category")!] ?? [] } }));
  await openSample(page);
  await goTo(page, "watch", "tv");
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("metaphor");
  const game = sheet.getByRole("listitem").filter({ hasText: "Game · 2030" });
  await expect(sheet.getByRole("listitem").filter({ hasText: /TV · 2011|Game · 2030/ }).first()).toContainText("Game");
  await game.getByRole("button").click();
  await expect(sheet.getByText("Game · 2030")).toBeVisible();
  await sheet.getByRole("button", { name: "I am playing it" }).click();
  await goTo(page, "play", "playing");
  await expect(row(page, "Metaphor: ReFantazio 2")).toBeVisible();
});

test("what is typed in by hand can be anything", async ({ page }) => {
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByRole("searchbox").fill("My own thing");
  await page.getByRole("button", { name: "Book", exact: true }).click();
  await expect(page.getByLabel("Total pages")).toBeVisible();
  await choose(page, "What is it?", /^Game$/);
  await expect(page.getByLabel("Total pages")).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Format" })).toHaveText("Digital");
  await page.getByRole("button", { name: "I am playing it" }).click();
  await goTo(page, "play", "playing");
  await expect(row(page, "My own thing")).toBeVisible();
});

test("what is on the shelf already is opened, not added twice", async ({ page }) => {
  await page.route("**/api/search?**", (r) =>
    r.fulfill({ json: { hits: r.request().url().includes("category=games") ? [hit("game", "Hades II", 2025), hit("game", "Hades", 2020)] : [] } }),
  );
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("hades");
  await expect(sheet.getByRole("heading", { name: "Already on your shelf" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: /Hades II/ })).toHaveCount(1);
  await sheet.getByRole("button", { name: /Hades II/ }).click();
  await expect(sheet.getByRole("heading", { name: "Hades II" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "I finished it" })).toBeVisible();
});

test("years of shows, movies and books come in from one file each, and only once", async ({ page }) => {
  await page.route("**/api/find?**", (route) => route.fulfill({ json: { hits: [{ source: "tmdb", externalId: "70523", kind: "tv", title: "Dark", subtitle: "", creator: "", year: 2017, coverUrl: null }] } }));
  await page.route("**/api/search?**", (route) => route.fulfill({ json: { hits: [] } }));
  await page.route("**/api/details?**", (route) => route.fulfill({ json: { country: "DE", episodes: [1, 2].map((n) => ({ id: `s1e${n}`, season: 1, number: n, title: `Part ${n}`, mins: 50, airDate: "2017-12-01" })) } }));
  await openSample(page);
  await page.getByRole("button", { name: "Settings" }).click();
  const files = [
    { name: "episodes.csv", mimeType: "text/csv", buffer: Buffer.from("show_name,season,episode,watched_at,tmdb_id\nDark,1,1,2020-01-01,70523\nDark,1,2,2020-01-02,70523") },
    { name: "skoob.csv", mimeType: "text/csv", buffer: Buffer.from("Título;Autor;Status;Data de leitura\nTorto Arado;Itamar Vieira Junior;Lido;10/01/2024") },
  ];
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "TV Time, Bingers, Skoob, Obsidian" }).click();
  await dialog.locator("input[type=file]").setInputFiles(files);
  await expect(dialog.getByRole("status")).toContainText("2 titles brought in. 1 title came without a cover");
  await dialog.getByRole("button", { name: "Close" }).last().click();
  await saved(page, "Torto Arado");
  await saved(page, "70523");
  await page.getByRole("button", { name: "TV Time, Bingers, Skoob, Obsidian" }).click();
  await dialog.locator("input[type=file]").setInputFiles(files);
  await expect(dialog.getByRole("alert")).toContainText("Nothing new");
});

test("a folder of Obsidian notes comes in with its quotes", async ({ page }) => {
  await page.route("**/api/search?**", (route) => route.fulfill({ json: { hits: [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "TV Time, Bingers, Skoob, Obsidian" }).click();
  const note = (title: string, quotes: number) => ({
    name: `${title}.md`,
    mimeType: "text/markdown",
    buffer: Buffer.from(`---\ntitle: ${title}\nstatus: complete\nstarted_at: 01/02/2024\nfinished_at: 05/02/2024\ntags:\n  - books\n---\n\n${Array.from({ length: quotes }, (_, i) => `*01/02/2024 · p. ${i + 1}*\n> Passage ${i}.\n\n---\n`).join("\n")}`),
  });
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[type=file]").setInputFiles([note("Long Read", 12), note("Barely Opened", 1)]);
  await expect(dialog.getByRole("status")).toContainText("2 titles brought in");
  await saved(page, "Passage 11.");
});
