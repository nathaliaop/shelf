import { categoryOf } from "@/domain/kinds";
import type { Library } from "@/domain/types";

/** 96 px app icon attached inline (cid:shelf-icon) so mail clients show it without asking to load remote images. */
export const SHELF_ICON = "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";

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";
const MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";

const dateStamp = (locale: string, day: string): string =>
  new Date(`${day}T12:00:00Z`)
    .toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .replace(/\./g, "")
    .toUpperCase();

export function countsOf(library: Library) {
  let read = 0;
  let series = 0;
  let movies = 0;
  let games = 0;
  let quotes = 0;
  for (const item of library.items) {
    const cat = categoryOf(item);
    if (cat === "books" || cat === "manga") read += 1;
    else if (cat === "tv" || cat === "anime") series += 1;
    else if (cat === "movies") movies += 1;
    else if (cat === "games") games += 1;
    quotes += item.highlights?.length ?? 0;
  }
  return { total: library.items.length, read, series, movies, games, quotes };
}

/** File-folder tabs + Polaroid collage wall styled HTML + plain-text fallback for the weekly backup email. */
export function backupMailOf(library: Library, day: string, pt: boolean): { html: string; text: string } {
  const n = countsOf(library);
  const locale = pt ? "pt-BR" : "en-US";
  const word = (v: number, en: [string, string], br: [string, string]) => (pt ? br : en)[v === 1 ? 0 : 1];
  const watchTotal = n.movies + n.series;
  const watchSub = pt
    ? `${n.movies.toLocaleString(locale)} ${word(n.movies, ["movie", "movies"], ["filme", "filmes"])} · ${n.series.toLocaleString(locale)} ${word(n.series, ["show", "shows"], ["série", "séries"])}`
    : `${n.movies.toLocaleString(locale)} ${word(n.movies, ["movie", "movies"], ["filme", "filmes"])} · ${n.series.toLocaleString(locale)} ${word(n.series, ["show", "shows"], ["série", "séries"])}`;

  const say = pt
    ? {
        tabs: ["LER", "ASSISTIR", "JOGAR", "CITAÇÕES"],
        total: `${n.total.toLocaleString(locale)} ${word(n.total, ["title", "titles"], ["título", "títulos"])} no diário`,
        title: "Seu backup está em anexo",
        sub: "Todo o seu diário, citações e ajustes num único arquivo.",
        books: "livros e mangás",
        watch: "filmes e séries",
        games: "jogos",
        quotes: "citações",
        quotesSub: "guardadas no diário",
        backPrefix: "Para restaurar:",
        backPath: "shelf → Ajustes → Carregar uma cópia",
      }
    : {
        tabs: ["READ", "WATCH", "PLAY", "QUOTES"],
        total: `${n.total.toLocaleString(locale)} ${word(n.total, ["title", "titles"], ["título", "títulos"])} in the diary`,
        title: "Your backup is attached",
        sub: "Your whole diary, quotes and settings in one file.",
        books: "books & manga",
        watch: "movies & shows",
        games: "games",
        quotes: "quotes",
        quotesSub: "saved in the diary",
        backPrefix: "To restore:",
        backPath: "shelf → Settings → Load a backup",
      };

  const polaroid = (val: number, lbl: string, sub: string, tape: string, light: string) =>
    `<td width="50%" style="padding:8px;" valign="top">` +
    `<div style="text-align:center;margin-bottom:-8px;position:relative;z-index:2;">` +
    `<span style="display:inline-block;width:62px;height:14px;background-color:${tape};background-image:repeating-linear-gradient(45deg,${tape} 0px,${tape} 6px,${light} 6px,${light} 9px);border-radius:1px;"></span>` +
    `</div>` +
    `<div style="background-color:#FFFFFF;border:1px solid #DDE4F0;border-radius:3px;padding:18px 10px 15px;text-align:center;box-shadow:0 3px 9px rgba(28,33,56,0.07);">` +
    `<div style="font-family:${SERIF};font-size:28px;line-height:30px;font-weight:700;color:#1C2138;">${val.toLocaleString(locale)}</div>` +
    `<div style="margin-top:4px;font-size:13px;font-weight:600;color:#4B5472;">${lbl}</div>` +
    (sub ? `<div style="margin-top:2px;font-size:11px;color:#868FA8;">${sub}</div>` : "") +
    `</div></td>`;

  const html = `<!DOCTYPE html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:26px 12px;background-color:#EAE3D5;font-family:${SANS};color:#1C2138;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:468px;margin:0 auto;border-collapse:collapse;">
  <tr><td style="padding:0 14px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:5px 0;">
      <tr>
        <td width="25%" style="background-color:#7FB7BE;border-radius:8px 8px 0 0;padding:7px 4px 6px;text-align:center;font-family:${MONO};font-size:10px;font-weight:700;color:#143B40;letter-spacing:0.4px;">${say.tabs[0]}</td>
        <td width="25%" style="background-color:#E79BB8;border-radius:8px 8px 0 0;padding:7px 4px 6px;text-align:center;font-family:${MONO};font-size:10px;font-weight:700;color:#5A1B35;letter-spacing:0.4px;">${say.tabs[1]}</td>
        <td width="25%" style="background-color:#9ED6A0;border-radius:8px 8px 0 0;padding:7px 4px 6px;text-align:center;font-family:${MONO};font-size:10px;font-weight:700;color:#184520;letter-spacing:0.4px;">${say.tabs[2]}</td>
        <td width="25%" style="background-color:#FFD95C;border-radius:8px 8px 0 0;padding:7px 4px 6px;text-align:center;font-family:${MONO};font-size:10px;font-weight:700;color:#5E460B;letter-spacing:0.4px;">${say.tabs[3]}</td>
      </tr>
    </table>
  </td></tr>
  <tr><td style="background-color:#FFFDF9;background-image:linear-gradient(#ECE6DA 1px,transparent 1px),linear-gradient(90deg,#ECE6DA 1px,transparent 1px);background-size:22px 22px;border:1px solid #D9D0BE;border-radius:10px;padding:24px 18px 20px;box-shadow:0 6px 18px rgba(28,33,56,0.10);">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:0 8px 14px;">
      <tr>
        <td width="42" valign="middle"><img src="cid:shelf-icon" alt="shelf" width="38" height="38" style="display:block;width:38px;height:38px;border-radius:9px;"></td>
        <td valign="middle" style="padding-left:10px;">
          <div style="font-family:${SERIF};font-size:23px;line-height:24px;font-weight:700;color:#1C2138;">shelf</div>
          <div style="font-size:12px;color:#6E7591;margin-top:2px;">${say.total}</div>
        </td>
        <td align="right" valign="middle">
          <span style="display:inline-block;border:1.5px solid #1C2138;border-radius:4px;padding:4px 8px;font-family:${MONO};font-size:11px;font-weight:700;color:#1C2138;">${dateStamp(locale, day)}</span>
        </td>
      </tr>
    </table>
    <div style="padding:4px 8px 14px;">
      <div style="font-family:${SERIF};font-size:21px;line-height:26px;font-weight:700;color:#1C2138;">${say.title}</div>
      <p style="margin:5px 0 0;font-size:14px;line-height:20px;color:#4C5574;">${say.sub}</p>
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">
      <tr>
        ${polaroid(n.read, say.books, "", "#7FB7BE", "#C6E3E6")}
        ${polaroid(watchTotal, say.watch, watchSub, "#E79BB8", "#F5D0DF")}
      </tr>
      <tr>
        ${polaroid(n.games, say.games, "", "#9ED6A0", "#D3EED4")}
        ${polaroid(n.quotes, say.quotes, say.quotesSub, "#FFD95C", "#FFF0BA")}
      </tr>
    </table>
    <div style="margin:16px 8px 0;padding-top:14px;border-top:1px dashed #D8CFC0;font-size:13px;line-height:19px;color:#5B6482;">
      ${say.backPrefix} <strong style="color:#1C2138;font-weight:600;">${say.backPath}</strong>
    </div>
  </td></tr>
</table>
</body></html>`;

  const text = `${say.title}\n\n${say.sub} (${say.total}).\n\n${say.backPrefix} ${say.backPath}`;
  return { html, text };
}
