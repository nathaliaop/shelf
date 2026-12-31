import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

/** Draws every icon from public/icon.svg, the one inside the Switch app too. Run after changing the SVG. */
const svg = await readFile("public/icon.svg", "utf8");
// Maskable icons are cut to a circle by the phone, so theirs has square corners and more air.
const maskable = svg.replaceAll('rx="21"', "").replace("scale(1.14)", "scale(1)");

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

// The Switch wants a square JPEG. It sits after the program in the .nro, before the app's name, so it can be changed without building the app again.
await page.setViewportSize({ width: 256, height: 256 });
await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg.replaceAll('rx="21"', "")}`);
const photo = await page.screenshot({ type: "jpeg", quality: 92 });
await writeFile("switch/icon.jpg", photo);
await writeFile("public/shelf.nro", withIcon(await readFile("public/shelf.nro"), photo));
await browser.close();

/** After the program comes "ASET", a version, and where the icon, the name and the files are: a place and a size each, 8 bytes apiece. */
function withIcon(nro: Buffer, icon: Buffer): Buffer {
  const start = nro.readUInt32LE(0x18);
  const assets = nro.subarray(start);
  if (assets.toString("latin1", 0, 4) !== "ASET") throw new Error("This .nro has no icon to change");
  const read = (at: number): number => Number(assets.readBigUInt64LE(at));
  const [nameAt, nameSize, filesSize] = [read(24), read(32), read(48)];
  if (filesSize) throw new Error("This .nro carries files, which would have to move too");
  const table = Buffer.from(assets.subarray(0, 56));
  table.writeBigUInt64LE(56n, 8);
  table.writeBigUInt64LE(BigInt(icon.length), 16);
  table.writeBigUInt64LE(BigInt(56 + icon.length), 24);
  table.writeBigUInt64LE(BigInt(56 + icon.length + nameSize), 40);
  return Buffer.concat([nro.subarray(0, start), table, icon, assets.subarray(nameAt, nameAt + nameSize)]);
}
