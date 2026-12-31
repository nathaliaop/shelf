/** The older, ten digit form of an ISBN, which is how the shop files its pictures. Only those that start with 978 have one. */
export function isbn10(isbn: string): string | null {
  if (isbn.length === 10) return isbn.toUpperCase();
  if (isbn.length !== 13 || !isbn.startsWith("978")) return null;
  const nine = isbn.slice(3, 12);
  const sum = [...nine].reduce((all, digit, i) => all + Number(digit) * (10 - i), 0);
  const check = (11 - (sum % 11)) % 11;
  return nine + (check === 10 ? "X" : check);
}

/** Smaller than this is the empty dot sent in place of a missing cover. */
const TINY = 1000;
async function isPicture(url: string): Promise<boolean> {
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) }).catch(() => null);
  if (!response?.ok || !response.headers.get("content-type")?.startsWith("image/")) return false;
  return (await response.arrayBuffer()).byteLength > TINY;
}

/** The cover of one exact edition. The shop knows many more Brazilian ones than Open Library. */
export async function isbnCover(isbn: string): Promise<string | null> {
  const ten = isbn10(isbn);
  if (ten) {
    const url = `https://images-na.ssl-images-amazon.com/images/P/${ten}.01.LZZZZZZZ.jpg`;
    if (await isPicture(url)) return url;
  }
  if (/^B/.test(isbn)) return null;
  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
  return (await isPicture(`${url}?default=false`)) ? url : null;
}
