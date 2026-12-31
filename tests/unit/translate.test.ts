import { afterEach, expect, it, vi } from "vitest";
import { translate } from "@/services/translate";

const ENGLISH = "The story of a man and the sea, in the words of the one who lived it.";
afterEach(() => vi.unstubAllGlobals());

it("leaves the text alone where the browser cannot translate", async () => {
  expect(await translate(ENGLISH, "pt")).toBe("");
});

it("translates only what is in the other language", async () => {
  const create = vi.fn(async () => ({ translate: async () => "A história" }));
  vi.stubGlobal("Translator", { availability: async () => "available", create });
  expect(await translate("A história de um homem e do mar, com as palavras de quem não voltou.", "pt")).toBe("");
  expect(create).not.toHaveBeenCalled();
  expect(await translate(ENGLISH, "pt")).toBe("A história");
  expect(create).toHaveBeenCalledWith({ sourceLanguage: "en", targetLanguage: "pt" });
});
