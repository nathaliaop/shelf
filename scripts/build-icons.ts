import { readFile } from "node:fs/promises";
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
await browser.close();
