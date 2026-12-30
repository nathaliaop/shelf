import { expect, goTo, openSample, row, saved, test } from "./helpers";

test("a quote is just the quote until it is tapped, and KOReader's can be changed too", async ({ page }) => {
  await openSample(page);
  await expect(page.getByRole("button", { name: "Quotes" })).toHaveCount(0);
  await goTo(page, "read", "done");
  await row(page, "Four Thousand Weeks").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Highlights" }).click();
  await expect(sheet.getByText("Parkinson’s law")).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  await sheet.getByText("Productivity is a trap.").click();
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByLabel("Quote", { exact: true }).fill("Productivity is a trap!");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByText("Productivity is a trap!")).toBeVisible();
  // Too few to need a search.
  await expect(sheet.getByRole("searchbox")).toHaveCount(0);
});

test("what was marked to look up waits on Read, and is ticked there or in the book", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  const note = page.getByRole("button", { name: /^To look up · \d+$/ });
  await note.click();
  const sheet = page.getByRole("dialog", { name: "To look up" });
  await expect(sheet.getByRole("link", { name: "Search the web for Parkinson’s law" })).toHaveAttribute("href", /google\.com\/search\?q=Parkinson/);
  for (const box of await sheet.getByRole("checkbox").all()) await expect(box).not.toBeChecked();
  while (await sheet.getByRole("checkbox", { checked: false }).count()) await sheet.getByRole("checkbox", { checked: false }).first().click();
  await expect(sheet.getByText("All looked up.")).toBeVisible();
  await sheet.getByText(/^Done \(\d+\)$/).click();
  await sheet.getByRole("button", { name: "Four Thousand Weeks" }).click();
  const book = page.getByRole("dialog");
  await book.getByRole("button", { name: "Look up" }).click();
  await book.getByRole("checkbox", { name: "Done" }).click();
  await expect(book.getByRole("checkbox", { name: "Done" })).not.toBeChecked();
  await book.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "To look up · 1" })).toBeVisible();
});

test("a book with many quotes has a search, which ignores accents", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Designing Data-Intensive Applications").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Highlights" }).click();
  for (const text of ["One", "Two", "Three", "Four", "Five", "At the café"]) {
    await sheet.getByRole("button", { name: "Write a quote" }).click();
    await sheet.getByLabel("Quote", { exact: true }).fill(text);
    await sheet.getByRole("button", { name: "Save" }).click();
  }
  await sheet.getByRole("searchbox").fill("CAFE");
  await expect(sheet.locator("mark")).toHaveText(["café"]);
  await sheet.getByRole("searchbox").fill("zebra");
  await expect(sheet.getByText("No quote has these words.")).toBeVisible();
});

test("a quote from a paper book is typed, corrected, starred and removed", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Designing Data-Intensive Applications").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Highlights" }).click();
  await sheet.getByRole("button", { name: "Write a quote" }).click();
  await sheet.getByLabel("Quote", { exact: true }).fill("Typed by hnd");
  await sheet.getByLabel("Page").fill("12");
  await sheet.getByLabel("Chapter").fill("Replication");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByRole("heading", { name: "Replication" })).toBeVisible();
  await sheet.getByText("Typed by hnd").click();
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByLabel("Quote", { exact: true }).fill("Typed by hand");
  await sheet.getByRole("button", { name: "Save" }).click();
  await sheet.getByRole("button", { name: "Favourite quote of this book" }).click();
  await saved(page, "Typed by hand");
  await sheet.getByRole("button", { name: "Progress" }).click();
  await expect(sheet.getByText("“Typed by hand”")).toBeVisible();
  await sheet.getByRole("button", { name: "Highlights" }).click();
  await sheet.getByRole("article").getByText("Typed by hand").click();
  await sheet.getByRole("button", { name: "Remove", exact: true }).click();
  await sheet.getByRole("button", { name: "Yes, remove" }).click();
  await expect(sheet.getByText("Nothing kept from this one yet.")).toBeVisible();
});

test("a book KOReader follows asks for nothing", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  const book = row(page, "コンビニ人間");
  await expect(book).toContainText("52%");
  await expect(book.getByRole("button", { name: "I am at…" })).toHaveCount(0);
  await book.getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("KOReader keeps your place and your reading time.")).toBeVisible();
  await expect(sheet.getByLabel("Percent read")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Readings" }).click();
  // Dates and time write themselves. Only the note is yours.
  await sheet.getByRole("listitem").getByRole("button", { name: "Notes" }).click();
  await expect(sheet.getByRole("listitem").locator("input, textarea")).toHaveCount(1);
});

test("a quote from an audiobook says when it was heard, not a page", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "done");
  await row(page, "Braiding Sweetgrass").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Highlights" }).click();
  await sheet.getByRole("button", { name: "Write a quote" }).click();
  await expect(sheet.getByLabel("Page")).toHaveCount(0);
  await sheet.getByLabel("Quote", { exact: true }).fill("Heard on a walk");
  await sheet.getByLabel("Time in the audiobook, h").fill("2");
  await sheet.getByLabel("Time in the audiobook, min").fill("5");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByRole("article").filter({ hasText: "Heard on a walk" })).toContainText("2h 5m");
});
