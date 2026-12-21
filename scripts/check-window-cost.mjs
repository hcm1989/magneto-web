#!/usr/bin/env node
/**
 * CI (v1.102): read-only energy cost in a date range (GET /telemetry/mystique/energy/window/cost via /api/window-cost).
 * Rows WNC1-WNC18. Plain CI has TZ unset; CI also runs TZ=America/Los_Angeles so Lisbon clocks stay labelled.
 * --root=<absolute dir> runs WNC1-WNC17 against another tree. --fail-on-main requires --root and runs only
 * FAIL_ON_MAIN_ROWS (WNC1, WNC10, WNC12, WNC14); on 6d36a3ee88aae18ec52cd5fbeb3fd74ebe39a498 each fails and the run exits 1.
 * --only=WNC5 runs one row. --post-build scans .next/static and fails when it is absent.
 * Built-ins plus the repo's own typescript/react only. Every server binds 127.0.0.1. Dummy token, never printed.
 * Fixtures are verbatim bodies of the real route at magneto-api 617f4166.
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
const DUMMY = "dummy-v1102-not-a-token";
const EM = "\u2014";
const NB = "\u00a0";
const POST_BUILD = process.argv.includes("--post-build");
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/window/cost";
const HOSTILE = "<img src=x onerror=alert(9)>";
const FIXTURES = ["ok-7d", "ok-single-day", "partial-late", "pending-open", "unknown-missing", "unknown-decreased", "dst-spring-23h", "dst-fall-25h", "half-cent-50d"];
const BASE_ROWS = ["WNC1", "WNC2", "WNC3", "WNC4", "WNC5", "WNC6", "WNC7", "WNC8", "WNC9", "WNC10", "WNC11", "WNC12", "WNC13", "WNC14", "WNC15", "WNC16", "WNC17"];
const FAIL_ON_MAIN_ROWS = ["WNC1", "WNC10", "WNC12", "WNC14"];
const HEAD_ROWS = BASE_ROWS.concat(["WNC18"]);
const BODY_KEYS = ["schema_version", "source", "tz", "as_of", "as_of_t", "today", "start", "end", "days", "status", "reason", "late", "priced", "wh", "kwh", "energy_eur", "power_eur", "total_eur", "prices", "snap_start", "snap_end", "snapshots"];
const FROZEN = {
  "next.config.ts": "2fb07abe0dc8a7b3cf9562686edefa14531fb6b1ae8ce5caeebb466361ad55ca",
  "next-env.d.ts": "6363e6e9f553994c4cc027a1c17d2f9ad7816aca947838587b0fae8aaa38cd7e",
  "tsconfig.json": "f9231e4c2e6c7857d2d307424c1c1116c49347fd4d43887f7ce509df7dcc7704",
  "app/layout.tsx": "26e97eef64f5a84c7a695bcdec195a3d92de2d865abf00251bc76e9908c50905",
  "app/auto-refresh.tsx": "d0bd6da98fd68425edea5289218c74a1fcc92878513f3ac442bc769b059f7640",
  "app/strip-nav.tsx": "8a7d6e36ccf9fc345c13049be6eff9bc13c1d528a1268ea37dfad8d87493d477",
  "app/offline-banner.tsx": "2b91329843f4c3975845f5d7960bfcc5c04b8de8ffd6a75ad80d4404a1e7dbbe",
  "app/relay-state-card.tsx": "5f211b58f6e704d3feba982037a832a33759473ff3de183d205adf2ed0f85a8e",
  "app/bill-check-card.tsx": "81155d8e2d55925a4d6259de2b0b2f244c9e6957031cb156e6d8093b570f30de",
  "app/energy-cost-card.tsx": "6e504f174912b2a4019ec8201afdb17c31e1e0a593b8115a570f22171944c8c5",
  "app/mystique-energy-months-card.tsx": "34d8998f38ae849596d6532486c967dd9a1573e6c992c56e9c5fb87e70b57d3b",
  "app/midnights-card.tsx": "fcc98114525193b2e09ee387314de1593aafe524e84727032ae7e1213327b346",
  "app/months-cost-card.tsx": "45b6d90ae4171695a3807c0841d1f5d26c03aa778a73d9b7caa1bf087ab20e2e",
  "app/energy-window-card.tsx": "fcd2f99749c273533e4d8c240f4b899b123f502e92290c7a20dbc141bd6f812d",
  "app/energy-weeks-card.tsx": "3bb21ecd4fc38f3f507f146ba10ea2de038dbaddc94e5a797dff74fb910282b0",
  "app/weeks-cost-card.tsx": "11293e25c838528a901c25fe1de36050de8613a5cffa21eb26545ba94cd1b2a1",
  "app/api/relays/route.ts": "25b482a8a54c249ee701ecf998bbdf0c412140973e3c8de89e54b11c758eed44",
  "app/api/bill-check/route.ts": "d41d166b2d59e986755d15c6ac9ffde179e3e57431949ab576cbc41c3c2de302",
  "app/api/energy-cost/route.ts": "77b4546fe580356324e1161de49b972bd74f63ec1cece6ce6f0f06a3007da4ba",
  "app/api/energy-months/route.ts": "b0717372b05fe069ce8c6a7a651b422db801ba3f5f50cdebcfd829829d65be20",
  "app/api/midnights/route.ts": "a0b7b6cf2a355ac20ed37328a456c62099616da6efb82659fda5a0b9efd18075",
  "app/api/months-cost/route.ts": "52a15d15e5059c253ebb23876f6be52430303ce578e4ce4b24911ea39ca7a084",
  "app/api/energy-window/route.ts": "e2f49944363f5c151587525719f9c6439dfbce6b4f904c4b52d051b6f4956017",
  "app/api/energy-weeks/route.ts": "3a7215a7d62577b7765fde50e8a88342419d21fa53dbf30540bff6ef29f5bce5",
  "app/api/weeks-cost/route.ts": "646f0b000f5fa6cf0a04dee2a6a32b72e4982415730ee0af469072ffa704cf7d",
  "lib/errtext.mjs": "008ee4932ae1a2b6f883db6bf87a2d2a096e4f6a3466a7bd2b7a10bc636d2fc0",
  "lib/eurh.mjs": "ae1651f7fb0f9fcab9e3db7d9c26cd0189885b10fe9479289cef8d674e9c269b",
  "lib/waiting.mjs": "44bcc3405b1dfca0745ba1f87819376293ad9504573a3d07667b4356a2069523",
  "lib/energy-window.mjs": "61f2945a313c9b4284fd4b2ca4de3bad5eec24cefc37e7bbb5693750e32955d5",
  "lib/energy-weeks.mjs": "6642875d01375c86c8133c18771c1e64e06d8a9a05434b1c119943deb997c7f7",
  "lib/months-cost.mjs": "057a5bb8fd31c7cdd74b639d4644d1d2e94bba7d44f5354684b021bc2e5b994b",
  "lib/weeks-cost.mjs": "c65d91eebc6b60f1bcbdfec1b6ab40c63931ad576abb47347f0e444a1adc2f59",
  "energy-window-modules.d.ts": "2c43f8db0b864501667e86316a3bf5820487dbad9294bcf712f25961d355da49",
  "weeks-cost-modules.d.ts": "c2e24a5194a39f1e63226696e403266f44afb11c8835d05de6f623a61b35c787",
  "scripts/check-no-raw-html.mjs": "1a4bb061e296b8c10ac50b3a9ede0687746cb10ca7f084b7d2baf9a7b4ab4e69",
  "scripts/check-title-version.mjs": "beed8485df39df3ef236ea7137fdf5034c184fa6414a0186feb8fdfab736116b",
  "scripts/check-friendly-errors.mjs": "7a1fd5f467030b47650ac1f1aa700adbdc8e8b83ebafa60b330d65a15ccfbc7d",
  "scripts/check-state-persist.mjs": "cd9caa107b32e45ad49b6218fa47ff6cd7098f516df683a52df7da290187b079",
};

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFix = (root, n) => JSON.parse(readText(root, "scripts/fixtures/window-cost-bodies/" + n + ".json"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const sha256File = (root, rel) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex");
async function loadMod(root) {
  const p = path.join(root, "lib/window-cost.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/window-cost.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
function view(m, root, name) {
  const b = readFix(root, name);
  const v = m.normalizeWindowCost(b, b.start, b.end);
  ok(v.ok === true, name + " accepted: " + (v.error || ""));
  return v.view;
}
function show(m, root, name, today) {
  const b = readFix(root, name);
  const day = today || b.today;
  let s = m.stepWindowCost(m.createWindowCostState(), { type: "loading", presets: m.presets(day), today: day, selected: "custom", start: b.start, end: b.end });
  s = m.stepWindowCost(s, { type: "result", input: { ok: true, body: m.pickWindowCost(b) }, start: b.start, end: b.end, wall: Date.UTC(2026, 11, 1, 12, 0, 0) });
  return { state: s, card: m.buildWindowCostCard(s) };
}
function visible(card) {
  const bits = [card.title, card.pill, card.message, card.heading, card.value, card.split, card.kwh, card.days, card.note, card.tzNote, card.skewNote, card.hint, card.footer, card.prices, card.lastGood, card.caption, card.retention, card.customMessage, card.clockNote, card.aria];
  for (const p of card.presets || []) bits.push(p.text);
  for (const line of card.audit || []) bits.push(line);
  return bits.filter((x) => typeof x === "string").join("\n");
}
const eur = (v) => {
  const c = Math.round(v * 100);
  let ip = String(Math.floor(c / 100));
  if (ip.length >= 5) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  return ip + "," + String(c % 100).padStart(2, "0") + NB + "\u20ac";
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wnc-" + process.pid + "-"));
  fs.symlinkSync(path.join(root, "node_modules"), path.join(dir, "node_modules"));
  const tmp = path.join(dir, path.basename(rel).replace(/\.tsx?$/, ".mjs"));
  fs.writeFileSync(tmp, js);
  try { return { mod: await import(pathToFileURL(tmp).href + "?t=" + crypto.randomBytes(4).toString("hex")), tmp, dir }; }
  catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}
function rmTranspiled(loaded) {
  if (loaded && loaded.dir) fs.rmSync(loaded.dir, { recursive: true, force: true });
}

function fakeServer(root) {
  const st = { mode: "ok", hits: [] };
  const server = http.createServer((req, res) => {
    const host = req.headers.host || "";
    st.hits.push({ method: req.method, url: req.url, auth: req.headers.authorization === "Bearer " + DUMMY, host: host.startsWith("127.0.0.1") });
    const send = (code, payload) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(typeof payload === "string" ? payload : JSON.stringify(payload)); };
    if (st.mode === "old") return send(404, { detail: "Not Found" });
    if (req.method !== "GET" || !req.url.startsWith(UPSTREAM + "?")) return send(404, { detail: "Not Found" });
    if (req.headers.authorization !== "Bearer " + DUMMY) return send(401, { detail: "Invalid token" });
    const u = new URL(req.url, "http://127.0.0.1");
    const start = u.searchParams.get("start");
    const end = u.searchParams.get("end");
    if (st.mode === "ok") {
      const hit = FIXTURES.map((n) => readFix(root, n)).find((b) => b.start === start && b.end === end);
      return send(200, hit || readFix(root, "ok-7d"));
    }
    if (st.mode === "wait") return send(503, { detail: "no energy snapshots yet" });
    if (st.mode === "tz") return send(503, { detail: "timezone unavailable" });
    if (st.mode === "503x") return send(503, { detail: HOSTILE });
    if (st.mode === "500") return send(500, { detail: "MAGNETO_API_TOKEN is not configured" });
    if (st.mode === "422s") return send(422, { detail: "bad date" });
    if (st.mode === "422l") return send(422, { detail: [{ msg: HOSTILE }] });
    if (st.mode === "502") return send(502, "Bad Gateway");
    if (st.mode === "garbage") return send(200, "{");
    if (st.mode === "echo") return send(200, readFix(root, "ok-single-day"));
    if (st.mode === "hostile") {
      const b = readFix(root, "unknown-decreased");
      b.reason = HOSTILE;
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

async function rowWNC1(root) {
  const m = await loadMod(root);
  want(m.TITLE, "Energy cost in a date range \u00b7 read-only", "title");
  want(m.CLIENT_TIMEOUT_MS, 10000, "client timeout");
  want(m.MAX_DAYS, 400, "max days");
  want(m.DATE_MIN, "2020-01-01", "min");
  want(m.DATE_MAX, "2100-12-31", "max");
  ok(m.E_OLD_API.includes("0.125.0"), "old-API text names 0.125.0");
  ok(m.E_422.includes("HTTP 422") && m.E_CLOCK.includes("Lisbon calendar unavailable"), "fixed texts");
  const dts = readText(root, "window-cost-modules.d.ts");
  const lib = readText(root, "lib/window-cost.mjs");
  const names = [...lib.matchAll(/^export (?:const|function|async function) (\w+)/gm)].map((x) => x[1]);
  const exported = [...lib.matchAll(/\n  ([A-Za-z0-9_]+),?/g)];
  ok(lib.includes("normalizeWindowCost") && dts.includes("normalizeWindowCost"), "normalize exported");
  for (const n of FIXTURES) {
    const b = readFix(root, n);
    want(Object.keys(b).join(","), BODY_KEYS.join(","), n + " 22 ordered keys");
    const r = m.normalizeWindowCost(b, b.start, b.end);
    ok(r.ok === true, n + " accepted: " + (r.error || ""));
    ok(m.normalizeWindowCost(m.pickWindowCost(b), b.start, b.end).ok === true, n + " picked");
  }
  const seven = readFix(root, "ok-7d");
  want(seven.kwh, 0.2, "ok-7d kwh");
  want(seven.energy_eur, 0.03, "ok-7d energy");
  want(seven.power_eur, 1.98, "ok-7d power");
  want(seven.total_eur, 2.01, "ok-7d total");
  want(readFix(root, "half-cent-50d").power_eur, 14.17, "half-up 50d");
  void names; void exported;
}

async function rowWNC2(root) {
  const m = await loadMod(root);
  want(m.DATE_RE.source, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "ascii class");
  ok(m.DATE_RE.flags === "", "no unicode flag");
  want(m.validateRange("2026-02-30", "2026-03-01").reason, "bad date", "bad date");
  want(m.validateRange("2019-12-31", "2020-01-05").reason, "date out of bounds", "bounds");
  want(m.validateRange("2101-01-05", "2100-12-31").reason, "date out of bounds", "crossed is bounds");
  want(m.validateRange("2026-02-02", "2026-02-01").reason, "end before start", "order after bounds");
  const days400 = m.addDays("2020-01-01", 399);
  const days401 = m.addDays("2020-01-01", 400);
  ok(m.validateRange("2020-01-01", days400).ok === true, "400 allowed");
  want(m.validateRange("2020-01-01", days401).reason, "period too long", "401 rejected");
  want(m.customForm("", "2026-01-01").message, "enter both dates", "empty is the form message");
  ok(!m.DATE_RE.test("\u0662\u0660\u0662\u0666-\u0661\u0661-\u0660\u0661"), "arabic-indic rejected by the class");
}

async function rowWNC3(root) {
  const m = await loadMod(root);
  want(m.lisbonToday(Date.parse("2026-03-29T00:59:59Z")), "2026-03-29", "spring still 29");
  want(m.lisbonToday(Date.parse("2026-03-29T23:00:00Z")), "2026-03-30", "Lisbon midnight");
  want(m.lisbonToday(Date.parse("2026-07-01T23:00:00Z")), "2026-07-02", "summer");
  want(m.lisbonToday(NaN), null, "NaN clock");
  want(m.lisbonToday(() => { throw new Error("clock gone"); }), null, "throwing clock");
  const dec6 = m.presets("2026-12-06");
  want(dec6.yesterday.start, "2026-12-05", "yesterday");
  want(m.inclusiveDays(dec6.last7.start, dec6.last7.end), 7, "last 7 is 7 days");
  want(dec6.last7.scent, "7 closed days", "scent");
  const first = m.presets("2026-12-01");
  ok(first.monthSoFar.disabled === true && first.monthSoFar.start === null, "disabled on the 1st");
  want(dec6.lastMonth.start, "2026-11-01", "last month start");
  want(dec6.lastMonth.end, "2026-11-30", "last month end");
}

async function rowWNC4(root) {
  const m = await loadMod(root);
  const { card } = show(m, root, "ok-7d");
  want(card.stateKey, "ok", "ok state");
  want(card.value, eur(2.01), "headline total");
  ok(card.split.includes(eur(0.03)) && card.split.includes(eur(1.98)), "split");
  want(card.kwh, "0.2 kWh", "kwh dot");
  want(card.days, "7", "days");
  want(card.prices, "EDP tariff (ex-VAT): 0.1638 \u20ac/kWh + 0.2833 \u20ac/day", "tariff caption");
  ok(card.footer === "as of 12:00 (Lisbon)", "as of Lisbon: " + card.footer);
  ok(card.lastGood == null, "last good hidden while data is showing");
  const half = show(m, root, "half-cent-50d").card;
  want(half.value, eur(14.17), "half-up total");
  ok(!/\b0[,.]00\b/.test(half.value), "zero kwh still priced power");
  const part = show(m, root, "partial-late").card;
  ok(part.value.includes("(partial)") && part.pill === "partial", "partial badge");
  const src = codeOf(readText(root, "lib/window-cost.mjs"));
  ok(!/0\.1638\s*\*|\*\s*0\.1638|0\.2833\s*\*|\*\s*0\.2833|kwh\s*\*\s*(?:prices|rate|pr\.)/.test(src), "no client tariff math");
}

async function rowWNC5(root) {
  const m = await loadMod(root);
  const pending = show(m, root, "pending-open").card;
  want(pending.value, EM, "pending dash");
  ok(!pending.value.includes("0") && pending.split == null, "pending never 0,00");
  const miss = show(m, root, "unknown-missing").card;
  want(miss.value, EM, "missing dash");
  ok(miss.note.includes("not stored"), "missing note");
  const dec = show(m, root, "unknown-decreased").card;
  want(dec.value, EM, "decreased dash");
  ok(dec.note.includes("counter went down"), "decreased note");
  ok(!/\b0[,.]00\b/.test(visible(pending) + visible(miss) + visible(dec)), "unpriced never 0,00");
  want(m.fmtEur(null), EM, "fmtEur null");
  ok(m.fmtEur(null) === "\u2014", "fmtEur(null) === em dash");
  ok(m.fmtEur(null) !== "0,00 \u20ac" && m.fmtEur(null) !== "0,00\u00a0\u20ac" && m.fmtEur(null) !== "0.00 \u20ac", "fmtEur(null) !== 0,00 euro");
}

async function rowWNC6(root) {
  const m = await loadMod(root);
  const spring = readFix(root, "dst-spring-23h");
  const fall = readFix(root, "dst-fall-25h");
  ok(spring.snap_start.t.endsWith("+00:00") && spring.snap_end.t.endsWith("+01:00"), "spring offsets");
  ok(fall.snap_start.t.endsWith("+01:00") && fall.snap_end.t.endsWith("+00:00"), "fall offsets");
  const hours = (iso) => Date.parse(iso);
  want((hours(spring.snap_end.t) - hours(spring.snap_start.t)) / 3600000, 23, "23 h spring");
  want((hours(fall.snap_end.t) - hours(fall.snap_start.t)) / 3600000, 25, "25 h fall");
  const sc = show(m, root, "dst-spring-23h").card;
  const fc = show(m, root, "dst-fall-25h").card;
  ok(sc.footer.includes("(Lisbon)") && fc.footer.includes("(Lisbon)"), "DST footers Lisbon");
  ok(visible(sc).includes("00:00 (Lisbon)") && visible(fc).includes("00:00 (Lisbon)"), "snap clocks Lisbon not UTC");
  want(sc.value, eur(1.77), "spring priced");
}

function forgeries(root) {
  const base = () => clone(readFix(root, "ok-7d"));
  const f = [];
  const add = (name, mut) => { const b = base(); mut(b); f.push([name, b]); };
  add("echo start", (b) => { b.start = "2026-11-24"; });
  add("days mismatch", (b) => { b.days = 8; });
  add("vat included", (b) => { b.prices.vat_included = true; });
  add("rate zero", (b) => { b.prices.energy_eur_per_kwh = 0; });
  add("power rate zero", (b) => { b.prices.power_eur_per_day = 0; });
  add("power rate negative", (b) => { b.prices.power_eur_per_day = -0.01; });
  add("priced pending", (b) => { b.status = "pending"; b.priced = true; });
  add("unpriced ok", (b) => { b.priced = false; });
  add("null eur on priced", (b) => { b.energy_eur = null; });
  add("zero eur on pending", (b) => { Object.assign(b, { status: "pending", priced: false, reason: null, late: false, wh: null, kwh: null, energy_eur: 0, power_eur: 0, total_eur: 0, snap_end: null }); });
  add("nan eur", (b) => { b.energy_eur = Number.NaN; });
  add("inf eur", (b) => { b.total_eur = Number.POSITIVE_INFINITY; });
  add("negative eur", (b) => { b.power_eur = -0.01; });
  add("sum mismatch", (b) => { b.total_eur = +(b.total_eur + 0.01).toFixed(2); });
  add("ok with reason", (b) => { b.reason = "missing snapshot"; });
  add("unknown bad reason", (b) => { Object.assign(b, { status: "unknown", priced: false, reason: "nope", wh: null, kwh: null, energy_eur: null, power_eur: null, total_eur: null }); });
  return f;
}

async function rowWNC7(root) {
  const m = await loadMod(root);
  const s2 = clone(readFix(root, "ok-7d")); s2.schema_version = 2;
  want(m.normalizeWindowCost(s2, s2.start, s2.end).error, m.E_SCHEMA, "schema 2");
  for (const [name, b] of forgeries(root)) {
    const r = m.normalizeWindowCost(b, "2026-11-23", "2026-11-29");
    ok(r.ok === false && (r.error === m.E_BAD || r.error === m.E_SCHEMA), "forgery accepted: " + name);
  }
  want(m.normalizeWindowCost(null, "2026-11-23", "2026-11-29").error, m.E_BAD, "null body");
  const pendingReason = clone(readFix(root, "pending-open"));
  pendingReason.reason = "missing snapshot";
  want(m.normalizeWindowCost(pendingReason, pendingReason.start, pendingReason.end).error, m.E_BAD, "pending non-null reason");
  const okBody = readFix(root, "ok-7d");
  const powerZero = clone(okBody);
  powerZero.prices.energy_eur_per_kwh = 0.1638;
  powerZero.prices.power_eur_per_day = 0;
  const powerZeroN = m.normalizeWindowCost(powerZero, powerZero.start, powerZero.end);
  ok(powerZeroN.ok === false && powerZeroN.view == null, "M3 power_eur_per_day 0 rejected");
  const powerNeg = clone(okBody);
  powerNeg.prices.energy_eur_per_kwh = 0.1638;
  powerNeg.prices.power_eur_per_day = -0.01;
  const powerNegN = m.normalizeWindowCost(powerNeg, powerNeg.start, powerNeg.end);
  ok(powerNegN.ok === false && powerNegN.view == null, "M3 power_eur_per_day negative rejected");
  const sumBody = clone(okBody);
  sumBody.energy_eur = okBody.energy_eur;
  sumBody.power_eur = okBody.power_eur;
  sumBody.total_eur = +(okBody.total_eur + 0.01).toFixed(2);
  ok(Number.isFinite(sumBody.energy_eur) && sumBody.energy_eur >= 0, "M8 energy finite non-negative");
  ok(Number.isFinite(sumBody.power_eur) && sumBody.power_eur >= 0, "M8 power finite non-negative");
  ok(Number.isFinite(sumBody.total_eur) && sumBody.total_eur >= 0, "M8 total finite non-negative");
  ok(Math.round(sumBody.energy_eur * 100) + Math.round(sumBody.power_eur * 100) !== Math.round(sumBody.total_eur * 100), "M8 cents do not add up");
  const sumN = m.normalizeWindowCost(sumBody, sumBody.start, sumBody.end);
  ok(sumN.ok === false && sumN.view == null, "M8 energy+power !== total rejected");
}

async function rowWNC8(root) {
  const m = await loadMod(root);
  want(JSON.stringify(m.mapWindowCostHttp(401, "Invalid token")), '{"ok":false,"code":401}', "401 code only");
  want(m.mapWindowCostHttp(404).error, m.E_OLD_API, "404");
  const a = m.mapWindowCostHttp(422, "bad date");
  const b = m.mapWindowCostHttp(422, [{ msg: HOSTILE }]);
  want(a.error, m.E_422, "422 string");
  want(b.error, a.error, "422 list matches string");
  ok(!JSON.stringify(a).includes("bad date") && !JSON.stringify(b).includes("<img"), "422 detail dropped");
  want(m.mapWindowCostHttp(400).error, m.E_400, "400");
  want(m.mapWindowCostHttp(503, "no energy snapshots yet").error, m.E_WAIT, "503 wait");
  want(m.mapWindowCostHttp(503, "timezone unavailable").error, m.E_TZ, "503 tz");
  want(m.mapWindowCostHttp(503, HOSTILE).error, "window cost unavailable (HTTP 503)", "other 503");
  const timeout = new Error("t"); timeout.name = "TimeoutError";
  want(m.catchWindowCost(timeout, false), m.E_TIMEOUT, "timeout");
  want(m.catchWindowCost(new TypeError("fetch failed"), false), m.E_UNREACH, "unreachable");
  want(m.catchWindowCost(new SyntaxError("x"), true), m.E_BAD, "bad json");
  want(m.catchWindowCost(new Error("MAGNETO_API_TOKEN is not set"), false), "MAGNETO_API_TOKEN is not set", "token unset");
  want(m.safeError({ error: HOSTILE }), m.E_UNREACH, "safe drops hostile");
}

async function rowWNC9(root) {
  const m = await loadMod(root);
  const f = await fakeServer(root);
  let loaded = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      loaded = await importTranspiled(root, "lib/magneto.ts");
      const mag = loaded.mod;
      ok(typeof mag.fetchWindowCost === "function", "fetchWindowCost exported");
      const r = await mag.fetchWindowCost("2026-11-23", "2026-11-29");
      ok(r.ok === true && r.body.days === 7, "200 ok");
      want(f.st.hits.length, 1, "one upstream request");
      want(f.st.hits[0].url, UPSTREAM + "?start=2026-11-23&end=2026-11-29", "canonical query");
      ok(f.st.hits[0].auth && f.st.hits[0].method === "GET" && f.st.hits[0].host, "bearer on loopback");
      ok(!JSON.stringify(r).includes(DUMMY), "token not in the result");
      const before = f.st.hits.length;
      await mag.fetchWindowCost("2026-02-30", "2026-03-01");
      await mag.fetchWindowCost("2026-02-02", "2026-02-01");
      want(f.st.hits.length, before, "invalid range makes zero upstream requests");
      const modes = { wait: m.E_WAIT, tz: m.E_TZ, "503x": "window cost unavailable (HTTP 503)", "500": "window cost unavailable (HTTP 500)",
        old: m.E_OLD_API, "422s": m.E_422, "422l": m.E_422, "502": "window cost unavailable (HTTP 502)", garbage: m.E_BAD, echo: m.E_BAD };
      for (const [mode, exp] of Object.entries(modes)) {
        f.st.mode = mode;
        const x = await mag.fetchWindowCost("2026-11-23", "2026-11-29");
        want(x.ok === false && x.error, exp, "mode " + mode);
      }
      f.st.mode = "ok";
      process.env.MAGNETO_API_TOKEN = "dummy-v1102-wrong";
      want(JSON.stringify(await mag.fetchWindowCost("2026-11-23", "2026-11-29")), '{"ok":false,"code":401}', "401 code only");
      const hits = f.st.hits.length;
      process.env.MAGNETO_API_TOKEN = "";
      want(JSON.stringify(await mag.fetchWindowCost("2026-11-23", "2026-11-29")), '{"ok":false,"code":0,"kind":"token_unset"}', "token unset");
      want(f.st.hits.length, hits, "token unset does not call upstream");
    });
  } finally {
    rmTranspiled(loaded);
    await new Promise((res) => f.server.close(res));
  }
}

async function rowWNC10(root) {
  readText(root, "app/api/window-cost/route.ts");
  const f = await fakeServer(root);
  let mag = null;
  let route = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      mag = await importTranspiled(root, "lib/magneto.ts");
      route = await importTranspiled(root, "app/api/window-cost/route.ts", (src) => src.replace('from "@/lib/magneto"', "from " + JSON.stringify(pathToFileURL(mag.tmp).href)));
      const src = codeOf(readText(root, "app/api/window-cost/route.ts"));
      ok(/export async function GET\(/.test(src) && !/export (async )?function (POST|PUT|PATCH|DELETE)/.test(src), "GET only");
      ok(src.includes('export const dynamic = "force-dynamic"') && src.includes('"Cache-Control": "no-store"'), "dynamic, no-store");
      const get = (q) => route.mod.GET(new Request("http://localhost:3000/api/window-cost" + q));
      for (const q of ["", "?start=2026-11-23", "?start=2026-11-23&start=2026-11-24&end=2026-11-29", "?start=2026-02-30&end=2026-03-01", "?start=2026-11-29&end=2026-11-23"]) {
        const r = await get(q);
        want(r.status, 400, "400 for " + q);
        const body = await r.json();
        want(body.code, 400, "N-3 code 400");
        want(body.error, "window cost unavailable (HTTP 400)", "400 text");
      }
      want(f.st.hits.length, 0, "a 400 never reaches Magneto");
      const good = await get("?start=2026-11-23&end=2026-11-29&injected=1");
      ok(good.status === 200 && (await good.json()).ok === true, "valid is 200");
      want(f.st.hits[0].url, UPSTREAM + "?start=2026-11-23&end=2026-11-29", "extra params not forwarded");
      want(good.headers.get("cache-control"), "no-store", "no-store header");
    });
  } finally {
    rmTranspiled(route);
    rmTranspiled(mag);
    await new Promise((res) => f.server.close(res));
  }
}

function abortError() {
  const e = new Error("The operation was aborted");
  e.name = "AbortError";
  return e;
}

async function rowWNC11(root) {
  const m = await loadMod(root);
  const lib = codeOf(readText(root, "lib/window-cost.mjs"));
  ok(!lib.includes("process.env") && !lib.includes(UPSTREAM) && !/from\s+["'][^"']*magneto/.test(lib) && !/eurh/.test(lib), "client lib has no env, path, eurh, or server import");
  ok(!/\bsetTimeout\b|\bsetInterval\b|visibilitychange/.test(lib), "no timer chain and no visibility listener");
  const issue = lib.slice(lib.indexOf("async function issue"));
  const guardAt = issue.indexOf("if (id !== gen || stopped) return;");
  const mapAt = issue.indexOf("fixedError(");
  ok(guardAt > issue.indexOf("catch (e)") && mapAt > guardAt, "gen check runs before error mapping");
  const cards = [];
  const watch = m.createWindowCostController({
    nowFn: () => Date.parse("2026-12-06T12:00:00Z"),
    wallFn: () => Date.UTC(2026, 11, 6, 12, 0, 0),
    fetchFn: (start, end, signal) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(abortError()));
      if (start === "2026-12-05") resolve({ ok: true, body: m.pickWindowCost(readFix(root, "ok-single-day")) });
    }),
    onCard: (c) => cards.push(c),
  });
  const first = watch.start();
  await watch.select("yesterday");
  await first;
  ok(!cards.some((c) => visible(c).includes("window cost timeout")), "superseded abort is not a timeout");
  const dropCards = [];
  let stepN = 0;
  const drop = m.createWindowCostController({
    nowFn: () => Date.parse("2026-12-02T12:00:00Z"),
    wallFn: () => Date.UTC(2026, 11, 2, 12, 0, 0),
    fetchFn: async () => {
      stepN += 1;
      if (stepN === 1) return { ok: true, body: m.pickWindowCost(readFix(root, "ok-7d")) };
      return { ok: false, code: 0, error: m.E_UNREACH };
    },
    onCard: (c) => dropCards.push(c),
  });
  drop.setCustom("2026-11-23", "2026-11-29");
  await drop.apply();
  ok(dropCards.some((c) => c.value === eur(2.01)), "EUR shown first");
  await drop.again();
  const last = dropCards[dropCards.length - 1];
  ok(last.stateKey === "error" && last.value == null && !visible(last).includes(eur(2.01)), "a failure drops the old EUR");
  ok(last.lastGood && last.lastGood.includes("(Lisbon)"), "last good kept after unreachable");
  const unauthCards = [];
  let n401 = 0;
  const unauth = m.createWindowCostController({
    nowFn: () => Date.parse("2026-12-02T12:00:00Z"),
    wallFn: () => Date.UTC(2026, 11, 2, 12, 0, 0),
    fetchFn: async () => {
      n401 += 1;
      if (n401 === 1) return { ok: true, body: m.pickWindowCost(readFix(root, "ok-7d")) };
      return { ok: false, code: 401 };
    },
    onCard: (c) => unauthCards.push(c),
  });
  unauth.setCustom("2026-11-23", "2026-11-29");
  await unauth.apply();
  await unauth.again();
  const gone = unauthCards[unauthCards.length - 1];
  ok(gone.stateKey === "unauth" && gone.value == null && gone.lastGood == null, "401 wipes EUR and last good");
  ok(unauth.getState().everGood === false, "401 clears everGood");
}

async function rowWNC12(root) {
  const page = readText(root, "app/page.tsx");
  ok(page.split('import WindowCostCard from "./window-cost-card";').length === 2, "page imports the card once");
  const code = codeOf(page);
  ok(code.split("<WindowCostCard />").length === 2, "rendered once");
  ok(/<EnergyWindowCard \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<WindowCostCard \/>/.test(page), "after energy window");
  ok(!page.includes("fetchWindowCost"), "page does not call the fetcher");
  const card = readText(root, "app/window-cost-card.tsx");
  ok(card.startsWith('"use client";'), "client component");
  ok(card.includes('data-window-cost="1"'), "data attr");
  const cc = codeOf(card);
  ok((cc.match(/fetch\(/g) || []).length === 1, "one fetch");
  ok(!/setInterval|setTimeout|localStorage|sessionStorage|router\.refresh|magneto-refresh|NEXT_PUBLIC|dangerouslySetInnerHTML|<style/.test(cc), "no tick, no storage, no raw html");
  ok(!cc.includes("@/lib/magneto"), "card never imports the server client");
  const bodySrc = card.slice(card.indexOf("export default function"));
  const effectAt = bodySrc.indexOf("useEffect(");
  ok(effectAt > 0 && !/lisbonToday|presets\(/.test(bodySrc.slice(0, effectAt)), "presets are not resolved during render");
  const lib = codeOf(readText(root, "lib/window-cost.mjs"));
  ok(!lib.includes(UPSTREAM) && !cc.includes(UPSTREAM), "upstream path stays off the client");
  ok(!lib.includes(LAN_NEEDLE) && !cc.includes(LAN_NEEDLE), "no LAN address");
  const mag = readText(root, "lib/magneto.ts");
  ok(mag.includes("export async function fetchWindowCost("), "fetcher present");
  ok(mag.includes('"/telemetry/mystique/energy/window/cost?start=" + v.start + "&end=" + v.end'), "upstream rebuilt from the two strings");
}

async function rowWNC13(root) {
  const m = await loadMod(root);
  const req = createRequire(path.join(root, "package.json"));
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const loaded = await importTranspiled(root, "app/window-cost-card.tsx");
  try {
    const View = loaded.mod.WindowCostCardView;
    const html = (card) => renderToStaticMarkup(React.createElement(View, { card }));
    const okc = show(m, root, "ok-7d").card;
    const y = html(okc);
    ok(y.includes('data-window-cost="1"') && y.includes('data-state="ok"'), "ok render");
    ok(y.includes("<details") && y.includes("How this was measured"), "closed details");
    ok(!/<details[^>]*\bopen\b/.test(y), "details closed");
    ok(y.includes(eur(2.01)) && y.includes("0.2 kWh") && y.includes("0.1638"), "worked totals rendered");
    ok(y.includes("vacuously true"), "vacuous note");
    ok(!/<img/.test(y) && !y.includes("dangerously"), "no raw html");
    const pending = html(show(m, root, "pending-open").card);
    ok(pending.includes(EM) && !/\b0[,.]00\b/.test(pending), "pending dash");
    const loading = renderToStaticMarkup(React.createElement(loaded.mod.default));
    ok(loading.includes("loading") && loading.includes('data-state="idle"'), "default export idle loading");
  } finally {
    rmTranspiled(loaded);
  }
}

async function rowWNC14(root) {
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.25.0", "package.json");
  want(lock.version + "|" + lock.packages[""].version, "0.25.0|0.25.0", "lock");
  const page = readText(root, "app/page.tsx");
  want(page.split('title: "Magneto \u2014 v0.25.0"').length - 1, 1, "title");
  ok(page.includes("web v0.25.0)"), "subtitle");
  want(JSON.stringify(pkg.dependencies), '{"next":"^15.0.0","react":"^19.0.0","react-dom":"^19.0.0"}', "no new deps");
}

async function rowWNC15(root) {
  const ci = readText(root, ".github/workflows/ci.yml").split("\n").map((l) => l.trim());
  ok(ci.includes("- run: node scripts/check-window-cost.mjs"), "plain step");
  ok(ci.includes("- run: TZ=America/Los_Angeles node scripts/check-window-cost.mjs"), "TZ step");
  ok(ci.includes("- name: WNC1 WNC10 WNC12 WNC14 must fail on 6d36a3ee (fail-on-main)"), "fail-on-main step");
  ok(ci.includes("WNC_BASE: 6d36a3ee88aae18ec52cd5fbeb3fd74ebe39a498"), "fail-on-main pin");
  const iPost = ci.indexOf("- run: node scripts/check-window-cost.mjs --post-build");
  ok(iPost > ci.indexOf("- run: npm run build"), "--post-build after the build");
  const fx = readText(root, "scripts/fixtures/window-cost-bodies/PROVENANCE.tsv");
  for (const n of FIXTURES) ok(fx.includes(n + ".json\t"), "provenance " + n);
  ok(fs.existsSync(path.join(root, "scripts/fake-magneto-api-v1102.mjs")), "fake api present");
  const readme = readText(root, "README.md");
  ok(readme.includes("## v1.102") && readme.includes("0.25.0") && readme.includes("<WindowCostCard />") && readme.includes("/api/window-cost"), "readme v1.102");
  ok(readme.includes("## v1.99") && readme.includes("Package **0.24.0**"), "historical v1.99 line kept");
}

function sha256Committed(root, rel) {
  const r = spawnSync("git", ["-C", root, "show", "HEAD:" + rel], { encoding: "buffer" });
  if (r.status !== 0) throw new Error(rel + " git show failed");
  return crypto.createHash("sha256").update(r.stdout).digest("hex");
}

async function rowWNC16(root) {
  const names = Object.keys(FROZEN);
  want(names.length, 38, "38 frozen files");
  for (const [rel, pin] of Object.entries(FROZEN)) {
    if (POST_BUILD && rel === "next-env.d.ts") {
      want(sha256Committed(root, rel), pin, rel + " committed sha256");
      continue;
    }
    want(sha256File(root, rel), pin, rel + " sha256");
  }
}

async function rowWNC17(root) {
  const m = await loadMod(root);
  const cards = [];
  const ctrl = m.createWindowCostController({
    nowFn: () => { throw new Error("clock gone"); },
    fetchFn: async () => ({ ok: false, code: 500, error: "window cost unavailable (HTTP 500)" }),
    onCard: (c) => cards.push(c),
  });
  const started = ctrl.start();
  ok(started && typeof started.then === "function", "start returns a Promise");
  await started;
  const v = cards[cards.length - 1];
  want(v.message, m.E_CLOCK, "clock sentence");
  ok(v.presets.length === 4 && v.presets.every((b) => b.disabled), "label-only disabled presets");
  const loaded = await importTranspiled(root, "app/window-cost-card.tsx");
  try {
    const req = createRequire(path.join(root, "package.json"));
    const React = req("react");
    const { renderToStaticMarkup } = req("react-dom/server");
    const html = renderToStaticMarkup(React.createElement(loaded.mod.WindowCostCardView, { card: v, onAgain: () => {} }));
    ok(html.includes("window cost: Lisbon calendar unavailable"), "clock text rendered");
    ok(html.includes("Check again"), "retry button");
  } finally {
    rmTranspiled(loaded);
  }
}

async function rowWNC18(root) {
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
    if (t.includes("Energy cost in a date range")) sawCard = true;
  }
  ok(sawCard, "the card is in the client bundle");
}

const ROWS = { WNC1: rowWNC1, WNC2: rowWNC2, WNC3: rowWNC3, WNC4: rowWNC4, WNC5: rowWNC5, WNC6: rowWNC6, WNC7: rowWNC7, WNC8: rowWNC8, WNC9: rowWNC9,
  WNC10: rowWNC10, WNC11: rowWNC11, WNC12: rowWNC12, WNC13: rowWNC13, WNC14: rowWNC14, WNC15: rowWNC15, WNC16: rowWNC16, WNC17: rowWNC17, WNC18: rowWNC18 };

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
console.log("check-window-cost" + (tag ? " " + tag : "") + ": " + res.passed + "/" + total + " PASS" + (res.skipped ? ", WNC18 SKIP" : ""));
process.exit(res.failed ? 1 : 0);
