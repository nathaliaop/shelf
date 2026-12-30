import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

/** Draws the PNG icons from public/icon.svg. Run after changing the SVG. */
const svg = await readFile("public/icon.svg", "utf8");
// Maskable icons are cut to a circle by the phone, so theirs has square corners and more air.
const maskable = svg.replace('rx="21"', "").replace("scale(1.14)", "scale(1)");

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, source] of [
  ["icon-192", 192, svg],
  ["icon-512", 512, svg],
  ["icon-maskable-512", 512, maskable],
] as const) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`);
  await page.screenshot({ path: `public/${name}.png`, omitBackground: true });
}

// favicon.ico, for whoever asks for it by name, as Vercel does. A list of PNGs: a header, 16 bytes about each, then the images.
const small: Buffer[] = [];
await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
for (const size of [16, 32, 48]) {
  await page.setViewportSize({ width: size, height: size });
  small.push(await page.screenshot({ omitBackground: true }));
}
const header = Buffer.alloc(6 + 16 * small.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(small.length, 4);
let offset = header.length;
small.forEach((png, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8([16, 32, 48][i]!, at);
  header.writeUInt8([16, 32, 48][i]!, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(png.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += png.length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([header, ...small]));
await browser.close();
