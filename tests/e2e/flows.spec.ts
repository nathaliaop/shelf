import type { Page } from "@playwright/test";
import { choose, expect, goTo, nav, openSample, row, saved, tab, test } from "./helpers";

const readTo = async (page: Page, title: string, to: string): Promise<void> => {
  await row(page, title).getByRole("button", { name: "I am on page…" }).click();
  await row(page, title).getByLabel("Now on page").fill(to);
  await page.keyboard.press("Enter");
};

test("start a diary, add a book by hand, read, take it back and reload", async ({ page }) => {
  await page.route("**/api/search?**", (r) => r.fulfill({ status: 503, json: { error: "needs_key", service: "Open Library" } }));
  await page.goto("/");
  await page.getByRole("button", { name: "Start my own diary" }).click();
  await page.getByLabel("Search for a title").fill("Kindred");
  await expect(page.getByText(/Open Library is not set up/)).toBeVisible();
  await page.getByRole("button", { name: "Book", exact: true }).click();
  await page.getByLabel("Total pages").fill("264");
  await page.getByRole("button", { name: "Reading", exact: true }).click();
  await nav(page, "Read");
  await readTo(page, "Kindred", "15");
  await expect(row(page, "Kindred")).toContainText("15/264 p");
  await row(page, "Kindred").getByRole("heading").getByRole("button").click();
  await page.getByLabel("Page", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(row(page, "Kindred")).toContainText("Physical · 264 p");
  await expect(row(page, "Kindred")).not.toContainText("0/264");
  await readTo(page, "Kindred", "15");
  await page.waitForTimeout(300);
  await page.reload();
  await expect(row(page, "Kindred")).toContainText("15/264 p");
  await readTo(page, "Kindred", "264");
  // The end asks what you thought of it. The date writes itself.
  const done = page.getByRole("dialog", { name: "Finished Kindred!" });
  await done.getByLabel("Notes").fill("Read it in one go.");
  await expect(done.getByRole("textbox")).toHaveCount(1);
  await done.getByRole("button", { name: "Save", exact: true }).click();
  await saved(page, "Read it in one go.");
  await goTo(page, "read", "done");
  await expect(row(page, "Kindred")).toContainText("finished");
});

test("a search result brings its episodes along", async ({ page }) => {
  const hit = { source: "tmdb", externalId: "1", kind: "tv", title: "Station Eleven", subtitle: "", creator: "", year: 2022, coverUrl: null };
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: r.request().url().includes("category=tv") ? [hit] : [] } }));
  await page.route("**/api/details?**", (r) =>
    r.fulfill({ json: { creator: "Patrick Somerville", episodes: [1, 2].map((number) => ({ id: `s1e${number}`, season: 1, number, title: `Part ${number}`, mins: 40, airDate: "2022-09-21" })) } }),
  );
  await openSample(page);
  await nav(page, "Watch");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Search for a title").fill("Station Eleven");
  await page.getByRole("dialog").getByRole("listitem").getByRole("button", { name: /Station Eleven/ }).click();
  await page.getByRole("button", { name: "Watching", exact: true }).click();
  await row(page, "Station Eleven").getByRole("button", { name: "S1 E01" }).click();
  await row(page, "Station Eleven").getByRole("button", { name: "S1 E02" }).click();
  await expect(row(page, "Station Eleven")).toHaveCount(0);
  await tab(page, "TV");
  await expect(row(page, "Station Eleven")).toContainText("finished");
});

test("numbers in Stats open what they count", async ({ page }) => {
  await openSample(page);
  await tab(page, "Stats");
  await page.getByRole("region", { name: "Movies" }).getByRole("button", { name: /^Theater/ }).click();
  await expect(page.getByRole("button", { name: "Only Movie and Anime movie · seen in a theater" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(4);
});

test("Stats shows where titles come from, and opens them", async ({ page }) => {
  await openSample(page);
  await tab(page, "Stats");
  const card = page.getByRole("region", { name: "Where they come from" });
  await card.getByRole("listitem").filter({ hasText: "Movies" }).getByRole("button", { name: /^Brazil/ }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText("Ainda Estou Aqui");
});

test("log a rewatch at the cinema with company", async ({ page }) => {
  await openSample(page);
  await nav(page, "Watch");
  await tab(page, "Movies");
  await row(page, "Perfect Days").getByRole("button", { name: "Perfect Days", exact: true }).click();
  await page.getByRole("button", { name: "Log another viewing" }).click();
  await choose(page, "Where", "Theater");
  await page.getByLabel("Which theater").fill("Cine Belas Artes");
  await page.getByLabel("With").fill("Bia, Lucas");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(row(page, "Perfect Days")).toContainText("Theater · Cine Belas Artes");
  await expect(row(page, "Perfect Days")).toContainText("with Bia, Lucas");
});

test("roll the year over", async ({ page }) => {
  await openSample(page);
  await tab(page, "Plan");
  await page.getByRole("button", { name: "Roll over" }).click();
  const sheet = page.getByRole("dialog");
  const first = (await sheet.getByRole("listitem").first().locator("strong").textContent()) ?? "";
  await sheet.getByRole("button", { name: "Roll over" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^${first}.*moved to 2027`) })).toBeVisible();
  await expect(page.getByRole("button", { name: "Roll over" })).toHaveCount(0);
  await choose(page, "Year", "2027");
  await expect(page.getByRole("button", { name: new RegExp(`^${first}.*from 2026`) })).toBeVisible();
});

test("a Switch file brings its games in at once", async ({ page }) => {
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Switch 1 play time" }).click();
  const log = { users: [{ titles: [{ id: "01", name: "Untitled Goose Game", summary: { playtime: 7200, lastPlayed: 1_770_000_000 } }] }] };
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "log.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(log)) });
  await expect(row(page, "Untitled Goose Game")).toContainText("2h");
});

test("a code scanned from the Switch brings every game in, even on a new phone", async ({ page }) => {
  // Drawn by switch/test/draw.c: two games, the second one Super Mario Odyssey.
  await page.goto("/#switch=06C18M0014ND01J04U1K70000002H.0PC04V1K8EDG");
  await expect(page).toHaveURL(/#play-finished$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const mario = row(page, "Super Mario Odyssey");
  await expect(mario).toContainText("Nov 15, 2023");
  await expect(mario).toContainText("17h");
  await mario.getByRole("button", { name: "Still playing" }).click();
  await tab(page, "Playing");
  await expect(mario).toContainText("17h");
  // An hour, years ago, is not a finished game.
  await tab(page, "Backlog");
  const zelda = page.getByRole("article").filter({ hasText: "Breath of the Wild" });
  await expect(page.getByRole("heading", { name: "Dropped" })).toBeVisible();
  await zelda.getByRole("button", { name: "I finished it" }).click();
  await tab(page, "Finished");
  await expect(zelda).toContainText("2023");
  // The same code again has nothing to add.
  await page.evaluate(() => void (window.location.hash = "switch=06C18M0014ND01J04U1K70000002H.0PC04V1K8EDG"));
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Nothing new");
});

test("the camera in shelf reads the code from the Switch and skips others", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = ["https://example.com", "SHELF:06C", "SHELF:06C18M0014ND01J04U1K70000002H.0PC04V1K8EDG"];
    class BarcodeDetector {
      static getSupportedFormats = async () => ["qr_code"];
      detect = async () => [{ rawValue: seen.shift() ?? "" }];
    }
    const stream = (): MediaStream => {
      const canvas = document.createElement("canvas");
      canvas.getContext("2d")?.fillRect(0, 0, 9, 9);
      const made = canvas.captureStream(10);
      Object.assign(window, { cameraStream: made });
      return made;
    };
    Object.assign(window, { BarcodeDetector });
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => stream() } });
  });
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Switch 1 play time" }).click();
  await page.getByRole("button", { name: "Scan the code" }).click();
  await expect(row(page, "Super Mario Odyssey")).toContainText("17h");
  await expect(page.getByLabel("What the camera sees")).toHaveCount(0);
  // The camera's light goes off as soon as the code is in.
  expect(await page.evaluate(() => (window as unknown as { cameraStream: MediaStream }).cameraStream.getTracks().map((x) => x.readyState))).toEqual(["ended"]);
});

test("a camera that is not allowed says so, and pasting still works", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { BarcodeDetector: { getSupportedFormats: async () => ["qr_code"] } });
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => Promise.reject(new DOMException("no", "NotAllowedError")) } });
  });
  await openSample(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Switch 1 play time" }).click();
  await page.getByRole("button", { name: "Scan the code" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "camera" })).toBeVisible();
  await page.getByLabel("Or paste the text of the code").fill("SHELF:06C18M0014ND01J04U1K70000002H.0PC04V1K8EDG");
  await expect(row(page, "Super Mario Odyssey")).toContainText("17h");
});

test("the months chart gives reading, watching and playing their own colours", async ({ page }) => {
  await openSample(page);
  const chart = page.getByRole("region", { name: "hours each month" });
  const december = chart.getByRole("button", { name: /^Dec: .*Read .*h · Watch .*h · Play .*h/ });
  const inks = (): Promise<string[]> => december.evaluate((b) => [...b.querySelectorAll("[style*=flex-grow]")].map((e) => getComputedStyle(e).backgroundImage));
  expect(new Set(await inks()).size).toBe(3);
  const [, , play] = await inks();
  await chart.getByRole("button", { name: "Play", exact: true }).click();
  await expect(chart.getByText(/Read .*Watch/)).toHaveCount(0);
  await expect.poll(async () => (await chart.getByRole("button", { name: /^Dec:/ }).evaluate((b) => [...b.querySelectorAll("[style*=flex-grow]")].map((e) => getComputedStyle(e).backgroundImage)))).toEqual([play]);
});

test("a Kindle book asks for a percentage and an audiobook for a time", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "done");
  const kindle = row(page, "Klara and the Sun");
  await kindle.getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await choose(page, "Format", "Ebook");
  await sheet.getByRole("button", { name: "Save" }).click();
  await sheet.getByRole("button", { name: "Read it again" }).click();
  await page.keyboard.press("Escape");
  await goTo(page, "read", "reading");
  await kindle.getByRole("button", { name: "I am at…" }).click();
  await kindle.getByLabel("Percent read").fill("63");
  await page.keyboard.press("Enter");
  await expect(kindle).toContainText("63%");
  const audio = row(page, "Project Hail Mary");
  await goTo(page, "read", "want");
  await audio.getByRole("button", { name: "Start reading" }).click();
  await goTo(page, "read", "reading");
  await audio.getByRole("button", { name: "I am at…" }).click();
  await audio.getByLabel("Where you are, h").fill("6");
  await choose(page, "Counted as", "left");
  await audio.getByRole("button", { name: "Save" }).click();
  await expect(audio).toContainText("10h 10m of 16h 10m");
});

test("a movie that is not out yet waits with its date", async ({ page }) => {
  await openSample(page);
  await goTo(page, "watch", "movies");
  await choose(page, "Movies", /^Premieres/);
  const batman = row(page, "The Batman: Part II");
  await expect(batman).toContainText("out Oct 1, 2027");
  await expect(batman.getByRole("button", { name: "Watched it" })).toHaveCount(0);
});

test("a page left open since an earlier build opens again as it is now, once", async ({ page }) => {
  await page.clock.install();
  await page.route("**/api/build", (r) => r.fulfill({ json: { build: "newer" } }));
  await openSample(page);
  let opened = 0;
  page.on("load", () => void opened++);
  const comeBack = async (): Promise<void> => {
    await page.clock.fastForward(6 * 60 * 1000);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  };
  await comeBack();
  await expect.poll(() => opened).toBe(1);
  await expect(page.getByRole("navigation")).toBeVisible();
  await Promise.all([page.waitForResponse("**/api/build"), comeBack()]);
  await page.waitForTimeout(300);
  expect(opened).toBe(1);
});

test("movies about to come out are offered, and wait among yours once picked", async ({ page }) => {
  const date = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const hit = { source: "tmdb", externalId: "77", kind: "movie", title: "The Far Shore", subtitle: "", creator: "", year: 2027, coverUrl: null };
  await page.route("**/api/coming?**", (r) => r.fulfill({ json: { movies: [{ hit, date }] } }));
  await openSample(page);
  await goTo(page, "watch");
  await goTo(page, "watch", "movies");
  await choose(page, "Movies", /^Premieres/);
  await page.getByRole("button", { name: /The Far Shore/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Later", exact: true }).click();
  await goTo(page, "watch", "movies");
  await choose(page, "Movies", /^Premieres/);
  await expect(row(page, "The Far Shore")).toContainText(/out in/i);
  await expect(page.getByRole("button", { name: /The Far Shore/ })).toHaveCount(await row(page, "The Far Shore").getByRole("button", { name: /The Far Shore/ }).count());
});

test("the search opens where its button is, and the page under it stays put", async ({ page }) => {
  await openSample(page);
  await goTo(page, "watch");
  await expect(row(page, "Severance")).toBeVisible();
  const wide = page.viewportSize()!.width > 860;
  const button = (await page.getByRole("button", { name: "Search here" }).boundingBox())!;
  const before = (await row(page, "Severance").boundingBox())!;
  await page.getByRole("button", { name: "Search here" }).click();
  await expect(page.getByRole("searchbox")).toBeFocused();
  if (!wide) return;
  const field = (await page.getByRole("searchbox").locator("..").boundingBox())!;
  expect([field.y, field.x + field.width]).toEqual([button.y, button.x + button.width]);
  expect((await row(page, "Severance").boundingBox())!.y).toBe(before.y);
});
