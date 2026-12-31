import type { PGlite } from "@electric-sql/pglite";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { GET as weekly } from "@/app/api/backup/weekly/route";
import { POST as diaryReports } from "@/app/api/diary/reports/route";
import { GET as diaryGet, POST as diaryPost } from "@/app/api/diary/route";
import { GET as getQuotes, PUT as putBook } from "@/app/api/reader/route";
import { GET as search } from "@/app/api/search/route";
import { POST as sendSwitch } from "@/app/api/switch/route";
import { sampleLibrary } from "@/data/sample";
import { emptyLibrary, makeItem } from "@/domain/factory";
import type { Library } from "@/domain/types";
import { fingerprint, newReaderKey } from "@/services/readerKey";
import { cloudRemote } from "@/services/sync/cloudRemote";
import { parseBackup } from "@/store/persistence";
import { migrate } from "../../scripts/migrations";
import { openDatabase, SITE, turnAccountsOn } from "./cloud";

const ANA = "ana@example.com";
const BIA = "bia@example.com";
const { privateKey, publicKey } = await generateKeyPair("RS256");
const googleKeys = { keys: [{ ...(await exportJWK(publicKey)), kid: "k", alg: "RS256", use: "sig" }] };
let db: PGlite;
let calls: string[] = [];
let emails: any[] = [];

/** Everything between signing in and the database is real. Only Google, Resend and the browser's cookie jar are stood in for. */
function wire(cookie = ""): void {
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input, SITE);
    if (url.href.includes("oauth2.googleapis.com/token")) {
      const email = new URLSearchParams(String(init?.body)).get("code")!;
      const id_token = await new SignJWT({ email, email_verified: !email.startsWith("unproven"), name: "Someone", picture: "" })
        .setProtectedHeader({ alg: "RS256", kid: "k" }).setSubject(`g-${email}`).setIssuer("https://accounts.google.com").setAudience("shelf-id").setIssuedAt().setExpirationTime("1h").sign(privateKey);
      return Response.json({ access_token: "a", id_token, token_type: "Bearer", expires_in: 3600 });
    }
    if (url.href.includes("oauth2/v3/certs")) return Response.json(googleKeys);
    if (url.hostname === "api.resend.com") {
      const email = JSON.parse(String(init?.body));
      if (email.to[0] === BIA) return Response.json({}, { status: 500 });
      emails.push(email);
      return Response.json({ id: "1" });
    }
    calls.push(`${init?.method ?? "GET"} ${url.pathname}${url.search}`);
    const request = new Request(url, { ...init, headers: { ...(init?.headers as Record<string, string>), cookie } });
    if (url.pathname === "/api/diary/reports") return diaryReports(request);
    return init?.method === "POST" ? diaryPost(request) : diaryGet(request);
  });
}
const cookies = (response: Response): string => response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

/** The whole way round: shelf, Google, and back with a session. */
async function signIn(email: string): Promise<{ cookie: string; to: string }> {
  const headers = { "Content-Type": "application/json", origin: SITE };
  const start = await authPost(new Request(`${SITE}/api/auth/sign-in/social`, { method: "POST", headers, body: JSON.stringify({ provider: "google", callbackURL: "/", errorCallbackURL: "/" }) }));
  const google = new URL(((await start.json()) as { url: string }).url);
  expect(google.searchParams.get("redirect_uri")).toBe(`${SITE}/api/auth/callback/google`);
  const back = await authGet(new Request(`${SITE}/api/auth/callback/google?${new URLSearchParams({ code: email, state: google.searchParams.get("state")! })}`, { headers: { cookie: cookies(start) } }));
  return { cookie: cookies(back), to: back.headers.get("location") ?? "" };
}
/** A device where this person is signed in. */
async function deviceOf(email: string) {
  wire();
  const { cookie } = await signIn(email);
  wire(cookie);
  return { remote: cloudRemote(), cookie };
}
const sorted = (l: Library | null) => l && { ...l, items: l.items.toSorted((a, b) => a.id.localeCompare(b.id)), plan: l.plan.toSorted((a, b) => a.id.localeCompare(b.id)) };

beforeAll(async () => void (db = await openDatabase()), 60_000);
beforeEach(async () => {
  turnAccountsOn(`${ANA}, Bia@Example.com, unproven@example.com`);
  vi.stubEnv("RESEND_API_KEY", "k");
  vi.stubEnv("TMDB_API_KEY", "k");
  calls = [];
  emails = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await db.exec('delete from "user"; delete from verification');
  wire();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("signing in with Google", () => {
  it("lets in who is on the list", async () => {
    const { cookie, to } = await signIn(ANA);
    expect(new URL(to, SITE).href).toBe(`${SITE}/`);
    const session = await authGet(new Request(`${SITE}/api/auth/get-session`, { headers: { cookie } }));
    expect(await session.json()).toMatchObject({ user: { email: ANA } });
  });
  it("turns away who is not, or whose address Google does not vouch for", async () => {
    for (const email of ["stranger@example.com", "unproven@example.com"]) {
      const { to } = await signIn(email);
      expect(new URL(to, SITE).pathname, email).toBe("/");
      expect(new URL(to, SITE).searchParams.has("error"), email).toBe(true);
    }
    expect((await db.query('select 1 from "user"')).rows).toEqual([]);
  });
  it("shuts out an account taken off the list", async () => {
    const { remote } = await deviceOf(ANA);
    expect(await remote.pull()).toBeNull();
    turnAccountsOn(BIA);
    await expect(remote.pull()).rejects.toThrow();
  });
  it("is needed for everything once accounts are on", async () => {
    const at = (path: string, init?: RequestInit) => new Request(`${SITE}${path}`, init);
    const answers = [search(at("/api/search?q=x&category=tv")), diaryGet(at("/api/diary")), diaryGet(at("/api/diary?table=media_items")), diaryPost(at("/api/diary", { method: "POST", body: '{"changes":[]}' })), diaryReports(at("/api/diary/reports", { method: "POST", body: '{"seen":{}}' }))];
    expect((await Promise.all(answers)).map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
  });
  it("is off until every key is there", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    expect((await authGet(new Request(`${SITE}/api/auth/get-session`))).status).toBe(503);
    expect((await diaryGet(new Request(`${SITE}/api/diary`))).status).toBe(503);
  });
});

describe("the diary in the account", () => {
  const sample = sampleLibrary("2026-12-20");
  const diary: Library = { ...sample, settings: { ...sample.settings, theme: "auto", language: "pt" } };

  it("comes back exactly as it was sent, on another device", async () => {
    const { remote, cookie } = await deviceOf(ANA);
    expect(await remote.pull()).toBeNull();
    await remote.push(null, diary);
    wire(cookie);
    calls = [];
    expect(sorted(await cloudRemote().pull())).toEqual(sorted(diary));
    expect(calls).toEqual(["GET /api/diary?all=1"]);
  });
  it("asks one short question when nothing is new, and sees what another device did", async () => {
    const { remote } = await deviceOf(ANA);
    const other = cloudRemote();
    await remote.pull();
    await remote.push(null, diary);
    calls = [];
    expect(await remote.pull()).toBe(diary);
    expect(calls).toEqual(["GET /api/diary"]);
    const theirs = await other.pull();
    await other.push(theirs, { ...theirs!, items: theirs!.items.slice(1), plan: [] });
    expect((await remote.pull())?.items).toHaveLength(diary.items.length - 1);
  });
  it("does not take its own save for the whole truth when another device saved in between", async () => {
    const { remote } = await deviceOf(ANA);
    const other = cloudRemote();
    await remote.push(null, diary);
    const mine = await remote.pull();
    const theirs = await other.pull();
    const celeste = makeItem({ kind: "game", title: "Theirs" });
    await other.push(theirs, { ...theirs!, items: [...theirs!.items, celeste] });
    await remote.push(mine, { ...mine!, settings: { ...mine!.settings, homeCountry: "JP" } });
    const now = await remote.pull();
    expect(now?.items.some((i) => i.id === celeste.id)).toBe(true);
    expect(now?.settings.homeCountry).toBe("JP");
  });
  it("goes in parts when it is long", async () => {
    const { remote } = await deviceOf(ANA);
    const photo = `data:image/jpeg;base64,${"A".repeat(20_000)}`;
    const long: Library = { ...emptyLibrary(), items: Array.from({ length: 2300 }, (_, i) => makeItem({ kind: "movie", title: `Film ${i}`, coverUrl: i < 200 ? photo : null })) };
    await remote.push(null, long);
    expect(calls.filter((c) => c.startsWith("POST")).length).toBeGreaterThan(2);
    const again = await cloudRemote().pull();
    expect(sorted(again)).toEqual(sorted(long));
    await remote.push(long, emptyLibrary());
    expect((await cloudRemote().pull())?.items).toEqual([]);
  }, 30_000);
  it("is one person's only", async () => {
    const ana = await deviceOf(ANA);
    await ana.remote.push(null, diary);
    const bia = await deviceOf(BIA);
    expect(await bia.remote.pull()).toBeNull();
    await bia.remote.push(null, { ...emptyLibrary(), items: [diary.items[0]!].map((i) => ({ ...i, title: "Bia's" })) });
    await bia.remote.push({ ...emptyLibrary(), items: diary.items }, emptyLibrary());
    wire(ana.cookie);
    expect(sorted(await cloudRemote().pull())).toEqual(sorted(diary));
  });
  it("takes nothing that is not its own columns, and all of a save or none", async () => {
    const { cookie } = await deviceOf(ANA);
    const save = (body: unknown) => diaryPost(new Request(`${SITE}/api/diary`, { method: "POST", headers: { cookie }, body: JSON.stringify(body) }));
    const change = (upserts: object[]) => ({ changes: [{ table: "media_items", upserts, deletes: [] }] });
    const good = { id: "a", kind: "game", title: "Celeste", subtitle: "", creator: "", provider: "", missables_notes: "", is_favorite: false, metadata_json: {}, external_source: "manual", status: "queued", created_at: "2026-01-01", updated_at: "2026-01-01" };
    expect((await save(change([{ ...good, user_id: "someone" }]))).status).toBe(400);
    expect((await save(change([{ ...good, "title) select 1; --": 1 }]))).status).toBe(400);
    expect((await save({ changes: [{ table: "user", upserts: [{ id: "x" }], deletes: [] }] })).status).toBe(400);
    expect((await save(change([good, { ...good, id: "b", kind: "podcast" }]))).status).toBe(500);
    expect((await db.query("select 1 from media_items union all select 1 from diary_versions")).rows).toEqual([]);
    expect((await save(change([good]))).status).toBe(200);
  });
  it("has every step of a reading kept by the database", async () => {
    const { remote } = await deviceOf(ANA);
    await remote.push(null, diary);
    const steps = async () => (await db.query<{ progress_value: number }>("select progress_value from progress_log where media_run_id = 'b-doet-r1' order by id")).rows.map((s) => s.progress_value);
    expect(await steps()).toEqual([210]);
    await db.exec("update media_runs set progress_value = 230 where id = 'b-doet-r1'");
    await db.exec("update media_runs set notes = 'A note is not a step' where id = 'b-doet-r1'");
    expect(await steps()).toEqual([210, 230]);
  });
  it("is prepared once: a second build changes nothing", async () => {
    expect(await migrate(async (sql, values) => (values ? (await db.query<Record<string, unknown>>(sql, values)).rows : ((await db.exec(sql)).at(-1)?.rows ?? [])))).toEqual([]);
  });
});

describe("books from the e-reader", () => {
  const key = newReaderKey();
  const send = (body: unknown, token = key) =>
    putBook(new Request(`${SITE}/api/reader`, { method: "PUT", headers: { authorization: `Bearer ${token}` }, body: typeof body === "string" ? body : JSON.stringify(body) }));
  const ask = (token = key, search = "") => getQuotes(new Request(`${SITE}/api/reader${search}`, { headers: { authorization: `Bearer ${token}` } }));
  const book = { book_id: "abc", title: "Kindred", author: "Octavia E. Butler", status: "reading", percent_finished: 0.351, highlights: [{ text: "Keep me", datetime: "2026-12-06 18:00:00", drawer: "lighten" }] };
  const withKey = async (email: string, readerKey = key) => {
    const device = await deviceOf(email);
    const library = emptyLibrary();
    await device.remote.push(null, { ...library, settings: { ...library.settings, readerKey: await fingerprint(readerKey) } });
    return device;
  };

  it("wait for the owner of the key, and are told only once", async () => {
    const { remote } = await withKey(ANA);
    expect((await send(book)).status).toBe(200);
    const [report] = await remote.reports!(new Map());
    expect(report).toMatchObject({ bookId: "abc", percent: 35, highlights: [{ text: "Keep me" }] });
    const seen = new Map([["abc", report!.stamp]]);
    expect(await remote.reports!(seen)).toEqual([]);
    await send({ ...book, percent_finished: 0.5 });
    expect(await remote.reports!(seen)).toMatchObject([{ percent: 50 }]);
    expect(await (await deviceOf(BIA)).remote.reports!(new Map())).toEqual([]);
  });
  it("come in parts when they are long", async () => {
    const { remote } = await withKey(ANA);
    for (let i = 0; i < 5; i++) await send({ ...book, book_id: `b${i}`, highlights: Array.from({ length: 25 }, (_, n) => ({ text: `${n}${"x".repeat(45_000)}` })) });
    calls = [];
    expect((await remote.reports!(new Map())).map((r) => r.bookId)).toEqual(["b0", "b1", "b2", "b3", "b4"]);
    expect(calls.length).toBeGreaterThan(1);
  });
  it("are refused without the right key or a real book", async () => {
    await withKey(ANA);
    expect(await Promise.all([send(book, newReaderKey()), send(book, ""), send("not json"), send({ title: "No id" }), ask(newReaderKey())]).then((all) => all.map((r) => r.status))).toEqual([401, 401, 400, 400, 401]);
    expect((await db.query("select 1 from reader_books")).rows).toEqual([]);
  });
  it("give every quote back for Obsidian, with what the e-reader said since", async () => {
    const { remote } = await deviceOf(ANA);
    const quote = (id: string, patch = {}) => ({ id, text: id, note: "", chapter: "One", page: "1:05", at: "2026-12-01", kind: "quote" as const, starred: false, synced: false, edited: false, done: false, ...patch });
    const library = emptyLibrary();
    const items = [
      { ...makeItem({ kind: "book_fiction", title: "Drive" }), id: "1", highlights: [quote("note-c"), quote("d", { kind: "lookup", done: true })] },
      { ...makeItem({ kind: "book_fiction", title: "Kindred" }), id: "2", creator: "Butler", highlights: [quote("a")] },
      { ...makeItem({ kind: "book_fiction", title: "Empty" }), id: "3" },
    ];
    await remote.push(null, { ...library, items, settings: { ...library.settings, readerKey: await fingerprint(key) } });
    await send(book);
    const { books, stamp, next } = await (await ask()).json();
    expect(next).toBeNull();
    expect(books.map((b: any) => [b.id, b.reader_id, b.title, b.from_notes, b.highlights.map((h: any) => [h.text, h.kind, h.done])])).toEqual([
      ["1", null, "Drive", true, [["note-c", "quote", false], ["d", "lookup", true]]],
      ["2", "abc", "Kindred", false, [["Keep me", "quote", false], ["a", "quote", false]]],
    ]);
    expect(books[1].highlights[1]).toEqual({ text: "a", note: "", chapter: "One", page: "1:05", datetime: "2026-12-01", kind: "quote", done: false });
    // Nothing new, nothing sent.
    expect(await (await ask(key, `?seen=${stamp}`)).json()).toEqual({ stamp, same: true });
    await send({ ...book, percent_finished: 0.9 });
    expect((await (await ask(key, `?seen=${stamp}`)).json()).books).toHaveLength(2);
    expect((await (await ask(key, "?after=1")).json()).books.map((b: any) => b.id)).toEqual(["2"]);
  });
  it("go to Obsidian in parts when they are many", async () => {
    const { remote } = await deviceOf(ANA);
    const long = { text: "x".repeat(900_000), note: "", chapter: "", page: null, at: null, kind: "quote" as const, starred: false, synced: false, edited: false, done: false };
    const library = emptyLibrary();
    const items = ["1", "2", "3", "4"].map((id) => ({ ...makeItem({ kind: "book_fiction", title: id }), id, highlights: [{ ...long, id }] }));
    await remote.push(null, { ...library, items, settings: { ...library.settings, readerKey: await fingerprint(key) } });
    const first = await (await ask()).json();
    const second = await (await ask(key, `?after=${first.next}`)).json();
    expect([...first.books, ...second.books].map((b: any) => b.id)).toEqual(["1", "2", "3", "4"]);
    expect([first.books.length, second.next]).toEqual([3, null]);
  });
  it("go out with the weekly email, and one failure does not stop the rest", async () => {
    const backup = (secret: string) => weekly(new Request(`${SITE}/api/backup/weekly`, { headers: { authorization: `Bearer ${secret}` } }));
    const { remote } = await withKey(ANA);
    await remote.push(null, { ...sampleLibrary("2026-12-20"), settings: { ...emptyLibrary().settings, readerKey: await fingerprint(key), weeklyBackup: true } });
    await send({ ...book, highlights: [{ text: "Sent this week" }] });
    await (await deviceOf(BIA)).remote.push(null, { ...sampleLibrary("2026-12-20"), settings: { ...emptyLibrary().settings, weeklyBackup: true } });
    expect((await backup("guess")).status).toBe(401);
    expect(emails).toEqual([]);
    expect((await backup("s3cret")).status).toBe(502);
    expect(emails.map((e) => e.to)).toEqual([[ANA]]);
    const file = Buffer.from(emails[0].attachments[0].content, "base64").toString();
    expect(parseBackup(file).items).toHaveLength(sampleLibrary("2026-12-20").items.length + 1);
    expect(file).toContain("Sent this week");
  });
  it("do not go out by email again until something changes", async () => {
    const backup = async () => (await weekly(new Request(`${SITE}/api/backup/weekly`, { headers: { authorization: "Bearer s3cret" } }))).status;
    const { remote } = await deviceOf(ANA);
    const library = { ...sampleLibrary("2026-12-20"), settings: { ...emptyLibrary().settings, readerKey: await fingerprint(key), weeklyBackup: true } };
    await remote.push(null, library);
    expect([await backup(), await backup(), emails.length]).toEqual([200, 200, 1]);
    await remote.push(library, { ...library, items: library.items.slice(1) });
    expect([await backup(), await backup(), emails.length]).toEqual([200, 200, 2]);
    await send(book);
    expect([await backup(), emails.length]).toEqual([200, 3]);
    // The home server sends every book again when it restarts.
    await send(book);
    expect([await backup(), emails.length]).toEqual([200, 3]);
    vi.stubEnv("RESEND_API_KEY", "");
    await send({ ...book, percent_finished: 0.6 });
    await backup();
    vi.stubEnv("RESEND_API_KEY", "k");
    expect([await backup(), emails.length]).toEqual([200, 4]);
  });
  it("takes Switch 1 play times over Wi-Fi and ignores repeats", async () => {
    await withKey(ANA);
    const sendNx = (body: unknown, token = key) =>
      sendSwitch(new Request(`${SITE}/api/switch`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) }));
    // One game: 01007EF00011E000 (Breath of the Wild), 120 mins, CRC16 valid code.
    const makeCode = (mins: number) => {
      const digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-./:+";
      const bytes = [1, 1, 0x07, 0xef, 0x00, 0x01, 0x1e, (mins >> 16) & 255, (mins >> 8) & 255, mins & 255, 0, 1, 0, 2];
      let crc = 0xffff;
      for (const b of bytes) {
        crc ^= b << 8;
        for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
      }
      bytes.push(crc >> 8, crc & 255);
      let out = "";
      for (let i = 0; i < bytes.length; i += 2) {
        const pair = (bytes[i]! << 8) | bytes[i + 1]!;
        out += digits[Math.floor(pair / (41 * 41))]! + digits[Math.floor(pair / 41) % 41]! + digits[pair % 41]!;
      }
      return out;
    };
    expect((await sendNx({ codes: [makeCode(120)] }, newReaderKey())).status).toBe(401);
    expect((await sendNx({ codes: ["bad"] })).status).toBe(400);
    const first = await sendNx({ codes: [makeCode(120)] });
    expect([first.status, await first.json()]).toEqual([200, { ok: true, updated: 1 }]);
    const repeat = await sendNx({ codes: [makeCode(120)] });
    expect([repeat.status, await repeat.json()]).toEqual([200, { ok: true, updated: 0 }]);
    const diary = await cloudRemote().pull();
    expect(diary?.items.find((i) => i.platform === "Switch 1")?.runs[0]?.timeMins).toBe(120);
  });
});
