import { choose, expect, goTo, nav, openSample, row, test } from "./helpers";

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
  await expect(sheet.getByRole("group", { name: "About this title" }).getByRole("button")).toHaveText(["Overview", "Achievements"]);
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
  await expect(sheet.getByText("0 of 1 played")).toBeVisible();
  // Still open, to pick the next one.
  await expect(sheet.getByRole("button", { name: "Steampunk", exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Magic", exact: true }).click();
  await expect(sheet.getByText("1 of 1 played")).toBeVisible();
  await sheet.getByText("2 others in the store").click();
  await expect(sheet.getByRole("button", { name: "Steampunk", exact: true })).toBeHidden();
  await sheet.getByText("2 others in the store").click();
  await expect(sheet.getByRole("button", { name: "Steampunk", exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "I do not have Magic" }).click();
  await expect(sheet.getByText("Tap the ones you have.")).toBeVisible();
});
