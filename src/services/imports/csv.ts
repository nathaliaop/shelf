import { plain } from "@/domain/text";

export type Row = Record<string, string>;

/** "Data de Leitura" and "date-read" become data_de_leitura and date_read, so each app may write its columns its own way. */
const columnName = (text: string): string => plain(text.trim()).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

function cells(text: string, separator: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = (): void => {
    row.push(cell);
    if (row.some((c) => c.trim())) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator) {
      row.push(cell);
      cell = "";
    } else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  endRow();
  return rows;
}

/** Some exports leave a sign spelled out: "Simon \u0026 Schuster". */
export const signs = (text: string): string => text.replace(/\\u([0-9a-f]{4})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)));

/** Spreadsheets saved in Portuguese split columns with semicolons. */
export function parseCsv(text: string): Row[] {
  const clean = text.replace(/^\uFEFF/, "");
  const first = clean.split("\n", 1)[0] ?? "";
  const separator = [",", ";", "\t"].reduce((best, s) => (first.split(s).length > first.split(best).length ? s : best));
  const [head = [], ...body] = cells(clean, separator);
  const names = head.map(columnName);
  return body.map((row) => Object.fromEntries(names.map((name, i) => [name, signs(row[i] ?? "").trim()])));
}
