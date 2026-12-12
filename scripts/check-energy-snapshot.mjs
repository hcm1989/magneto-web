/**
 * CI: v1.20 the Energy today card + the hours strip of the 12 s render from ONE
 * GET /telemetry/mystique/energy/snapshot?days=1 (magneto-api 0.105.0, v1.19) instead of /energy/today + /energy/hours.
 * REAL lib/magneto.ts (transpiled) + REAL lib/energy-snapshot.mjs + REAL lib/hours.mjs against a stubbed fetch that
 * answers the snapshot AND the two single routes consistently (api 0.105.0 semantics), E01–E20.
 * T1 parity: fetchMystiqueEnergySnapshot's {today, hours} === the results of the real fetchMystiqueEnergyToday() /
 *    fetchMystiqueEnergyHours() FROZEN in scripts/fixtures/energy-singles.json (GEN=1 on main 67f8e1b, sha-pinned), and the
 *    strip model (buildBarModel exactly as app/energy-hours-strip.tsx) === frozen. Only V1 (accepted, as v1.14): in the
 *    link-down state the today text drops " (grace G s)". The two single fetchers are kept (uncalled) and still === frozen.
 * T2 exactly one request per call, path /telemetry/mystique/energy/snapshot?days=1 (Benje: days part unused in the render),
 *    never a single route, no fallback (also on 404).
 * T3 mapper units, exact strings (paper §5).
 * T4 pins: render calls fetchMystiqueEnergySnapshot once and neither single fetcher (8 requests per render); days strip keeps
 *    its own /api/days → /energy/days; no timer / magneto-refresh hook; JSX of the two cards unchanged; locked prices untouched;
 *    titles v1.22; package 0.12.0. Named FAILs, never a crash.
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const assert = (c, msg) => { n++; if (!c) fails.push(msg); };
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
process.env.MAGNETO_API_TOKEN = "check-dummy-token";

const SNAP = "/telemetry/mystique/energy/snapshot";
const TODAY = { tz: "Europe/Lisbon", day_start: "2026-10-17T00:00:00+01:00", today_kwh: 9.84, partial: false, since: null,
  yesterday_kwh: 12.31, yesterday_partial: false, as_of: "2026-10-17T15:00:00+01:00" };
const st = (h) => `2026-10-17T${String(h).padStart(2, "0")}:00:00+01:00`;
const BK = Array.from({ length: 16 }, (_, i) => ({ start: st(i), kwh: Math.round((300 + 37 * i) / 100) / 10, wh: 300 + 37 * i, partial: false, in_progress: i === 15 }));
const HOURS = { tz: "Europe/Lisbon", as_of: st(15), today: { day: "2026-10-17", day_start: st(0), total: 9.8, partial: false, since: null, buckets: BK }, yesterday: null };
const DAYS = { tz: "Europe/Lisbon", as_of: st(15), days_requested: 1, days: [{ day: "2026-10-17", day_start: st(0), wh: 9840, kwh: 9.8, partial: true, dst_hours: 24, today: true, in_progress: true }] };
const LONG = "energy_wh stale: " + "x".repeat(170);
// part state: "ok" | ["un", detail] | "link" | ["stale", detail] | ["body", obj]; top: whole-response override
const SC = {
  E01: { today: "ok", hours: "ok" },
  E02: { today: ["body", { ...TODAY, partial: true, since: "2026-10-17T08:12:00+01:00", yesterday_kwh: 4.06, yesterday_partial: true }], hours: "ok" },
  E03: { today: "ok", hours: ["un", "no energy hours yet"] },                 // hours builder None
  E04: { today: ["un", "no energy today yet"], hours: "ok" },                 // today builder None
  E05: { today: ["un", "no energy_wh yet"], hours: ["un", "no energy_wh yet"] }, // never seen
  E06: { today: "link", hours: "link", down: 40 },                             // link down past grace (V1)
  E07: { today: ["stale", "energy_wh stale: last update 45 s ago (ttl 30 s)"], hours: ["stale", "energy_wh stale: last update 45 s ago (ttl 30 s)"] },
  E08: { today: ["stale", "energy_wh stale: restored, last update 90 s ago"], hours: ["stale", "energy_wh stale: restored, last update 90 s ago"] },
  E09: { today: ["stale", "energy_wh stale: retained value, age unknown (ttl 30 s)"], hours: ["stale", "energy_wh stale: retained value, age unknown (ttl 30 s)"] },
  E10: { today: ["stale", LONG], hours: ["stale", LONG] },                      // > 160 → fixed text
  E11: { today: ["body", { ...TODAY, today_kwh: "9.84" }], hours: "ok" },     // invalid today
  E12: { today: "ok", hours: ["body", { tz: "Europe/Lisbon", as_of: st(15) }] }, // invalid hours (no today)
  E13: { top: 401 },
  E14: { top: 500 },
  E15: { top: 404 },                                                           // older API — no fallback
  E16: { top: "net" },
  E17: { top: "badjson" },
  E18: { top: 504 },                                                           // proxy 504, HTML body
  E19: { top: 503 },                                                           // proxy 503 with a JSON detail
  E20: { today: ["body", { ...TODAY, partial: true, since: "2026-10-17T08:00:00+01:00", yesterday_kwh: null, yesterday_partial: null }], hours: "ok" },
};
const IDS = Object.keys(SC);
const V1 = new Set(["E06"]);
const J = (status, obj) => ({ status, text: JSON.stringify(obj) });
const okBody = (p, s) => (Array.isArray(s) && s[0] === "body" ? s[1] : p === "today" ? TODAY : HOURS);
function answer(url, sc) {
  const p = url.pathname;
  if (sc.top === "net") throw new TypeError("fetch failed");
  if (sc.top === 401) return J(401, { detail: "Invalid token" });
  if (sc.top === 500) return J(500, { detail: "Internal Server Error" });
  if (sc.top === 404) return J(404, { detail: "Not Found" });
  if (sc.top === 503) return J(503, { detail: "Service Unavailable" });
  if (sc.top === 504) return { status: 504, text: "<html>504 Gateway Time-out</html>" };
  if (sc.top === "badjson") return { status: 200, text: "<html>proxy</html>" };
  if (p === SNAP) {
    const parts = { today: null, hours: null, days: null }; const un = {}; const stale = {}; const ld = [];
    for (const k of ["today", "hours"]) {
      const s = sc[k];
      if (s === "ok" || (Array.isArray(s) && s[0] === "body")) parts[k] = okBody(k, s);
      else if (s === "link") ld.push(k);
      else if (s[0] === "un") un[k] = s[1];
      else if (s[0] === "stale") stale[k] = s[1];
    }
    // days follows today's gate (one gate for all parts in the API)
    if (ld.length) ld.push("days"); else if (sc.today[0] === "stale") stale.days = sc.today[1];
    else if (Array.isArray(sc.today) && sc.today[1] === "no energy_wh yet") un.days = "no energy_wh yet"; else parts.days = DAYS;
    return J(200, { parts, unavailable: un, stale, link_down: ld, mqtt_down_for_s: sc.down ?? null, days: Number(url.searchParams.get("days") || 7), as_of_t: 1792220000.4 });
  }
  const k = p === "/telemetry/mystique/energy/today" ? "today" : p === "/telemetry/mystique/energy/hours" ? "hours" : null;
  if (k) {
    const s = sc[k];
    if (s === "link") return J(504, { detail: `energy_wh stale: mqtt link down ${sc.down} s (grace 15 s)` });
    if (s[0] === "un") return J(503, { detail: s[1] });
    if (s[0] === "stale") return J(504, { detail: s[1] });
    return J(200, okBody(k, s));
  }
  return J(404, { detail: "Not Found" });
}
let calls = [];
let cur = {};
globalThis.fetch = async (u) => {
  const url = new URL(String(u));
  calls.push(url.pathname + url.search);
  const a = answer(url, cur);
  return new Response(a.text, { status: a.status, headers: { "content-type": "application/json" } });
};

const ts = (await import("typescript")).default;
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-esnap-"));
let M = {};
try {
  const src = read("lib/magneto.ts").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  fs.writeFileSync(path.join(tmp, "magneto.mjs"), out);
  M = await import(pathToFileURL(path.join(tmp, "magneto.mjs")).href);
} catch (e) {
  assert(false, `load failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const H = await import(pathToFileURL(path.join(root, "lib/hours.mjs")).href);
/** exactly app/energy-hours-strip.tsx:76-83 */
const stripModel = (hours) => {
  try { return hours.ok ? H.buildBarModel(hours.data) : H.buildBarModel(null, { message: "hours unavailable" }); }
  catch { return H.buildBarModel(null, { message: "hours unavailable" }); }
};
const viewOf = (today, hours) => ({ today, hours, strip: stripModel(hours) });

const GOLD_PATH = "scripts/fixtures/energy-singles.json";
const SRC = "magneto-web 67f8e1b real fetchMystiqueEnergyToday() + fetchMystiqueEnergyHours() (GEN=1, v1.20)";
if (process.env.GEN === "1") {
  const cases = {};
  for (const id of IDS) {
    cur = SC[id];
    cases[id] = viewOf(await M.fetchMystiqueEnergyToday(), await M.fetchMystiqueEnergyHours());
  }
  fs.mkdirSync(path.join(root, "scripts/fixtures"), { recursive: true });
  fs.writeFileSync(path.join(root, GOLD_PATH), JSON.stringify({ _source: SRC, cases }, null, 1) + "\n");
  console.log("GEN wrote " + GOLD_PATH); process.exit(0);
}
const GOLD_RAW = read(GOLD_PATH);
let GOLD = { cases: {} };
try { GOLD = JSON.parse(GOLD_RAW); } catch { assert(false, `T1 ${GOLD_PATH} missing / not JSON`); }
eq(sha(GOLD_RAW), "d282d35059d95e6d84f82c349e682d1e9f529d0af1cadf8d23ae60d77973851a", "T1 frozen singles golden byte-identical to the 67f8e1b recording");
eq(GOLD._source, SRC, "T1 golden recorded on main 67f8e1b");
const noGrace = (v) => JSON.parse(JSON.stringify(v).replace(/ \(grace 15 s\)/g, ""));

// T1 parity + T2 one request
// v1.54 (friendly error text, desktop v1.48 parity): the frozen golden stays byte-identical; its raw / non-desktop
// Energy-today error shapes are translated to the v1.54 text before the compare (network → "mystique energy today
// unreachable", bad JSON → "… unavailable (bad payload)", "… HTTP n" → "… unavailable (HTTP n)"). Hours / strip unchanged.
const v154 = (g) => {
  const t = g && g.today;
  if (!t || t.ok !== false || typeof t.error !== "string") return g;
  let e = t.error;
  if (e === "fetch failed") e = "mystique energy today unreachable";
  else if (/Unexpected token|is not valid JSON/.test(e)) e = "mystique energy today unavailable (bad payload)";
  else { const m = /^(.+) HTTP (\d{3})$/.exec(e); if (m && m[2] !== "504") e = `${m[1]} unavailable (HTTP ${m[2]})`; }
  return { ...g, today: { ...t, error: e } };
};
for (const id of IDS) {
  cur = SC[id];
  const g = v154(GOLD.cases[id]);
  if (!g) { assert(false, `T1 ${id} golden present`); continue; }
  calls = [];
  let s = null;
  try { s = typeof M.fetchMystiqueEnergySnapshot === "function" ? await M.fetchMystiqueEnergySnapshot() : null; } catch (e) { assert(false, `${id} snapshot run threw: ${e && e.message}`); }
  eq(JSON.stringify(calls), JSON.stringify([`${SNAP}?days=1`]), `T2 ${id} exactly 1 request (the energy snapshot, days=1)`);
  const want = V1.has(id) ? noGrace(g) : g;
  const got = s ? viewOf(s.today, s.hours) : {};
  eq(JSON.stringify(got.today), JSON.stringify(want.today), `T1 ${id} Energy today result === frozen fetchMystiqueEnergyToday()${V1.has(id) ? " minus (grace G s)" : ""}`);
  eq(JSON.stringify(got.hours), JSON.stringify(want.hours), `T1 ${id} hours result === frozen fetchMystiqueEnergyHours()`);
  eq(JSON.stringify(got.strip), JSON.stringify(want.strip), `T1 ${id} hours strip model === frozen`);
  if (V1.has(id)) assert(/ \(grace 15 s\)$/.test(g.today.error || "") && got.today && got.today.error === g.today.error.replace(" (grace 15 s)", ""), `T1 ${id} V1 is the only change`);
  // the kept (uncalled) single fetchers still give the frozen results
  calls = [];
  const live = viewOf(await M.fetchMystiqueEnergyToday(), await M.fetchMystiqueEnergyHours());
  eq(JSON.stringify(live), JSON.stringify(g), `T1 ${id} kept single fetchers === frozen`);
}
const gt = (id) => (GOLD.cases[id] || {}).today || {};
eq(gt("E01").today_kwh, 9.84, "T1 sanity E01 ok today");
eq(gt("E05").error, "no energy_wh yet (FastAPI 503)", "T1 sanity E05 never-seen 503 text");
eq(gt("E04").error, "no energy today yet (FastAPI 503)", "T1 sanity E04 builder-None 503 text");
eq(gt("E06").error, "energy_wh stale: mqtt link down 40 s (grace 15 s)", "T1 sanity E06 main link text");
eq(gt("E10").error, "energy_wh stale (HTTP 504)", "T1 sanity E10 long detail → fixed text");
eq(gt("E15").error, "mystique energy today HTTP 404", "T1 sanity E15 404");
eq(((GOLD.cases.E07 || {}).strip || {}).errorLine, "hours unavailable", "T1 sanity E07 strip says hours unavailable");
assert(((GOLD.cases.E01 || {}).strip || {}).ok === true, "T1 sanity E01 strip ok");

// T3 mapper units
let S = {};
try { S = await import(pathToFileURL(path.join(root, "lib/energy-snapshot.mjs")).href); } catch (e) { assert(false, `T3 lib/energy-snapshot.mjs missing: ${e && e.code}`); }
const map = (r) => (typeof S.mapEnergySnapshot === "function" ? S.mapEnergySnapshot(r) : { today: {}, hours: {} });
eq(S.ENERGY_SNAPSHOT_PATH, `${SNAP}?days=1`, "T3 path pins days=1");
const mk = (x = {}) => ({ code: 200, body: { parts: { today: TODAY, hours: HOURS, days: null }, unavailable: {}, stale: {}, link_down: [], mqtt_down_for_s: null, days: 1, ...x } });
const P0 = { today: null, hours: null, days: null };
eq(JSON.stringify(map(mk()).today), JSON.stringify({ ok: true, ...TODAY }), "T3 ok today");
eq(JSON.stringify(map(mk()).hours), JSON.stringify({ ok: true, data: HOURS }), "T3 ok hours");
eq(map(mk({ parts: P0, unavailable: { today: "no energy today yet" } })).today.error, "no energy today yet (FastAPI 503)", "T3 unavailable → detail (FastAPI 503)");
eq(map(mk({ parts: P0, unavailable: { today: 7 } })).today.error, "no energy today yet (FastAPI 503)", "T3 unavailable non-string → default");
eq(JSON.stringify(map(mk({ parts: P0, unavailable: { hours: "x" } })).hours), JSON.stringify({ ok: false, error: "hours unavailable", status: 503 }), "T3 hours unavailable");
eq(JSON.stringify(map(mk({ parts: P0, link_down: ["today", "hours"], mqtt_down_for_s: 40.4 })).today), JSON.stringify({ ok: false, stale: true, error: "energy_wh stale: mqtt link down 40 s" }), "T3 link_down → V1 text, stale");
eq(map(mk({ parts: P0, link_down: ["today"] })).today.error, "energy_wh stale (HTTP 504)", "T3 link_down without N → fixed");
eq(map(mk({ parts: P0, link_down: ["today"], mqtt_down_for_s: 9, stale: { today: "energy_wh stale: a" }, unavailable: { today: "b" } })).today.error, "energy_wh stale: mqtt link down 9 s", "T3 link_down wins");
eq(JSON.stringify(map(mk({ parts: P0, link_down: ["hours"], mqtt_down_for_s: 9 })).hours), JSON.stringify({ ok: false, error: "hours stale", status: 504 }), "T3 hours link_down");
eq(JSON.stringify(map(mk({ parts: P0, stale: { today: "energy_wh stale: last update 45 s ago (ttl 30 s)" } })).today), JSON.stringify({ ok: false, stale: true, error: "energy_wh stale: last update 45 s ago (ttl 30 s)" }), "T3 stale verbatim");
eq(map(mk({ parts: P0, stale: { today: "power_w stale: x" } })).today.error, "energy_wh stale (HTTP 504)", "T3 stale wrong prefix → fixed");
eq(map(mk({ parts: P0, stale: { today: "energy_wh stale: " + "x".repeat(143) } })).today.error, "energy_wh stale: " + "x".repeat(143), "T3 stale exactly 160 kept");
eq(map(mk({ parts: P0, stale: { today: LONG } })).today.error, "energy_wh stale (HTTP 504)", "T3 stale > 160 → fixed");
eq(JSON.stringify(map(mk({ parts: P0, stale: { hours: "y" } })).hours), JSON.stringify({ ok: false, error: "hours stale", status: 504 }), "T3 hours stale");
eq(map(mk({ parts: { ...P0, today: { ...TODAY, partial: "no" } } })).today.error, "invalid mystique energy today payload", "T3 invalid today");
eq(map(mk({ parts: P0 })).today.error, "invalid mystique energy today payload", "T3 null today, no reason → invalid");
eq(JSON.stringify(map(mk({ parts: P0 })).hours), JSON.stringify({ ok: false, error: "hours unavailable" }), "T3 null hours, no reason → hours unavailable");
eq(map({ code: 200, body: {} }).today.error, "invalid mystique energy today payload", "T3 no parts → invalid");
for (const [code, body, want, hw] of [[401, {}, "unauthorized (check MAGNETO_API_TOKEN)", "hours unavailable"], [404, {}, "mystique energy today unavailable (HTTP 404)", "hours unavailable"],
  [500, {}, "mystique energy today unavailable (HTTP 500)", "hours unavailable"], [503, { detail: "Service Unavailable" }, "Service Unavailable (FastAPI 503)", "hours unavailable"],
  [503, undefined, "no energy today yet (FastAPI 503)", "hours unavailable"], [504, undefined, "energy_wh stale (HTTP 504)", "hours stale"],
  [504, { detail: "energy_wh stale: z" }, "energy_wh stale: z", "hours stale"]]) {
  const r = map({ code, body });
  eq(r.today.error, want, `T3 top ${code} today`);
  eq(JSON.stringify(r.hours), JSON.stringify({ ok: false, error: hw, status: code }), `T3 top ${code} hours`);
}
eq(map({ code: 504 }).today.stale, true, "T3 top 504 is stale (amber)");
const te = new Error("x"); te.name = "TimeoutError";
eq(map({ thrown: te }).today.error, "mystique energy today timeout", "T3 timeout label");
eq(map({ thrown: "x" }).today.error, "mystique energy today unreachable", "T3 non-Error thrown (v1.54)");
eq(JSON.stringify(map({ thrown: te }).hours), JSON.stringify({ ok: false, error: "hours unavailable", status: 0 }), "T3 thrown hours");
eq(map({ thrown: new Error("MAGNETO_API_TOKEN is not set") }).today.error, "MAGNETO_API_TOKEN is not set", "T3 missing token");

// T4 pins
const page = read("app/page.tsx");
const pa = page.slice(page.indexOf("await Promise.all(["), page.indexOf("]);", page.indexOf("await Promise.all([")));
assert(!/\bfetchMystiqueEnergyToday\(|\bfetchMystiqueEnergyHours\(/.test(page), "T4 page calls neither single energy fetcher");
eq((page.match(/fetchMystiqueEnergySnapshot\(\)/g) || []).length, 1, "T4 exactly one energy snapshot call in the page");
assert(pa.includes("energySnap.then((e) => e.today)") && pa.includes("energySnap.then((e) => e.hours)"), "T4 today + hours read the shared energy snapshot");
const net = new Set(pa.split("\n").map((l) => (l.match(/(fetch\w+)\(/) || [])[1]).filter(Boolean));
eq(net.size + 3, 8, "T4 8 requests per render (5 fetchers + 3 snapshots)");
const mag = read("lib/magneto.ts");
assert(/export async function fetchMystiqueEnergyToday\(/.test(mag) && /export async function fetchMystiqueEnergyHours\(/.test(mag), "T4 single fetchers kept (uncalled), cleanup later");
const fe = mag.slice(mag.indexOf("export async function fetchMystiqueEnergySnapshot"), mag.indexOf("\n}\n", mag.indexOf("export async function fetchMystiqueEnergySnapshot")));
assert(fe.includes("ENERGY_SNAPSHOT_PATH") && !/energy\/(today|hours|days)"/.test(fe) && !/fetchMystiqueEnergy(Today|Hours)\(/.test(fe), "T4 no fallback to a single route");
assert(!/setInterval|setTimeout|magneto-refresh|addEventListener/.test(read("lib/energy-snapshot.mjs") + fe), "T4 no timer / magneto-refresh in the energy snapshot path");
assert(!/energy/i.test(read("app/auto-refresh.tsx")), "T4 auto-refresh untouched");
assert(read("app/api/days/route.ts").includes("fetchMystiqueEnergyDays") && /"\/telemetry\/mystique\/energy\/days/.test(mag), "T4 days strip keeps /api/days → /energy/days (300 s)");
const ui = page.slice(page.indexOf("<h2 style={label}>Mystique energy Today</h2>"), page.indexOf("<EnergyHoursStrip hours={energyHours} />") + 40);
eq(sha(ui), "9be057c8e447def887daf802c46b64b39748106304a5e735699cf4380a6e216d", "T4 Energy today card + strip JSX byte-identical to main 67f8e1b");
eq(sha(read("app/energy-hours-strip.tsx")), "85f07a268187ec4f48af399c27f5d2166036eaa3645b8d6240ae154c88f3c236", "T4 app/energy-hours-strip.tsx (labels) byte-identical to main");
eq(sha(read("lib/eurh.mjs")), "ae1651f7fb0f9fcab9e3db7d9c26cd0189885b10fe9479289cef8d674e9c269b", "T4 locked prices lib/eurh.mjs byte-identical");
assert(page.includes('title: "Magneto — v0.23.0"') && page.includes("Magneto — v0.23.0") && page.includes("web v0.23.0)"), "T4 titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.23.0", "T4 package 0.12.0");

if (fails.length) { for (const f of fails) console.log("FAIL", f); console.log(`check-energy-snapshot: ${fails.length} of ${n} asserts FAILED`); process.exit(1); }
console.log(`check-energy-snapshot: ${n} asserts OK`);
