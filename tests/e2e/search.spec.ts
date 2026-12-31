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
  await expect(found.nth(0)).toContainText(/TV.*2019/);
  await expect(found.nth(1)).toContainText(/Book.*1993/);
  await expect(found.nth(2)).toContainText(/Game.*2015/);
  // The wrong one: the X goes back to what was found.
  await found.nth(0).getByRole("button").click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet.getByRole("searchbox")).toHaveValue("the witcher");
  await expect(found).toHaveCount(3);
  await found.nth(2).getByRole("button").click();
  await sheet.getByRole("button", { name: "Later", exact: true }).click();
  await goTo(page, "play", "backlog");
  await expect(row(page, "The Witcher 3")).toBeVisible();
});

test("a search can be for one kind of title only", async ({ page }) => {
  const asked: string[] = [];
  const answers: Record<string, unknown[]> = { books: [hit("book_fiction", "Zorba", 1946)], movies: [hit("movie", "Zorba", 1964)] };
  await page.route("**/api/search?**", (r) => {
    const category = new URL(r.request().url()).searchParams.get("category")!;
    asked.push(category);
    return r.fulfill({ json: { hits: answers[category] ?? [] } });
  });
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  const found = page.getByRole("dialog").getByRole("listitem");
  await page.getByRole("searchbox").fill("zorba");
  await expect(found).toHaveCount(2);
  await choose(page, "What is it?", /^Book/);
  await expect(found).toHaveCount(1);
  asked.length = 0;
  await page.getByRole("searchbox").fill("Zorba");
  await expect(found).toContainText("Book");
  await expect.poll(() => [...new Set(asked)]).toEqual(["books"]);
});

test("an anime film is found as an anime and as a film", async ({ page }) => {
  const film = { ...hit("anime_movie", "Suzume", 2022), source: "anilist" };
  const answers: Record<string, unknown[]> = { anime: [film, { ...hit("anime_tv", "Suzume no Mori", 2010), source: "anilist" }], movies: [{ ...hit("movie", "Suzume", 2022), source: "tmdb" }] };
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: answers[new URL(r.request().url()).searchParams.get("category")!] ?? [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  await choose(page, "What is it?", /^Movie/);
  await page.getByRole("searchbox").fill("suzume");
  const found = page.getByRole("dialog").getByRole("listitem");
  await expect(found).toHaveCount(1);
  await expect(found).toContainText("Anime");
  await choose(page, "What is it?", /^Anime/);
  await expect(found).toHaveCount(2);
});

test("what only shares a word, or has no cover, waits behind a button", async ({ page }) => {
  const books = [{ ...hit("book_fiction", "Tudo é rio", 2014), coverUrl: "https://covers.test/a.jpg" }, hit("book_fiction", "Tudo é rio", 1988), hit("book_fiction", "Vale do Rio Doce", 2007)];
  books[1]!.externalId = "other";
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: r.request().url().includes("category=books") ? books : [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("tudo é rio");
  await expect(sheet.getByRole("listitem")).toHaveCount(1);
  await expect(sheet.getByRole("listitem")).toContainText("2014");
  await sheet.getByRole("button", { name: "See 2 more" }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(3);
});

test("from the shows page, a game with the name of a show is told apart", async ({ page }) => {
  const answers: Record<string, unknown[]> = { tv: [hit("tv", "Metaphor", 2020), hit("tv", "Metaphor Lane", 2011)], games: [hit("game", "Metaphor: ReFantazio 2", 2030)] };
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: answers[new URL(r.request().url()).searchParams.get("category")!] ?? [] } }));
  await openSample(page);
  await goTo(page, "watch", "tv");
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("metaphor");
  const game = sheet.getByRole("listitem").filter({ hasText: /Game.*2030/ });
  await expect(sheet.getByRole("listitem").filter({ hasText: /TV.*2011|Game.*2030/ }).first()).toContainText("Game");
  await game.getByRole("button").click();
  await expect(sheet.getByText("Game · 2030")).toBeVisible();
  await sheet.getByRole("button", { name: "Playing", exact: true }).click();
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
  await page.getByRole("button", { name: "Playing", exact: true }).click();
  await goTo(page, "play", "playing");
  await expect(row(page, "My own thing")).toBeVisible();
});

test("something read long ago comes in as finished, with or without the day", async ({ page }) => {
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
  await openSample(page);
  const add = async (title: string, day: string) => {
    await page.getByRole("button", { name: "+ Add" }).click();
    await page.getByRole("searchbox").fill(title);
    await page.getByRole("button", { name: "Book", exact: true }).click();
    await page.getByRole("button", { name: "Finished", exact: true }).click();
    if (day) await page.getByLabel("When did you finish?").fill(day);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: title })).toBeVisible();
    await page.keyboard.press("Escape");
  };
  await add("Old Favourite", "2015-03-02");
  await add("Long Forgotten", "");
  await goTo(page, "read", "done");
  await expect(row(page, "Old Favourite")).toContainText("2015");
  await expect(row(page, "Long Forgotten")).toBeVisible();
});

test("what is on the shelf already is opened, not added twice", async ({ page }) => {
  await page.route("**/api/search?**", (r) =>
    r.fulfill({ json: { hits: r.request().url().includes("category=games") ? [hit("game", "Hades II", 2025), hit("game", "Hades", 2020)] : [] } }),
  );
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("ades");
  await expect(sheet.getByRole("button", { name: /Hades II/ })).toHaveCount(1);
  await expect(sheet.getByRole("heading", { name: "Already on your shelf" })).toHaveCount(0);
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
  await page.getByRole("button", { name: "Bingers, Skoob, Obsidian" }).click();
  await dialog.locator("input[type=file]").setInputFiles(files);
  await expect(dialog.getByRole("status")).toContainText("2 titles brought in");
  // Each thing nobody found, with the titles that lack it.
  await dialog.getByText("No country · 1").click();
  await expect(dialog.getByRole("button", { name: "Torto Arado", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).last().click();
  await saved(page, "Torto Arado");
  await saved(page, "70523");
  // The second time, only the one still missing is looked for.
  const asked: string[] = [];
  page.on("request", (r) => void (/\/api\/(find|details)/.test(r.url()) && asked.push(r.url())));
  await page.getByRole("button", { name: "Bingers, Skoob, Obsidian" }).click();
  await dialog.locator("input[type=file]").setInputFiles(files);
  await expect(dialog.getByRole("alert")).toContainText("Nothing new");
  await expect(dialog.getByText("No country · 1")).toBeVisible();
  expect(asked).toEqual([]);
});

test("a long list of shows never started is only brought in if you say so", async ({ page }) => {
  await page.route("**/api/{find,search}?**", (route) => route.fulfill({ json: { hits: [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Bingers, Skoob, Obsidian" }).click();
  const never = Array.from({ length: 31 }, (_, i) => `show,Never ${i},watching`).join("\n");
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[type=file]").setInputFiles([
    { name: "library.csv", mimeType: "text/csv", buffer: Buffer.from(`type,title,list_status\n${never}`) },
    { name: "watches.csv", mimeType: "text/csv", buffer: Buffer.from("type,title,season_number,episode_number,last_watched_at\nepisode,Seen It,1,1,2020-01-01") },
  ]);
  await expect(dialog).toContainText("31 titles on your list you never started");
  await dialog.getByRole("button", { name: "Only what I watched" }).click();
  await expect(dialog.getByRole("status")).toContainText("1 title brought in");
});

test("a folder of Obsidian notes comes in with its quotes", async ({ page }) => {
  await page.route("**/api/search?**", (route) => route.fulfill({ json: { hits: [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Bingers, Skoob, Obsidian" }).click();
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

test("a search on the page looks through every shelf of its section", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "done");
  await page.getByRole("button", { name: "Search here" }).click();
  const field = page.getByRole("searchbox", { name: "Search here" });
  await expect(field).toBeFocused();
  await field.fill("the");
  await expect(page.locator("main h2").filter({ hasText: /^(Reading|Finished|Read)$/ })).toHaveCount(2);
  await expect(row(page, "The Design of Everyday Things")).toBeVisible();
  await expect(row(page, "The Left Hand of Darkness")).toBeVisible();
  // By who made it too, and only what is in this section.
  await field.fill("le guin");
  await expect(page.getByRole("article")).toHaveCount(1);
  await field.fill("stardew");
  await expect(page.getByRole("article")).toHaveCount(0);
  // Leaving puts the page back, and another page starts with no search.
  await field.press("Escape");
  await expect(field).toHaveCount(0);
  await expect(row(page, "The Left Hand of Darkness")).toBeVisible();
  await page.getByRole("button", { name: "Search here" }).click();
  await goTo(page, "play", "playing");
  await expect(field).toHaveCount(0);
  await page.getByRole("button", { name: "Search here" }).click();
  await field.fill("stardew");
  await expect(row(page, "Stardew Valley")).toBeVisible();
});

test("a file dropped again gives a book without a cover the one of its edition", async ({ page }) => {
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
  const cover = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>";
  let known = false;
  await page.route("**/api/covers/isbn?**", (r) => r.fulfill({ json: { url: known ? cover : null } }));
  const drop = async (): Promise<void> => {
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Bingers, Skoob, Obsidian" }).click();
    await page.locator("input[type=file]").last().setInputFiles({ name: "books.csv", mimeType: "text/csv", buffer: Buffer.from("Title,Author,ISBN,Shelves\nTorto Arado,Itamar Vieira Junior,9786580309313,currently-reading") });
  };
  await openSample(page);
  await drop();
  await expect(page.getByText(/1 title/)).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await goTo(page, "read", "reading");
  await expect(row(page, "Torto Arado").locator("img")).toHaveCount(0);
  known = true;
  await page.reload();
  await drop();
  await expect(page.getByText(/1 title/)).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await goTo(page, "read", "reading");
  await expect(row(page, "Torto Arado").locator("img")).toHaveCount(1);
});

test("a list of countries fills in what is missing, and the rest is chosen right there", async ({ page }) => {
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "What is missing" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByText("No country · 1").click();
  const name = await sheet.getByRole("listitem").first().getByRole("button").first().innerText();
  await sheet.getByRole("combobox", { name: /^Country/ }).click();
  await page.getByRole("option", { name: "Brazil", exact: true }).click();
  await expect(sheet.getByText("Nothing is missing.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Bingers/ }).click();
  await sheet.locator("input[type=file]").setInputFiles({ name: "gaps.csv", mimeType: "text/csv", buffer: Buffer.from(`title,country\n${name},US\n`) });
  await expect(sheet.getByText("Nothing new: it is all on your shelf already.")).toBeVisible();
});

test("a date remembered later is written right in the list", async ({ page }) => {
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /Bingers/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator("input[type=file]").setInputFiles({ name: "skoob.csv", mimeType: "text/csv", buffer: Buffer.from("Título;Autor;Status;Data de leitura\nTorto Arado;Itamar Vieira Junior;Lido;") });
  const list = sheet.getByText("Finished, no date · 1");
  await list.click();
  await sheet.getByLabel(/When did you finish\?/).fill("2019-05-04");
  await expect(list).toHaveCount(0);
});

test("the shelf stays under the search field until something is typed", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  const titles = page.getByRole("article");
  const before = await titles.count();
  await page.getByRole("button", { name: "Search here" }).click();
  await expect(titles).toHaveCount(before);
  await page.getByRole("searchbox", { name: "Search here" }).pressSequentially("zzzz");
  await expect(titles).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search here" }).fill("");
  await expect(titles).toHaveCount(before);
});

test("a slip of the finger still finds a title of yours", async ({ page }) => {
  await openSample(page);
  await goTo(page, "play", "playing");
  await page.getByRole("button", { name: "Search here" }).click();
  const field = page.getByRole("searchbox");
  await field.fill("metafor refantasio");
  await expect(row(page, "Metaphor: ReFantazio")).toBeVisible();
  await field.fill("metabolism");
  await expect(row(page, "Metaphor: ReFantazio")).toHaveCount(0);
});

test("a new title written wrong is looked for as it is written", async ({ page }) => {
  const asked = new Set<string>();
  await page.route("**/api/search?**", (r) => {
    const at = new URL(r.request().url()).searchParams;
    asked.add(at.get("q")!);
    return r.fulfill({ json: { hits: at.get("q") === "Interstellar" && at.get("category") === "movies" ? [hit("movie", "Interstellar", 2014)] : [] } });
  });
  await page.route("https://*.wikipedia.org/**", (r) => r.fulfill({ json: ["intersteler", ["Interstellar (film)", "Interstellar travel"], [], []] }));
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByRole("searchbox").fill("intersteler");
  await expect(page.getByRole("dialog").getByRole("listitem")).toContainText(/Interstellar/);
  expect([...asked]).toEqual(["intersteler", "Interstellar"]);
});
