#!/usr/bin/env node
/**
 * CI (v1.108): read-only daily energy EUR (GET /telemetry/mystique/energy/daily/cost via /api/daily-cost).
 * Rows DC1-DC18. Plain CI has TZ unset; CI also runs TZ=America/Los_Angeles so Lisbon clocks stay labelled.
 * --root=<absolute dir> runs DC1-DC17 against another tree. --fail-on-main requires --root and runs only
 * FAIL_ON_MAIN_ROWS (DC1, DC10, DC12, DC14); on d44fd27b29765e19b0e08cb9e93f2a55d5e3eff3 each fails and the run exits 1.
 * --only=DC5 runs one row. --post-build scans .next/static and fails when it is absent.
 * Built-ins plus the repo's own typescript/react only. Every server binds 127.0.0.1. Dummy token, never printed.
 * Fixtures are verbatim bodies of build_daily + build_daily_cost at magneto-api b580e6e8.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootHere = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DUMMY = "dummy-v1108-not-a-token";
const EM = "\u2014";
const NB = "\u00a0";
const POST_BUILD = process.argv.includes("--post-build");
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/daily/cost";
const HOSTILE = "<img src=x onerror=alert(9)>";
const FIXTURES = ["ok-31d", "ok-7d", "days-1-today-pending", "partial-late", "unknown-missing", "unknown-decreased", "dst-spring-23h", "dst-fall-25h", "young-399d", "zero-kwh"];
const BASE_ROWS = ["DC1", "DC2", "DC3", "DC4", "DC5", "DC6", "DC7", "DC8", "DC9", "DC10", "DC11", "DC12", "DC13", "DC14", "DC15", "DC16", "DC17"];
const FAIL_ON_MAIN_ROWS = ["DC1", "DC10", "DC12", "DC14"];
const HEAD_ROWS = BASE_ROWS.concat(["DC18"]);
const BODY_KEYS = ["schema_version", "source", "tz", "as_of", "as_of_t", "today", "days_requested", "prices", "snapshots", "days", "totals"];
const PRICE_KEYS = ["energy_eur_per_kwh", "power_eur_per_day", "source", "vat_included", "rounding"];
const STORE_KEYS = ["count", "first_day", "last_day", "retention_days"];
const ROW_KEYS = ["day", "status", "reason", "late", "wh", "kwh", "energy_eur", "power_eur", "total_eur"];
const TOTAL_KEYS = ["days_ok", "days_partial", "days_pending", "days_unknown", "days_priced", "days_unpriced", "kwh", "energy_eur", "power_eur", "total_eur"];
const RFC1918 = /\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})\b/;
const WEB_NEW = ["app/api/daily-cost/route.ts", "lib/daily-cost.mjs", "app/daily-cost-card.tsx", "daily-cost-modules.d.ts"];
const FROZEN = {
  "next-env.d.ts": "6363e6e9f553994c4cc027a1c17d2f9ad7816aca947838587b0fae8aaa38cd7e",
  "next.config.ts": "2fb07abe0dc8a7b3cf9562686edefa14531fb6b1ae8ce5caeebb466361ad55ca",
  "tsconfig.json": "f9231e4c2e6c7857d2d307424c1c1116c49347fd4d43887f7ce509df7dcc7704",
  ".env.example": "62f442a62e9213e8b2eedfb6456740d83f418e0e5e55166cf74fc27ca6b26a82",
  "app/layout.tsx": "26e97eef64f5a84c7a695bcdec195a3d92de2d865abf00251bc76e9908c50905",
  "app/auto-refresh.tsx": "d0bd6da98fd68425edea5289218c74a1fcc92878513f3ac442bc769b059f7640",
  "app/strip-nav.tsx": "8a7d6e36ccf9fc345c13049be6eff9bc13c1d528a1268ea37dfad8d87493d477",
  "app/offline-banner.tsx": "2b91329843f4c3975845f5d7960bfcc5c04b8de8ffd6a75ad80d4404a1e7dbbe",
  "app/relay-state-card.tsx": "5f211b58f6e704d3feba982037a832a33759473ff3de183d205adf2ed0f85a8e",
  "app/bill-check-card.tsx": "81155d8e2d55925a4d6259de2b0b2f244c9e6957031cb156e6d8093b570f30de",
  "app/energy-cost-card.tsx": "6e504f174912b2a4019ec8201afdb17c31e1e0a593b8115a570f22171944c8c5",
  "app/energy-days-strip.tsx": "711a7c23c3d635f192378858de2cc0935d1b5966bbd1678e8cba562a35f5f291",
  "app/mystique-energy-months-card.tsx": "34d8998f38ae849596d6532486c967dd9a1573e6c992c56e9c5fb87e70b57d3b",
  "app/midnights-card.tsx": "fcc98114525193b2e09ee387314de1593aafe524e84727032ae7e1213327b346",
  "app/months-cost-card.tsx": "45b6d90ae4171695a3807c0841d1f5d26c03aa778a73d9b7caa1bf087ab20e2e",
  "app/energy-window-card.tsx": "fcd2f99749c273533e4d8c240f4b899b123f502e92290c7a20dbc141bd6f812d",
  "app/energy-weeks-card.tsx": "3bb21ecd4fc38f3f507f146ba10ea2de038dbaddc94e5a797dff74fb910282b0",
  "app/weeks-cost-card.tsx": "11293e25c838528a901c25fe1de36050de8613a5cffa21eb26545ba94cd1b2a1",
  "app/window-cost-card.tsx": "f8f5fd7a6793415b509b2025e2ca63210a405236161057f75cfdbedabb6e20e0",
  "app/api/relays/route.ts": "25b482a8a54c249ee701ecf998bbdf0c412140973e3c8de89e54b11c758eed44",
  "app/api/days/route.ts": "eefb1f68179eb9818f790297001d0c2856884253c498a4fb66c770d24262baf3",
  "app/api/bill-check/route.ts": "d41d166b2d59e986755d15c6ac9ffde179e3e57431949ab576cbc41c3c2de302",
  "app/api/energy-cost/route.ts": "77b4546fe580356324e1161de49b972bd74f63ec1cece6ce6f0f06a3007da4ba",
  "app/api/energy-months/route.ts": "b0717372b05fe069ce8c6a7a651b422db801ba3f5f50cdebcfd829829d65be20",
  "app/api/midnights/route.ts": "a0b7b6cf2a355ac20ed37328a456c62099616da6efb82659fda5a0b9efd18075",
  "app/api/months-cost/route.ts": "52a15d15e5059c253ebb23876f6be52430303ce578e4ce4b24911ea39ca7a084",
  "app/api/energy-window/route.ts": "e2f49944363f5c151587525719f9c6439dfbce6b4f904c4b52d051b6f4956017",
  "app/api/energy-weeks/route.ts": "3a7215a7d62577b7765fde50e8a88342419d21fa53dbf30540bff6ef29f5bce5",
  "app/api/weeks-cost/route.ts": "646f0b000f5fa6cf0a04dee2a6a32b72e4982415730ee0af469072ffa704cf7d",
  "app/api/window-cost/route.ts": "fd4c4724d13f26c423aa9ff96f967f679c59adeeb19ce5bb1305899edc908719",
  "lib/errtext.mjs": "008ee4932ae1a2b6f883db6bf87a2d2a096e4f6a3466a7bd2b7a10bc636d2fc0",
  "lib/eurh.mjs": "ae1651f7fb0f9fcab9e3db7d9c26cd0189885b10fe9479289cef8d674e9c269b",
  "lib/waiting.mjs": "44bcc3405b1dfca0745ba1f87819376293ad9504573a3d07667b4356a2069523",
  "lib/days.mjs": "4526c760d98e76c76854c7090b2956fdb59e5d37d5f262642821acd8504441fd",
  "lib/energy-window.mjs": "61f2945a313c9b4284fd4b2ca4de3bad5eec24cefc37e7bbb5693750e32955d5",
  "lib/energy-weeks.mjs": "6642875d01375c86c8133c18771c1e64e06d8a9a05434b1c119943deb997c7f7",
  "lib/months-cost.mjs": "057a5bb8fd31c7cdd74b639d4644d1d2e94bba7d44f5354684b021bc2e5b994b",
  "lib/weeks-cost.mjs": "c65d91eebc6b60f1bcbdfec1b6ab40c63931ad576abb47347f0e444a1adc2f59",
  "lib/window-cost.mjs": "e51b6ce85ae1d70f61998e4d601c9d889e9131bc631dc242f56a84b7a9179f01",
  "energy-window-modules.d.ts": "2c43f8db0b864501667e86316a3bf5820487dbad9294bcf712f25961d355da49",
  "weeks-cost-modules.d.ts": "c2e24a5194a39f1e63226696e403266f44afb11c8835d05de6f623a61b35c787",
  "window-cost-modules.d.ts": "5f7a30bfc4362bb757d7d907fb6aa37f337018dc87ec4a253eb54100b8dc0867",
  "scripts/check-no-raw-html.mjs": "1a4bb061e296b8c10ac50b3a9ede0687746cb10ca7f084b7d2baf9a7b4ab4e69",
  "scripts/check-title-version.mjs": "beed8485df39df3ef236ea7137fdf5034c184fa6414a0186feb8fdfab736116b",
  "scripts/check-friendly-errors.mjs": "7a1fd5f467030b47650ac1f1aa700adbdc8e8b83ebafa60b330d65a15ccfbc7d",
  "scripts/check-state-persist.mjs": "cd9caa107b32e45ad49b6218fa47ff6cd7098f516df683a52df7da290187b079",
  "scripts/check-eurh.mjs": "20b7a70ef576acf5efb37d86c7057cfb1ea7512d373f6ea1e21facf5eed61445",
  "app/api/energy-daily/route.ts": "13af3bb2e8ef4ec9b8624770075f92999be850b0533b96c1314abc75907e538f",
  "app/energy-daily-card.tsx": "65fef8b54b7a10b870891d336c839a09422015f1bfdccc3d7ce57520bb70c619",
  "lib/energy-daily.mjs": "eff86bfd9f6a6297a47c0428724c481dd923aa3df3bd317e89873f10b99a8645",
  "energy-daily-modules.d.ts": "75fb93363fb4234b5f57b9f2ef794af8515f52705f30935a9ee17167780953fb",
};

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFix = (root, n) => JSON.parse(readText(root, "scripts/fixtures/daily-cost-bodies/" + n + ".json"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const sha256File = (root, rel) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex");
async function loadMod(root) {
  const p = path.join(root, "lib/daily-cost.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/daily-cost.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
function show(m, root, name) {
  const b = readFix(root, name);
  let s = m.stepDailyCost(m.createDailyCostState(), { type: "loading", days: b.days_requested });
  s = m.stepDailyCost(s, { type: "result", input: { ok: true, body: m.pickDailyCost(b) }, days: b.days_requested, wall: Date.UTC(2026, 11, 1, 12, 0, 0) });
  return { state: s, card: m.buildDailyCostCard(s), body: b };
}
function visible(card) {
  const bits = [card.title, card.message, card.heading, card.value, card.split, card.rates, card.note, card.stale, card.footer, card.lastGood, card.caption, card.aria];
  for (const p of card.presets || []) bits.push(p.text);
  for (const row of card.preview || []) bits.push(row.text);
  for (const row of card.table || []) bits.push(row.text);
  for (const line of card.audit || []) bits.push(line);
  return bits.filter((x) => typeof x === "string").join("\n");
}
const eur = (c) => {
  let ip = String(Math.floor(Math.abs(c) / 100));
  if (ip.length >= 5) {
    let out = "";
    while (ip.length > 3) { out = NB + ip.slice(-3) + out; ip = ip.slice(0, -3); }
    ip = ip + out;
  }
  return ip + "," + String(Math.abs(c) % 100).padStart(2, "0") + NB + "\u20ac";
};
function rewriteLibs(root, src) {
  return src.replace(/from "@\/lib\/([\w.-]+\.mjs)"/g, (_, f) => "from " + JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href));
}
async function importTranspiled(root, rel, extra) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  let src = rewriteLibs(root, readText(root, rel));
  if (typeof extra === "function") src = extra(src);
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: rel }).outputText;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dc-" + process.pid + "-"));
  fs.symlinkSync(path.join(root, "node_modules"), path.join(dir, "node_modules"));
  const tmp = path.join(dir, path.basename(rel).replace(/\.tsx?$/, ".mjs"));
  fs.writeFileSync(tmp, js);
  try { return { mod: await import(pathToFileURL(tmp).href + "?t=" + crypto.randomBytes(4).toString("hex")), tmp, dir }; }
  catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}
function rmTranspiled(loaded) {
  if (loaded && loaded.dir) fs.rmSync(loaded.dir, { recursive: true, force: true });
}

function fixtureForDays(root, days) {
  const named = { 1: "days-1-today-pending", 7: "ok-7d", 31: "ok-31d", 399: "young-399d", 4: "partial-late", 3: "dst-spring-23h", 12: "unknown-missing" };
  if (named[days]) return readFix(root, named[days]);
  return readFix(root, "ok-31d");
}

function fakeServer(root) {
  const st = { mode: "ok", hits: [] };
  const server = http.createServer((req, res) => {
    const host = req.headers.host || "";
    st.hits.push({ method: req.method, url: req.url, auth: req.headers.authorization === "Bearer " + DUMMY, host: host.startsWith("127.0.0.1") });
    const send = (code, payload) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(typeof payload === "string" ? payload : JSON.stringify(payload)); };
    if (st.mode === "old") return send(404, { detail: "Not Found" });
    if (req.method !== "GET" || !(req.url === UPSTREAM || req.url.startsWith(UPSTREAM + "?"))) return send(404, { detail: "Not Found" });
    if (req.headers.authorization !== "Bearer " + DUMMY) return send(401, { detail: "Invalid token" });
    const u = new URL(req.url, "http://127.0.0.1");
    const days = u.searchParams.get("days");
    if (st.mode === "ok") {
      const n = days == null ? 31 : Number(days);
      return send(200, fixtureForDays(root, n));
    }
    if (st.mode === "wait") return send(503, { detail: "no energy snapshots yet" });
    if (st.mode === "tz") return send(503, { detail: "timezone unavailable" });
    if (st.mode === "503x") return send(503, { detail: HOSTILE });
    if (st.mode === "500") return send(500, { detail: "MAGNETO_API_TOKEN is not configured" });
    if (st.mode === "422s") return send(422, { detail: "bad days" });
    if (st.mode === "502") return send(502, "Bad Gateway");
    if (st.mode === "garbage") return send(200, "{");
    if (st.mode === "echo") return send(200, readFix(root, "ok-7d"));
    if (st.mode === "hostile") {
      const b = readFix(root, "unknown-decreased");
      b.source = HOSTILE;
      b.tz = "Pacific/NotLisbon";
      return send(200, b);
    }
    return send(500, { detail: "mode?" });
  });
  return new Promise((res) => server.listen(0, "127.0.0.1", () => res({ server, st, port: server.address().port })));
}

async function withEnv(port, token, fn) {
  const saved = { b: process.env.MAGNETO_API_BASE_URL, t: process.env.MAGNETO_API_TOKEN };
  process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + port;
  process.env.MAGNETO_API_TOKEN = token;
  try { return await fn(); } finally {
    if (saved.b === undefined) delete process.env.MAGNETO_API_BASE_URL; else process.env.MAGNETO_API_BASE_URL = saved.b;
    if (saved.t === undefined) delete process.env.MAGNETO_API_TOKEN; else process.env.MAGNETO_API_TOKEN = saved.t;
  }
}

async function rowDC1(root) {
  const m = await loadMod(root);
  want(m.TITLE, "Daily energy cost \u00b7 read-only", "title");
  want(m.CLIENT_TIMEOUT_MS, 10000, "client timeout");
  want(m.DAYS_DEFAULT, 31, "default days");
  want(JSON.stringify(m.DAILY_PRESETS), "[7,31,90,399]", "presets");
  ok(m.E_OLD_API.includes("0.127.0"), "old-API text names 0.127.0");
  const dts = readText(root, "daily-cost-modules.d.ts");
  const lib = readText(root, "lib/daily-cost.mjs");
  ok(lib.includes("normalizeDailyCost") && dts.includes("normalizeDailyCost"), "normalize exported");
  ok(lib.includes("parseDailyDays") && lib.includes("reduceDailyGen") && lib.includes("formatLisbonClock"), "exports");
  ok(lib.includes("fmtEurCents") && lib.includes("fmtRate") && lib.includes("pickDailyCost"), "cost helpers exported");
  for (const n of FIXTURES) {
    const b = readFix(root, n);
    want(Object.keys(b).join(","), BODY_KEYS.join(","), n + " 11 ordered keys");
    want(Object.keys(b.prices).join(","), PRICE_KEYS.join(","), n + " prices 5 keys");
    want(Object.keys(b.snapshots).join(","), STORE_KEYS.join(","), n + " snapshots 4 keys");
    want(Object.keys(b.totals).join(","), TOTAL_KEYS.join(","), n + " totals 10 ordered keys");
    want(Object.keys(b.days[0]).join(","), ROW_KEYS.join(","), n + " row 9 keys");
    ok(!("priced" in b.days[0]), n + " no per-row priced");
  }
}

async function rowDC2(root) {
  const m = await loadMod(root);
  want(m.DAYS_RE.source, "^(?:[1-9]|[1-9][0-9]|[1-3][0-9][0-9])$", "ascii class");
  ok(m.DAYS_RE.flags === "", "no unicode flag");
  want(m.parseDailyDays([]), 31, "absent = 31");
  for (const s of ["1", "7", "31", "90", "399", "14"]) want(m.parseDailyDays([s]), Number(s), "accept " + s);
  for (const s of ["0", "400", "abc", "01", "07", "31.5", "-1", "+7", " 31", "31 ", "", "1e1", "399.0"]) want(m.parseDailyDays([s]), null, "reject " + JSON.stringify(s));
  want(m.parseDailyDays(["7", "31"]), null, "repeated");
  want(m.parseDailyDays("31"), null, "not an array");
}

async function rowDC3(root) {
  readText(root, "app/api/daily-cost/route.ts");
  const src = codeOf(readText(root, "app/api/daily-cost/route.ts"));
  ok(src.includes("parseDailyDays") && src.includes('getAll("days")'), "proxy uses parseDailyDays");
  ok(src.includes("httpText(\"daily cost\", 400)"), "400 text");
}

async function rowDC4(root) {
  const m = await loadMod(root);
  let sawIntKwh = false;
  for (const n of FIXTURES) {
    const b = readFix(root, n);
    const r = m.normalizeDailyCost(b, b.days_requested);
    ok(r.ok === true, n + " accepted: " + (r.error || ""));
    ok(m.normalizeDailyCost(m.pickDailyCost(b), b.days_requested).ok === true, n + " picked");
    want(b.days[b.days.length - 1].status, "pending", n + " today pending");
    want(b.days[b.days.length - 1].kwh, null, n + " today kwh null");
    want(b.days[b.days.length - 1].total_eur, null, n + " today eur null");
    if (typeof b.totals.kwh === "number" && Number.isInteger(b.totals.kwh)) sawIntKwh = true;
  }
  ok(sawIntKwh, "at least one fixture has integer totals.kwh");
  const floated = clone(readFix(root, "ok-31d"));
  floated.totals.kwh = 180.5;
  ok(m.normalizeDailyCost(floated, 31).ok === true, "float totals.kwh accepted");
  const seven = readFix(root, "ok-7d");
  want(seven.days[seven.days.length - 2].day, "2026-11-30", "ok-7d yesterday date");
  want(seven.days[seven.days.length - 2].status, "pending", "yesterday pending when today snap missing");
  const pending = readFix(root, "days-1-today-pending");
  want(pending.days[0].late, true, "today pending may be late");
  want(pending.totals.days_priced, 0, "pending days_priced 0");
  want(pending.totals.total_eur, null, "pending totals null");
  const zero = readFix(root, "zero-kwh");
  const zrow = zero.days.find((r) => r.kwh === 0);
  ok(zrow && zrow.status === "ok" && zrow.wh === 0 && zrow.energy_eur === 0 && zrow.power_eur === 0.28 && zrow.total_eur === 0.28, "zero-kwh measured zero priced");
  const young = readFix(root, "young-399d");
  want(young.days.length, 399, "young 399 rows");
}

async function rowDC5(root) {
  const m = await loadMod(root);
  const base = () => clone(readFix(root, "ok-31d"));
  const reject = (name, mut) => {
    const b = base();
    mut(b);
    const r = m.normalizeDailyCost(b, 31);
    ok(r.ok === false && (r.error === m.E_BAD || r.error === m.E_SCHEMA), "forgery accepted: " + name);
  };
  reject("schema 2", (b) => { b.schema_version = 2; });
  reject("tz", (b) => { b.tz = "UTC"; });
  reject("source empty", (b) => { b.source = ""; });
  reject("source other", (b) => { b.source = "other"; });
  reject("days length", (b) => { b.days = b.days.slice(1); });
  ok(readText(root, "lib/daily-cost.mjs").includes("raw.days.length !== raw.days_requested"), "length check present");
  reject("snapshots extra", (b) => { b.snapshots.total_eur = 1; });
  reject("snapshots missing retention", (b) => { delete b.snapshots.retention_days; });
  reject("prices extra", (b) => { b.prices.extra = 1; });
  reject("vat true", (b) => { b.prices.vat_included = true; });
  reject("rounding", (b) => { b.prices.rounding = "other"; });
  reject("totals swap", (b) => { const a = b.totals.days_ok; b.totals.days_ok = b.totals.days_partial; b.totals.days_partial = a; });
  reject("totals sum", (b) => { b.totals.days_ok = b.totals.days_ok + 1; });
  reject("totals key order", (b) => {
    const t = b.totals;
    b.totals = { days_ok: t.days_ok, days_partial: t.days_partial, days_unknown: t.days_unknown, days_pending: t.days_pending, days_priced: t.days_priced, days_unpriced: t.days_unpriced, kwh: t.kwh, energy_eur: t.energy_eur, power_eur: t.power_eur, total_eur: t.total_eur };
  });
  const s2 = base(); s2.schema_version = 2;
  want(m.normalizeDailyCost(s2, 31).error, m.E_SCHEMA, "schema 2 text");
  want(m.normalizeDailyCost(null, 31).error, m.E_BAD, "null body");
}

async function rowDC6(root) {
  const m = await loadMod(root);
  const reject31 = (name, mut) => {
    const b = clone(readFix(root, "ok-31d"));
    mut(b);
    ok(m.normalizeDailyCost(b, 31).ok === false, "row forgery accepted: " + name);
  };
  reject31("ok reason", (b) => { b.days[0].reason = "missing snapshot"; });
  reject31("pending reason", (b) => { b.days[30].reason = "missing snapshot"; });
  reject31("pending eur 0", (b) => { b.days[30].energy_eur = 0; b.days[30].power_eur = 0; b.days[30].total_eur = 0; });
  reject31("pending total 0 others null", (b) => { b.days[30].total_eur = 0; });
  reject31("ok kwh negative", (b) => { b.days[0].kwh = -0.1; });
  reject31("ok kwh NaN", (b) => { b.days[0].kwh = Number.NaN; });
  reject31("ok kwh Infinity", (b) => { b.days[0].kwh = Number.POSITIVE_INFINITY; });
  reject31("ok late true", (b) => { b.days[0].late = true; });
  reject31("non-contiguous", (b) => { b.days[1].day = b.days[0].day; });
  reject31("today not pending", (b) => { b.days[30].status = "ok"; b.days[30].wh = 0; b.days[30].kwh = 0; b.days[30].late = false; b.days[30].energy_eur = 0; b.days[30].power_eur = 0.28; b.days[30].total_eur = 0.28; b.totals.days_ok += 1; b.totals.days_pending -= 1; });
  reject31("row additivity", (b) => {
    b.days[0].total_eur = 1.27;
    b.days[1].total_eur = 1.25;
  });
  reject31("totals additivity", (b) => {
    b.totals.energy_eur = 29.41;
    b.totals.total_eur = 37.81;
  });
  reject31("priced flag", (b) => { b.days[0].priced = true; });
  const miss = clone(readFix(root, "unknown-missing"));
  miss.days[0].wh = 0; miss.days[0].kwh = null;
  ok(m.normalizeDailyCost(miss, miss.days_requested).ok === false, "unknown wh:0 kwh:null");
  const miss2 = clone(readFix(root, "unknown-missing"));
  miss2.days[0].energy_eur = 0;
  ok(m.normalizeDailyCost(miss2, miss2.days_requested).ok === false, "unknown energy 0");
  const part = clone(readFix(root, "partial-late"));
  const prow = part.days.find((r) => r.status === "partial");
  prow.late = false;
  ok(m.normalizeDailyCost(part, part.days_requested).ok === false, "partial late false");
  const unpricedZero = clone(readFix(root, "days-1-today-pending"));
  unpricedZero.totals.kwh = 0; unpricedZero.totals.energy_eur = 0; unpricedZero.totals.power_eur = 0; unpricedZero.totals.total_eur = 0;
  ok(m.normalizeDailyCost(unpricedZero, 1).ok === false, "days_priced 0 numeric totals");
}

async function rowDC7(root) {
  const m = await loadMod(root);
  const b = clone(readFix(root, "ok-31d"));
  b.days_requested = 30;
  ok(m.normalizeDailyCost(b, 31).ok === false, "days_requested echo");
  const extra = clone(readFix(root, "ok-31d"));
  extra.priced = true;
  ok(m.normalizeDailyCost(extra, 31).ok === false, "priced rejected");
}

async function rowDC8(root) {
  const m = await loadMod(root);
  want(m.fmtKwh(null), EM, "fmtKwh null");
  ok(m.fmtKwh(null) !== "0.0 kWh", "null never 0.0 kWh");
  want(m.fmtKwh(0), "0.0 kWh", "measured zero kwh");
  want(m.fmtKwh(12.4), "12.4 kWh", "dot kwh");
  ok(!m.fmtKwh(12.4).includes(","), "no comma");
  want(m.fmtEur(null), EM, "fmtEur null");
  want(m.fmtEurCents(0), "0,00" + NB + "\u20ac", "zero eur");
  want(m.fmtEurCents(28), "0,28" + NB + "\u20ac", "power day");
  want(m.fmtEurCents(3842), "38,42" + NB + "\u20ac", "pt-PT eur");
  const sample = readFix(root, "ok-31d");
  want(m.fmtRate(sample.prices.energy_eur_per_kwh), "0,1638", "fmtRate energy");
  want(m.fmtRate(sample.prices.power_eur_per_day), "0,2833", "fmtRate power");
  const clock = m.formatLisbonClock("2026-12-01T12:00:00+00:00");
  want(clock, "12:00 (Lisbon)", "Lisbon clock: " + clock);
  const { card } = show(m, root, "ok-31d");
  ok(card.footer && card.footer.includes("(Lisbon)"), "footer Lisbon");
  ok(card.lastGood == null, "last good hidden while data showing");
  ok(card.value === eur(3780), "ok-31d headline " + card.value);
  ok(card.rates && card.rates.includes("0,1638") && card.rates.includes("0,2833") && card.rates.includes("no VAT"), "rate sub-line");
  const z = show(m, root, "zero-kwh").card;
  ok(visible(z).includes("0,00" + NB + "\u20ac") && visible(z).includes("0,28" + NB + "\u20ac"), "zero fixture renders priced zeros");
  const pending = show(m, root, "days-1-today-pending").card;
  ok(pending.value === EM, "days_priced 0 headline dash");
  ok(!visible(pending).includes("0,00" + NB + "\u20ac"), "pending never 0,00");
  const part = show(m, root, "partial-late").card;
  ok((part.preview || []).some((r) => r.partial && r.text.includes("(partial)")), "partial badge on partial");
  const latePending = show(m, root, "days-1-today-pending").card;
  ok(!(latePending.preview || []).some((r) => r.text.includes("(partial)")), "pending late has no partial badge");
}

async function rowDC9(root) {
  const m = await loadMod(root);
  want(m.reduceDailyGen(0, { type: "bump" }), 1, "gen bump");
  const cards = [];
  let seen = [];
  const watch = m.createDailyCostController({
    wallFn: () => Date.UTC(2026, 11, 1, 12, 0, 0),
    fetchFn: (days, signal) => new Promise((resolve, reject) => {
      seen.push(days);
      const n = seen.length;
      const t = setTimeout(() => {
        if (n === 1) resolve({ ok: false, code: 0, error: m.E_UNREACH });
        else resolve({ ok: true, body: m.pickDailyCost(readFix(root, "ok-31d")) });
      }, n === 1 ? 15 : 80);
      signal.addEventListener("abort", () => {
        if (n !== 1) {
          clearTimeout(t);
          reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        }
      });
    }),
    onCard: (c) => cards.push(c),
  });
  const first = watch.select(31);
  await watch.select(31);
  await first;
  ok(watch.gen >= 2, "same-range re-click bumps gen");
  ok(!cards.some((c) => visible(c).includes("daily cost timeout")), "superseded abort is not a timeout");
  const kept = cards[cards.length - 1];
  ok(kept.stateKey === "ok" && kept.value && kept.value.includes("\u20ac"), "same-range supersede keeps the newer result");
  const dropCards = [];
  let stepN = 0;
  const drop = m.createDailyCostController({
    wallFn: () => Date.UTC(2026, 11, 1, 12, 0, 0),
    fetchFn: async () => {
      stepN += 1;
      if (stepN === 1) return { ok: true, body: m.pickDailyCost(readFix(root, "ok-31d")) };
      return { ok: false, code: 0, error: m.E_UNREACH };
    },
    onCard: (c) => dropCards.push(c),
  });
  await drop.start();
  ok(dropCards.some((c) => c.value && c.value.includes("\u20ac")), "EUR shown first");
  await drop.again();
  const last = dropCards[dropCards.length - 1];
  ok(last.stateKey === "error" && last.value == null, "a failure drops the old rows");
  ok(last.lastGood && last.lastGood.includes("(Lisbon)"), "last good kept after unreachable");
  const unauthCards = [];
  let n401 = 0;
  const unauth = m.createDailyCostController({
    wallFn: () => Date.UTC(2026, 11, 1, 12, 0, 0),
    fetchFn: async () => {
      n401 += 1;
      if (n401 === 1) return { ok: true, body: m.pickDailyCost(readFix(root, "ok-31d")) };
      return { ok: false, code: 401 };
    },
    onCard: (c) => unauthCards.push(c),
  });
  await unauth.start();
  await unauth.again();
  const gone = unauthCards[unauthCards.length - 1];
  ok(gone.stateKey === "unauth" && gone.value == null && gone.lastGood == null, "401 wipes rows and last good");
  ok(unauth.getState().everGood === false, "401 clears everGood");
  const tokCards = [];
  let nTok = 0;
  const tok = m.createDailyCostController({
    wallFn: () => Date.UTC(2026, 11, 1, 12, 0, 0),
    fetchFn: async () => {
      nTok += 1;
      if (nTok === 1) return { ok: true, body: m.pickDailyCost(readFix(root, "ok-31d")) };
      return { ok: false, code: 0, kind: "token_unset" };
    },
    onCard: (c) => tokCards.push(c),
  });
  await tok.start();
  await tok.again();
  ok(tok.getState().everGood === false && tokCards[tokCards.length - 1].lastGood == null, "token_unset clears everGood");
}

async function rowDC10(root) {
  readText(root, "app/api/daily-cost/route.ts");
  const m = await loadMod(root);
  const f = await fakeServer(root);
  let mag = null;
  let route = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      mag = await importTranspiled(root, "lib/magneto.ts");
      route = await importTranspiled(root, "app/api/daily-cost/route.ts", (src) => src.replace('from "@/lib/magneto"', "from " + JSON.stringify(pathToFileURL(mag.tmp).href)));
      const src = codeOf(readText(root, "app/api/daily-cost/route.ts"));
      ok(/export async function GET\(/.test(src) && !/export (async )?function (POST|PUT|PATCH|DELETE)/.test(src), "GET only");
      ok(src.includes('export const dynamic = "force-dynamic"') && src.includes('"Cache-Control": "no-store"'), "dynamic, no-store");
      const get = (q) => route.mod.GET(new Request("http://localhost:3000/api/daily-cost" + q));
      for (const q of ["?days=0", "?days=400", "?days=01", "?days=7&days=31", "?days=abc"]) {
        const r = await get(q);
        want(r.status, 400, "400 for " + q);
        const body = await r.json();
        want(body.code, 400, "code 400");
        want(body.error, "daily cost unavailable (HTTP 400)", "400 text");
        want(r.headers.get("cache-control"), "no-store", "no-store on 400");
      }
      want(f.st.hits.length, 0, "a 400 never reaches Magneto");
      const good = await get("?days=31&injected=1");
      ok(good.status === 200 && (await good.json()).ok === true, "valid is 200");
      want(f.st.hits[0].url, UPSTREAM + "?days=31", "extra params not forwarded");
      want(good.headers.get("cache-control"), "no-store", "no-store header");
      const absent = await get("");
      ok(absent.status === 200, "absent days defaults");
      want(f.st.hits[f.st.hits.length - 1].url, UPSTREAM + "?days=31", "default rebuilt as 31");
      const modes = {
        wait: m.E_WAIT, tz: m.E_TZ, "503x": "daily cost unavailable (HTTP 503)", "500": "daily cost unavailable (HTTP 500)",
        old: m.E_OLD_API, "422s": m.E_422, "502": "daily cost unavailable (HTTP 502)", garbage: m.E_BAD, echo: m.E_BAD, hostile: m.E_BAD,
      };
      for (const [mode, exp] of Object.entries(modes)) {
        f.st.mode = mode;
        const x = await mag.mod.fetchDailyCost(31);
        want(x.ok === false && x.error, exp, "mode " + mode);
        if (mode === "wait" || mode === "tz" || mode === "503x") ok(!JSON.stringify(x).includes(HOSTILE) && !JSON.stringify(x).includes("timezone unavailable") && (mode !== "wait" || x.error === m.E_WAIT), "no raw 503 detail " + mode);
      }
      f.st.mode = "ok";
      process.env.MAGNETO_API_TOKEN = "dummy-v1108-wrong";
      want(JSON.stringify(await mag.mod.fetchDailyCost(31)), '{"ok":false,"code":401}', "401 code only");
      const hits = f.st.hits.length;
      process.env.MAGNETO_API_TOKEN = "";
      want(JSON.stringify(await mag.mod.fetchDailyCost(31)), '{"ok":false,"code":0,"kind":"token_unset"}', "token unset");
      want(f.st.hits.length, hits, "token unset does not call upstream");
    });
  } finally {
    rmTranspiled(route);
    rmTranspiled(mag);
    await new Promise((res) => f.server.close(res));
  }
}

async function rowDC11(root) {
  const m = await loadMod(root);
  want(JSON.stringify(m.mapDailyCostHttp(401, "Invalid token")), '{"ok":false,"code":401}', "401 code only");
  want(m.mapDailyCostHttp(404).error, m.E_OLD_API, "404");
  want(m.mapDailyCostHttp(422, HOSTILE).error, m.E_422, "422");
  ok(!JSON.stringify(m.mapDailyCostHttp(422, HOSTILE)).includes("<img"), "422 detail dropped");
  want(m.mapDailyCostHttp(400).error, m.E_400, "400");
  want(m.mapDailyCostHttp(503, "no energy snapshots yet").error, m.E_WAIT, "503 wait");
  want(m.mapDailyCostHttp(503, "timezone unavailable").error, m.E_TZ, "503 tz");
  want(m.mapDailyCostHttp(503, HOSTILE).error, "daily cost unavailable (HTTP 503)", "other 503");
  const timeout = new Error("t"); timeout.name = "TimeoutError";
  want(m.catchDailyCost(timeout, false), m.E_TIMEOUT, "timeout");
  want(m.catchDailyCost(new TypeError("fetch failed"), false), m.E_UNREACH, "unreachable");
  want(m.catchDailyCost(new SyntaxError("x"), true), m.E_BAD, "bad json");
  want(m.catchDailyCost(new Error("MAGNETO_API_TOKEN is not set"), false), "MAGNETO_API_TOKEN is not set", "token unset");
  want(m.safeError({ error: HOSTILE }), m.E_UNREACH, "safe drops hostile");
  const f = await fakeServer(root);
  let loaded = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      loaded = await importTranspiled(root, "lib/magneto.ts");
      const mag = loaded.mod;
      ok(typeof mag.fetchDailyCost === "function", "fetchDailyCost exported");
      const r = await mag.fetchDailyCost(31);
      ok(r.ok === true && r.body.days_requested === 31, "200 ok");
      want(Object.keys(r.body).join(","), BODY_KEYS.join(","), "picked body keys");
      want(f.st.hits[0].url, UPSTREAM + "?days=31", "canonical query");
      ok(f.st.hits[0].auth && f.st.hits[0].method === "GET" && f.st.hits[0].host, "bearer on loopback");
      ok(!JSON.stringify(r).includes(DUMMY), "token not in the result");
      const before = f.st.hits.length;
      await mag.fetchDailyCost(0);
      await mag.fetchDailyCost(400);
      want(f.st.hits.length, before, "invalid days makes zero upstream requests");
    });
  } finally {
    rmTranspiled(loaded);
    await new Promise((res) => f.server.close(res));
  }
}

async function rowDC12(root) {
  const page = readText(root, "app/page.tsx");
  ok(page.split('import DailyCostCard from "./daily-cost-card";').length === 2, "page imports the card once");
  const code = codeOf(page);
  ok(code.split("<DailyCostCard />").length === 2, "rendered once");
  ok(/<EnergyDailyCard \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<DailyCostCard \/>/.test(page), "after energy daily");
  ok(!page.includes("fetchDailyCost"), "page does not call the fetcher");
  const card = readText(root, "app/daily-cost-card.tsx");
  ok(card.startsWith('"use client";'), "client component");
  ok(card.includes('data-daily-cost="1"'), "data attr");
  const cc = codeOf(card);
  ok((cc.match(/fetch\(/g) || []).length === 1, "one fetch");
  ok(!/setInterval|setTimeout|localStorage|sessionStorage|router\.refresh|magneto-refresh|NEXT_PUBLIC|dangerouslySetInnerHTML|<style/.test(cc), "no tick, no storage, no raw html");
  ok(!cc.includes("@/lib/magneto"), "card never imports the server client");
  const lib = codeOf(readText(root, "lib/daily-cost.mjs"));
  ok(!lib.includes("process.env") && !lib.includes(UPSTREAM) && !/from\s+["'][^"']*magneto/.test(lib) && !/eurh/.test(lib), "client lib has no env, path, eurh, or server import");
  ok(!/\bsetTimeout\b|\bsetInterval\b|visibilitychange/.test(lib), "no timer chain and no visibility listener");
  ok(lib.includes("days.slice().reverse()"), "non-mutating reverse");
  ok(lib.includes("totalC !== energyC + powerC") || lib.includes("totalC !== energyC+powerC"), "row additivity check present");
  for (const rel of WEB_NEW) {
    const t = readText(root, rel);
    ok(!t.includes("0.1638") && !t.includes("0.2833") && !t.includes("lib/eurh.mjs") && !/\beurh\b/.test(t), rel + " no tariff constants");
    ok(!/\bkwh\s*\*\s*price|\*\s*0\.\d+/.test(codeOf(t)), rel + " no client tariff math");
  }
  const mag = readText(root, "lib/magneto.ts");
  ok(mag.includes("export async function fetchDailyCost("), "fetcher present");
  ok(mag.includes('"/telemetry/mystique/energy/daily/cost?days=" + v'), "upstream rebuilt from the integer");
  ok(mag.includes("pickDailyCost(body as Record<string, unknown>)"), "pickDailyCost used");
}

async function rowDC13(root) {
  const m = await loadMod(root);
  const req = createRequire(path.join(root, "package.json"));
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const loaded = await importTranspiled(root, "app/daily-cost-card.tsx");
  try {
    const View = loaded.mod.DailyCostCardView;
    const html = (card) => renderToStaticMarkup(React.createElement(View, { card }));
    const okc = show(m, root, "ok-31d").card;
    const y = html(okc);
    ok(y.includes('data-daily-cost="1"') && y.includes('data-state="ok"'), "ok render");
    ok(y.includes("<details") && y.includes("All 31 days"), "closed details");
    ok(!/<details[^>]*\bopen\b/.test(y), "details closed");
    ok(y.includes("vacuously true"), "vacuous note");
    ok(y.includes("(Lisbon)"), "Lisbon label");
    ok(y.includes("no VAT") && y.includes("0,1638") && y.includes("0,2833"), "rates rendered from API");
    ok(!/<img/.test(y) && !y.includes("dangerously"), "no raw html");
    const part = html(show(m, root, "partial-late").card);
    ok(part.includes("(partial)"), "partial badge rendered");
    const pending = html(show(m, root, "days-1-today-pending").card);
    ok(pending.includes(EM) && !pending.includes("0,00") && !pending.includes("(partial)"), "pending dash, no partial badge");
    const zero = html(show(m, root, "zero-kwh").card);
    ok(zero.includes("0,00") && zero.includes("0,28"), "zero kwh priced rendered");
    const wait = html(m.buildDailyCostCard(m.stepDailyCost(m.stepDailyCost(m.createDailyCostState(), { type: "loading", days: 31 }), { type: "result", input: m.mapDailyCostHttp(503, "no energy snapshots yet"), days: 31 })));
    ok(wait.includes(m.E_WAIT), "503 wait copy");
    const tz = html(m.buildDailyCostCard(m.stepDailyCost(m.stepDailyCost(m.createDailyCostState(), { type: "loading", days: 31 }), { type: "result", input: m.mapDailyCostHttp(503, "timezone unavailable"), days: 31 })));
    ok(tz.includes(m.E_TZ), "503 tz copy");
    const old = html(m.buildDailyCostCard(m.stepDailyCost(m.stepDailyCost(m.createDailyCostState(), { type: "loading", days: 31 }), { type: "result", input: m.mapDailyCostHttp(404), days: 31 })));
    ok(old.includes(m.E_OLD_API), "404 copy");
    const unauth = html(m.buildDailyCostCard(m.stepDailyCost(m.stepDailyCost(m.createDailyCostState(), { type: "loading", days: 31 }), { type: "result", input: { ok: false, code: 401 }, days: 31 })));
    ok(unauth.includes("unauthorized"), "401 copy");
    const tok = html(m.buildDailyCostCard(m.stepDailyCost(m.stepDailyCost(m.createDailyCostState(), { type: "loading", days: 31 }), { type: "result", input: { ok: false, code: 0, kind: "token_unset" }, days: 31 })));
    ok(tok.includes("MAGNETO_API_TOKEN is not set"), "token_unset copy");
    const loading = renderToStaticMarkup(React.createElement(loaded.mod.default));
    ok(loading.includes("loading") && loading.includes('data-state="idle"'), "default export idle loading");
  } finally {
    rmTranspiled(loaded);
  }
}

async function rowDC14(root) {
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.28.0", "package.json");
  want(lock.version + "|" + lock.packages[""].version, "0.28.0|0.28.0", "lock");
  const page = readText(root, "app/page.tsx");
  want(page.split('title: "Magneto \u2014 v0.28.0"').length - 1, 1, "title");
  ok(page.includes("web v0.28.0)"), "subtitle");
  want(JSON.stringify(pkg.dependencies), '{"next":"^15.0.0","react":"^19.0.0","react-dom":"^19.0.0"}', "no new deps");
}

async function rowDC15(root) {
  const ci = readText(root, ".github/workflows/ci.yml").split("\n").map((l) => l.trim());
  ok(ci.includes("- run: node scripts/check-daily-cost.mjs"), "plain step");
  ok(ci.includes("- run: TZ=America/Los_Angeles node scripts/check-daily-cost.mjs"), "TZ step");
  ok(ci.includes("- name: DC1 DC10 DC12 DC14 must fail on d44fd27b (fail-on-main)"), "fail-on-main step");
  ok(ci.includes("DC_BASE: d44fd27b29765e19b0e08cb9e93f2a55d5e3eff3"), "fail-on-main pin");
  const iPost = ci.indexOf("- run: node scripts/check-daily-cost.mjs --post-build");
  ok(iPost > ci.indexOf("- run: npm run build"), "--post-build after the build");
  const fx = readText(root, "scripts/fixtures/daily-cost-bodies/PROVENANCE.tsv");
  for (const n of FIXTURES) ok(fx.includes(n + ".json\t"), "provenance " + n);
  ok(fx.includes("b580e6e8"), "provenance pin");
  ok(fs.existsSync(path.join(root, "scripts/fake-magneto-api-v1108.mjs")), "fake api present");
  const readme = readText(root, "README.md");
  ok(readme.includes("## v1.108") && readme.includes("0.27.0") && readme.includes("<DailyCostCard />") && readme.includes("/api/daily-cost"), "readme v1.108");
  ok(readme.includes("## v1.105") && readme.includes("Package **0.26.0**"), "historical v1.105 line kept");
}

function sha256Committed(root, rel) {
  const r = spawnSync("git", ["-C", root, "show", "HEAD:" + rel], { encoding: "buffer" });
  if (r.status !== 0) throw new Error(rel + " git show failed");
  return crypto.createHash("sha256").update(r.stdout).digest("hex");
}

async function rowDC16(root) {
  const names = Object.keys(FROZEN);
  want(names.length, 51, "51 frozen files");
  const self = readText(root, "scripts/check-daily-cost.mjs");
  want(self.split('want(sha256File(root, rel), pin, rel + " sha256")').length - 1, 2, "frozen pin compares file sha256");
  for (const [rel, pin] of Object.entries(FROZEN)) {
    if (POST_BUILD && rel === "next-env.d.ts") {
      want(sha256Committed(root, rel), pin, rel + " committed sha256");
      continue;
    }
    want(sha256File(root, rel), pin, rel + " sha256");
  }
}

async function rowDC17(root) {
  const files = [
    "lib/daily-cost.mjs", "daily-cost-modules.d.ts", "app/daily-cost-card.tsx", "app/api/daily-cost/route.ts",
    "scripts/check-daily-cost.mjs", "scripts/fake-magneto-api-v1108.mjs", "scripts/fixtures/daily-cost-bodies/PROVENANCE.tsv",
  ];
  for (const n of FIXTURES) files.push("scripts/fixtures/daily-cost-bodies/" + n + ".json");
  for (const rel of files) {
    const buf = fs.readFileSync(path.join(root, rel));
    ok(!buf.includes(0x0d), rel + " CR=0");
    const t = buf.toString("utf8");
    ok(!RFC1918.test(t), rel + " leak=0");
    ok(!t.includes(LAN_NEEDLE), rel + " no LAN needle");
  }
}

async function rowDC18(root) {
  if (!POST_BUILD) return "skip";
  const st = path.join(root, ".next", "static");
  ok(fs.existsSync(st), "--post-build needs .next/static (run npm run build first)");
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
  walk(st);
  let sawCard = false;
  for (const p of files) {
    const t = fs.readFileSync(p, "utf8");
    ok(!t.includes(DUMMY) && !t.includes("dummy-v162-not-a-token") && !t.includes(LAN_NEEDLE) && !t.includes("MAGNETO_API_TOKEN="), "leak in " + path.relative(root, p));
    ok(!t.includes(UPSTREAM), "upstream path leak in " + path.relative(root, p));
    if (t.includes("Daily energy cost")) sawCard = true;
  }
  ok(sawCard, "the card is in the client bundle");
  want(sha256Committed(root, "next-env.d.ts"), FROZEN["next-env.d.ts"], "HEAD next-env.d.ts sha256");
}

const ROWS = { DC1: rowDC1, DC2: rowDC2, DC3: rowDC3, DC4: rowDC4, DC5: rowDC5, DC6: rowDC6, DC7: rowDC7, DC8: rowDC8, DC9: rowDC9,
  DC10: rowDC10, DC11: rowDC11, DC12: rowDC12, DC13: rowDC13, DC14: rowDC14, DC15: rowDC15, DC16: rowDC16, DC17: rowDC17, DC18: rowDC18 };

async function run(root, ids) {
  let passed = 0, failed = 0, skipped = 0;
  for (const id of ids) {
    try {
      const r = await ROWS[id](root);
      if (r === "skip") { skipped += 1; console.log(id + " SKIP"); }
      else { passed += 1; console.log(id + " PASS"); }
    } catch (e) {
      failed += 1;
      const msg = String(e && e.message ? e.message : e).split(DUMMY).join("<dummy>").split("\n")[0].slice(0, 220);
      console.log(id + " FAIL " + msg);
    }
  }
  return { passed, failed, skipped };
}

const rootArg = process.argv.find((a) => a.startsWith("--root="));
const only = process.argv.find((a) => a.startsWith("--only="));
const failOnMain = process.argv.includes("--fail-on-main");
if (failOnMain && !rootArg) { console.log("FAIL-ON-MAIN STOP --fail-on-main requires --root=<absolute pre-slice tree>"); process.exit(1); }
const root = rootArg ? rootArg.slice("--root=".length) : rootHere;
if (!path.isAbsolute(root)) { console.log("STOP --root must be absolute"); process.exit(1); }
const ids = only ? [only.slice("--only=".length)] : failOnMain ? FAIL_ON_MAIN_ROWS : rootArg ? BASE_ROWS : HEAD_ROWS;
const res = await run(root, ids);
const total = res.passed + res.failed;
const tag = failOnMain ? "--fail-on-main" : rootArg ? "--root" : "";
console.log("check-daily-cost" + (tag ? " " + tag : "") + ": " + res.passed + "/" + total + " PASS" + (res.skipped ? ", DC18 SKIP" : ""));
process.exit(res.failed ? 1 : 0);
