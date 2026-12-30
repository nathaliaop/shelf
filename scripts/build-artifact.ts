import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build, type Plugin } from "esbuild";

/** Packs the whole app, fonts included, into one HTML file that needs no server. */
const OUT = "dist/artifact/index.html";

/** Every browser that runs this reads woff2, so the older copies stay out of the file. */
const onlyWoff2: Plugin = {
  name: "only-woff2",
  setup(b) {
    b.onLoad({ filter: /@fontsource.*\.css$/ }, async ({ path }) => ({
      contents: (await readFile(path, "utf8")).replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ""),
      loader: "css",
    }));
  },
};

const result = await build({
  entryPoints: ["src/artifact/entry.tsx"],
  bundle: true,
  minify: true,
  write: false,
  outdir: "dist/artifact",
  format: "iife",
  target: "es2022",
  jsx: "automatic",
  charset: "utf8",
  alias: { "@": resolve("src") },
  loader: { ".module.css": "local-css", ".woff2": "dataurl" },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_ACCOUNTS": '"off"',
    __SHELF_STANDALONE__: "true",
  },
  plugins: [onlyWoff2],
});
const text = (extension: string): string => result.outputFiles.find((f) => f.path.endsWith(extension))?.text ?? "";
const js = text(".js").replaceAll("</script", "<\\/script");

await mkdir("dist/artifact", { recursive: true });
await writeFile(
  OUT,
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>shelf</title>
<meta name="claude:search" content="A media diary app that looks like a paper scrapbook: graph paper, taped polaroids, crayon progress bars and sticky notes. Log books, manga, TV, movies, anime, courses and games, tick episodes and pages, plan the year by quarter, browse an archive and see yearly stats. In English and Portuguese, light and dark. Opens on sample pages. Also a reading log, watchlist, backlog and completion tracker.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>${text(".css")}</style>
</head>
<body>
<div id="shelf"></div>
<script>${js}</script>
</body>
</html>
`,
);
console.log(`${OUT}: ${Math.round((js.length + text(".css").length) / 1024)} KB`);
