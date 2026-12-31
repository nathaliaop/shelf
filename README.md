# shelf

<img src="public/icon.svg" width="72" alt="A book, a play sign and a controller on a shelf" align="right">

A scrapbook for everything you read, watch and play: books, manga, TV, movies, anime, courses and games. Sister app to [nook](https://github.com/nathaliaop/nook).

| Year | Read | Watch | Play |
| :---: | :---: | :---: | :---: |
| ![Year](docs/screenshots/year.png) | ![Read](docs/screenshots/read.png) | ![Watch](docs/screenshots/watch.png) | ![Play](docs/screenshots/play.png) |

<details>
<summary>In the dark</summary>

| Year | Play |
| :---: | :---: |
| <img src="docs/screenshots/year-dark.png" width="300" alt="Year in the dark"> | <img src="docs/screenshots/play-dark.png" width="300" alt="Play in the dark"> |

</details>

## What it does

- **One diary for three hobbies.** The year on a page: what is going on, what was finished, plans, an archive and stats.
- **Reading.** Pages, quotes, notes and a list of things to look up. Highlights come from a Kindle with KOReader, and Obsidian keeps a copy to read.
- **Watching.** The next episode in one tap, for shows, anime, movies and courses.
- **Playing.** Hours and achievements from Steam, hours from a Nintendo Switch by QR code, and notes on what can be missed.
- **Bring your past.** Imports from Bingers, Skoob, Goodreads files and Obsidian.
- **Yours.** It works offline on one device with no setup. Accounts, sync, search, Steam and backups by email turn on when you add their keys.
- **English and Portuguese, light and dark.**

Built with Next.js, React, strict TypeScript, zustand, zod, Postgres and Better Auth, and tested with Vitest and Playwright.

## Run it

Node 22.18 or newer and pnpm.

```sh
pnpm install
pnpm dev            # http://localhost:3000
pnpm check          # types, unit tests and both builds
pnpm test:e2e       # in a real browser, after pnpm check
pnpm test:all       # everything above, in order
pnpm build:artifact # the whole app in one file: dist/artifact/index.html
```

## Turn on the rest

Copy `.env.example` to `.env.local` and fill in what you want.

| What | Needs |
| :--- | :--- |
| Sync between devices | A Postgres database, such as Neon from the Storage tab in Vercel, which sets `DATABASE_URL` by itself. The build creates and updates the tables. |
| Sign in with Google | `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from Google Cloud, with `https://your-site/api/auth/callback/google` as the redirect address, `ADMIN_EMAILS` with who may enter, and `CRON_SECRET`. |
| Backup by email on Sundays, when something changed | On Vercel: `RESEND_API_KEY` and `CRON_SECRET`. `BACKUP_EMAIL_FROM` too, once a domain is verified in Resend. |
| Books, place and highlights from a Kindle with KOReader | Accounts on, then Settings > Kindle gives the two variables for [exlibris](https://github.com/nathaliaop/exlibris-koreader) |
| TV and movie search, episode lists | `TMDB_API_KEY` |
| Game search | `RAWG_API_KEY` |
| Steam hours and achievements | `STEAM_API_KEY`, plus your Steam ID in Settings |
| Which Steam DLCs you have, by itself | [This userscript](public/steam-dlcs.user.js) in Tampermonkey, with your Steam account open in the browser. Its `@match` names the address of the site |
| Books, anime and manga | Nothing |

`/api/status` on your site says which of these work and what is left to do. `docs/no-ar.md` is the whole setup step by step, in Portuguese.

Migrations are in `db/migrations`. Each runs once, before the build on Vercel, or with `pnpm migrate`. Never change one that has run: add another.

Once accounts are on, the API routes only answer signed-in people.

## How it is put together

```
src/
  domain/     What a shelf is and every rule about it. Pure functions, no React, no network.
  data/       The sample diary and the offline search list.
  i18n/       Every word the app says, in English and Portuguese, and how dates and numbers are written.
  store/      State on this device: library, navigation, toasts, local storage.
  services/   The outside world, seen from the browser: search, Steam, Switch imports, sync, and what Wikipedia and TVmaze tell.
  server/     The outside world, seen from the server: TMDB, AniList, Open Library, Wikidata, Audible, RAWG, Steam, ProtonDB, and Resend for the backup email.
  ui/         Scrapbook pieces: polaroids, tape, crayon bars, sheets.
  features/   Screens: year, read, watch, play, detail, add, settings, imports, about, welcome.
  app/        Next.js pages and API routes.
  artifact/   Entry point of the single-file build.
```

**Languages.** `src/i18n/en.ts` sets the shape and `pt.ts` must match it, or the types fail. Screens never hold text of their own: they call `t()` where they use it. To add a language, write its file and list it in `src/i18n/index.ts`, `settingsSchema` and the migration's check.

**Light and dark.** Colours are tokens in `src/styles/global.css`. The choice is light, dark or the same as the device, which is the default.

**Tests.** `tests/unit` covers the rules, both languages, the API routes, sync and the migrations on a real Postgres. `tests/e2e` uses the built app on a phone and a desktop size. It opens every page and sheet in both languages, light and dark, and checks for text left in the other language, faint text, clipped buttons and sideways scrolling. GitHub runs all of it on every push to `main` (`.github/workflows/tests.yml`).

`domain` imports nothing from the rest, and nothing below `features` imports a screen. Types come from the zod schemas in `src/domain/schema.ts`.

**Saving.** Every change goes to local storage first. If a `Remote` is connected (`src/services/sync/remote.ts`), the engine pulls, merges title by title with the latest edit winning, and pushes only what changed. The account, through `/api/diary`, is one remote and the artifact's own database is another.

## The Switch app

`switch/` is a small homebrew app in C that reads the play times on a console and draws them as QR codes, so the console never needs the internet. `public/shelf.nro` is the built file. To build it yourself, install devkitPro with libnx and run `make` in `switch/`.

## License

[MIT](LICENSE). `switch/source/qrcodegen.*` (MIT) and `switch/source/stb_truetype.h` (public domain or MIT) belong to their authors and keep their own notices.
