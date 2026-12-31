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
