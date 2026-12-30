import { choose, expect, goTo, openSample, row, test } from "./helpers";

test("a book on paper and as audio is one book, read in either", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  const book = row(page, "The Design of Everyday Things");
  await expect(book).toContainText("Physical + Audiobook");
  await choose(page, "Format", "Audiobook");
  await expect(book).toBeVisible();
  await book.getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await choose(page, "Reading it as", "Audiobook");
  await expect(sheet.getByRole("progressbar")).toHaveAttribute("aria-valuenow", /^(60|61)$/);
  await expect(sheet.getByText("Audiobook + Physical")).toBeVisible();
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("button", { name: "Remove Physical" }).click();
  await sheet.getByRole("button", { name: "Add another copy" }).click();
  await choose(page, "Format", "Ebook");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet.getByText("Audiobook + Ebook")).toBeVisible();
});

test("another edition of a book is a title of its own, and asks nothing the first one knew", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Piranesi").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("button", { name: "Another edition" }).click();
  await expect(sheet.getByRole("heading", { name: "Piranesi" })).toBeVisible();
  await expect(sheet.getByRole("textbox")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Later", exact: true }).click();
  await expect(row(page, "Piranesi")).toHaveCount(1);
  await goTo(page, "read", "want");
  await expect(row(page, "Piranesi")).toHaveCount(1);
  await expect(row(page, "Piranesi")).not.toContainText("168");
});

test("with a book on paper and on the Kindle, a quote says which page it means", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Piranesi").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Highlights" }).click();
  const place = sheet.getByText(/^p\. \d+/).first();
  await expect(place).not.toContainText("Physical");
  await sheet.getByRole("button", { name: "Progress" }).click();
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("button", { name: "Add another copy" }).click();
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await sheet.getByRole("button", { name: "Highlights" }).click();
  await expect(place).toContainText(/Physical|Ebook/);
});
