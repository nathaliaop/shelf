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
  await sheet.getByRole("button", { name: "Another copy" }).click();
  await choose(page, "Format", "Ebook");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet.getByText("Audiobook + Ebook")).toBeVisible();
});

test("a special edition is named, and shows in the book and in its readings", async ({ page }) => {
  await openSample(page);
  await goTo(page, "read", "reading");
  await row(page, "Piranesi").getByRole("heading").getByRole("button").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("option")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Another copy" }).click();
  await choose(page, "Format", "Physical");
  await sheet.getByRole("textbox", { name: "Edition" }).last().fill("Illustrated");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, "Piranesi")).toContainText("Physical + Physical (Illustrated)");
  await choose(page, "Reading it as", "Physical (Illustrated)");
  await sheet.getByRole("button", { name: "Readings" }).click();
  await expect(sheet.getByRole("listitem").last()).toContainText("Illustrated");
});
