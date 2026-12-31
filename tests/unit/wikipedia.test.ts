import { expect, it } from "vitest";
import { isWrittenIn } from "@/domain/text";
import { articleFor } from "@/services/wikipedia";

const book = { kind: "book", title: "Laranja Mecânica", author: "Anthony Burgess" } as const;
const film = { title: "Laranja Mecânica", extract: "Laranja Mecânica é um filme de 1971, adaptado do romance de Anthony Burgess." };
const novel = { title: "Laranja Mecânica (livro)", extract: "Laranja Mecânica é um romance distópico de Anthony Burgess, de 1962." };

it("takes the article of the book, not of the film or of a namesake", () => {
  expect(articleFor([film, novel], book)).toBe(novel.extract);
  expect(articleFor([film], book)).toBe("");
  expect(articleFor([{ ...novel, extract: "É um romance de outra pessoa." }], book)).toBe("");
  expect(articleFor([{ title: "Anthony Burgess", extract: "Escritor do romance Laranja Mecânica." }], book)).toBe("");
});

it("takes the article of a game only if it is about a game", () => {
  const sought = { kind: "game", title: "Astro Bot", author: "" } as const;
  expect(articleFor([{ title: "Astro Bot", extract: "Astro Bot é um jogo eletrônico de plataforma de 2024." }], sought)).toContain("plataforma");
  expect(articleFor([{ title: "Astro Bot", extract: "Astro Bot é uma empresa." }], sought)).toBe("");
});

it("tells Portuguese from English and from others", () => {
  expect(isWrittenIn("Bibiana e Belonísia são filhas de trabalhadores de uma fazenda no sertão da Bahia.", "pt")).toBe(true);
  expect(isWrittenIn("The story of an old man and the sea, with his boat.", "pt")).toBe(false);
  expect(isWrittenIn("The story of an old man and the sea, with his boat.", "en")).toBe(true);
  expect(isWrittenIn("", "pt")).toBe(false);
});
