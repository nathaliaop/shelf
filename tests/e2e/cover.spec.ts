import { saved, choose, expect, goTo, openSample, row, test } from "./helpers";

test("a course typed by hand can have a cover from the device", async ({ page }) => {
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: [] } }));
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByRole("searchbox").fill("Watercolour basics");
  await page.getByRole("button", { name: "Course", exact: true }).click();
  const cover = page.getByRole("group", { name: "Cover" });
  const file = cover.locator("input[type=file]");
  await file.setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not a photo") });
  await expect(page.getByRole("alert").filter({ hasText: "not a photo" })).toBeVisible();
  await expect(cover.locator("img")).toHaveCount(0);
  await file.setInputFiles("public/icon-512.png");
  await expect(cover.locator("img")).toHaveAttribute("src", /^data:image\/jpeg/);
  await page.getByRole("button", { name: "Module", exact: true }).click();
  await page.keyboard.type("Basics");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "L1" }).fill("Brushes");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "L2" })).toBeFocused();
  // With modules, a lesson is added from the module it belongs to.
  await expect(page.getByRole("button", { name: "Lesson", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Module", exact: true }).click();
  await page.keyboard.type("Colour");
  await page.getByRole("button", { name: "Add a lesson to Basics" }).click();
  await page.keyboard.type("Paper");
  await page.getByRole("button", { name: "Watching", exact: true }).click();
  await page.reload();
  await saved(page, "data:image/jpeg");
  await goTo(page, "watch", "next");
  await choose(page, "Up Next", /Courses/);
  await row(page, "Watercolour basics").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Basics", exact: true })).toBeVisible();
  await sheet.getByRole("checkbox", { name: "Brushes" }).check({ force: true });
  await sheet.getByRole("button", { name: "Add a lesson to Colour" }).click();
  await page.keyboard.type("Red");
  await page.keyboard.press("Enter");
  await sheet.getByRole("button", { name: "Add a lesson to Basics" }).click();
  await page.keyboard.type("Skies");
  await page.keyboard.press("Enter");
  await expect(sheet.getByRole("listitem")).toHaveText([/Basics/, "Brushes", "L2", "Paper", /Skies/, /Colour/, "Red"]);
  await expect(sheet.getByRole("checkbox", { name: "Brushes" })).toBeChecked();
});

test("a book can have the cover of any of its editions, chosen while adding it", async ({ page }) => {
  const book = { source: "openlibrary", externalId: "/works/OL1W", kind: "book_fiction", title: "The Name of the Wind", subtitle: "", creator: "Patrick Rothfuss", year: 2007, coverUrl: null };
  const cover = (id: number, edition: string, year: number) => ({ url: `https://covers.openlibrary.org/b/id/${id}-L.jpg`, edition, year });
  await page.route("https://covers.openlibrary.org/**", (r) => r.fulfill({ path: "public/icon-192.png" }));
  await page.route("**/api/search?**", (r) => r.fulfill({ json: { hits: r.request().url().includes("category=books") ? [book] : [] } }));
  await page.route("**/api/details?**", (r) => r.fulfill({ json: { country: "US", episodes: [] } }));
  await page.route("**/api/covers?**", (r) => r.fulfill({ json: { covers: [cover(1, "", 2007), cover(2, "Tenth Anniversary", 2017)] } }));
  await openSample(page);
  await page.getByRole("button", { name: "+ Add" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill("name of the wind");
  await sheet.getByRole("listitem").getByRole("button").click();
  await sheet.getByRole("button", { name: "Choose a cover" }).click();
  await sheet.getByRole("button", { name: "Tenth Anniversary, 2017" }).click();
  await expect(sheet.getByRole("group", { name: "Cover" }).locator("img")).toHaveAttribute("src", /\/2-L/);
  await sheet.getByRole("button", { name: "Later", exact: true }).click();
  await goTo(page, "read", "want");
  await expect(row(page, "The Name of the Wind").locator("img")).toHaveAttribute("src", /\/2-L/);
});

test("a cover chosen for a book already on the shelf is kept at once, with nothing to save", async ({ page }) => {
  await page.route("**/api/covers?**", (r) => r.fulfill({ json: { covers: [] } }));
  await openSample(page);
  await goTo(page, "read", "reading");
  await page.getByRole("article").first().getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("group", { name: "Cover" }).locator("input[type=file]").setInputFiles("public/icon-512.png");
  await expect(sheet.getByRole("group", { name: "Cover" }).locator("img")).toHaveAttribute("src", /^data:image\/jpeg/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("article").first().locator("img").first()).toHaveAttribute("src", /^data:image\/jpeg/);
  await saved(page, "data:image/jpeg");
});
