#!/usr/bin/env node
/**
 * CI (v1.99): read-only weekly EUR cost card (GET /telemetry/mystique/energy/weeks/cost via /api/weeks-cost).
 * Rows WC1-WC16. Plain CI has TZ unset; CI also runs TZ=America/Los_Angeles so Lisbon clocks stay labelled.
 * --root=<absolute dir> runs WC1-WC15 against another tree. --fail-on-main requires --root and runs only
 * FAIL_ON_MAIN_ROWS (WC1, WC10, WC12, WC14); on 234e2eefa9228eb8aee28b757cc79c978ee8f390 each fails and the run exits 1.
 * --only=WC5 runs one row. --post-build scans .next/static and fails when it is absent.
 * Built-ins plus the repo's own typescript/react only. Every server binds 127.0.0.1. Dummy token, never printed.
 * Fixtures are verbatim bodies of the real route at magneto-api 36928ed4.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootHere = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DUMMY = "dummy-v199-not-a-token";
const EM = "\u2014";
const NB = "\u00a0";
const POST_BUILD = process.argv.includes("--post-build");
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/weeks/cost";
const HOSTILE = "<img src=x onerror=alert(9)>";
const FIXTURES = ["ok-8", "ok-13", "young-26", "young-57", "partial", "pending", "unknown-missing", "unknown-decreased",
  "monday-zero", "vacuous", "stale", "dst-oct", "dst-mar"];
const BASE_ROWS = ["WC1", "WC2", "WC3", "WC4", "WC5", "WC6", "WC7", "WC8", "WC9", "WC10", "WC11", "WC12", "WC13", "WC14", "WC15"];
const FAIL_ON_MAIN_ROWS = ["WC1", "WC10", "WC12", "WC14"];
const HEAD_ROWS = BASE_ROWS.concat(["WC16"]);
const CLOCK = { mono: 1000, wall: Date.UTC(2026, 11, 9, 12, 0, 0) };

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFix = (root, n) => JSON.parse(readText(root, "scripts/fixtures/weeks-cost-bodies/" + n + ".json"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
async function loadMod(root) {
  const p = path.join(root, "lib/weeks-cost.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/weeks-cost.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
function view(m, root, name) {
  const b = readFix(root, name);
  const v = m.normalizeWeeksCost(b, b.weeks_requested);
  ok(v.ok === true, name + " accepted: " + (v.error || ""));
  return v.view;
}
function show(m, root, name, clock = CLOCK) {
  const b = readFix(root, name);
  const state = m.stepWeeksCost(null, { ok: true, body: m.pickWeeksCost(b) }, clock, b.weeks_requested);
  return { state, card: m.buildWeeksCostCard(state, clock.mono) };
}
function visible(card) {
  const bits = [card.title, card.pill, card.message, card.total, card.footer, card.prices, card.kept, card.lastGood, card.aria, card.tooltip, card.caption, card.olderLabel, card.staleNote, card.switching];
  if (card.collapsed) bits.push(card.collapsed.text);
  for (const r of (card.recent || []).concat(card.older || [])) bits.push(r.label, r.value, r.note, r.title, r.aria, r.kwh, r.energy, r.power, r.total);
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wc-" + process.pid + "-"));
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
    const n = Number(new URL(req.url, "http://127.0.0.1").searchParams.get("weeks"));
    if (st.mode === "ok") {
      const name = n === 13 ? "ok-13" : n === 57 ? "young-57" : n === 26 ? "young-26" : "ok-8";
      return send(200, readFix(root, name));
    }
    if (st.mode === "wait") return send(503, { detail: "no energy snapshots yet" });
    if (st.mode === "tz") return send(503, { detail: "timezone unavailable" });
    if (st.mode === "503x") return send(503, { detail: HOSTILE });
    if (st.mode === "500") return send(500, { detail: "MAGNETO_API_TOKEN is not configured" });
    if (st.mode === "422") return send(422, { detail: [{ msg: HOSTILE }] });
    if (st.mode === "502") return send(502, "Bad Gateway");
    if (st.mode === "garbage") return send(200, "{");
    if (st.mode === "echo") return send(200, readFix(root, "ok-13"));
    if (st.mode === "hostile") {
      const b = readFix(root, "unknown-decreased");
      const i = b.weeks.findIndex((r) => r.status === "unknown");
      b.weeks[i].reason = HOSTILE;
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

async function rowWC1(root) {
  const m = await loadMod(root);
  want(m.TITLE, "Energy cost by week \u00b7 read-only", "title");
  want(JSON.stringify(m.WEEK_CHOICES), "[8,13,26,57]", "choices");
  want(m.WEEKS_DEFAULT, 8, "default");
  want(m.WEEKS_MAX, 57, "max");
  want(m.WEEKS_COST_POLL_MS, 300000, "poll");
  ok(m.E_OLD_API.includes("0.124.0"), "old-API text names 0.124.0");
  want(m.PENDING_NOTE, "pending \u00b7 waiting for Monday reading", "pending label");
  want(m.VACUOUS_NOTE, "no priced week yet \u00b7 waiting for Monday snapshots", "vacuous");
  const dts = readText(root, "weeks-cost-modules.d.ts");
  const lib = readText(root, "lib/weeks-cost.mjs");
  const names = [...lib.matchAll(/^export (?:const|function|async function) (\w+)/gm)].map((x) => x[1]);
  ok(names.length >= 30, "exports found");
  for (const n of names) ok(new RegExp("export (?:const|function) " + n + "\\b").test(dts), "d.ts declares " + n);
  for (const n of FIXTURES) {
    const b = readFix(root, n);
    want(b.weeks.length, b.weeks_requested, n + " row count");
    const r = m.normalizeWeeksCost(b, b.weeks_requested);
    ok(r.ok === true, n + " accepted");
    ok(m.normalizeWeeksCost(m.pickWeeksCost(b), b.weeks_requested).ok === true, n + " picked accepted");
    ok(!("snap_start" in b.weeks[0]) && !("snap_end" in b.weeks[0]), n + " no snap keys");
  }
  const worked = readFix(root, "ok-8");
  want(worked.totals.kwh, 64.2, "worked kwh");
  want(worked.totals.energy_eur, 10.52, "worked energy");
  want(worked.totals.power_eur, 14.43, "worked power");
  want(worked.totals.total_eur, 24.95, "worked total");
}

async function rowWC2(root) {
  const m = await loadMod(root);
  want(m.parseWeeks([]), 8, "missing = 8");
  for (const s of ["1", "8", "13", "26", "57", "9", "40"]) want(m.parseWeeks([s]), Number(s), "accept " + s);
  for (const s of ["0", "58", "abc", "08", "8_0", " 8", "8 ", "+8", "-1", "1e1", "1.5", "", "57.0", "100"]) want(m.parseWeeks([s]), null, "reject " + JSON.stringify(s));
  want(m.parseWeeks(["8", "8"]), null, "repeated");
  ok(m.WEEKS_RE.test("57") && !m.WEEKS_RE.test("58") && !m.WEEKS_RE.test("0") && !m.WEEKS_RE.test("08"), "regex 1..57");
  want(m.parseWeeks("8"), null, "not an array");
}

async function rowWC3(root) {
  const m = await loadMod(root);
  want(m.isoWeekLabel("2026-10-19"), "2026-W43", "W43");
  want(m.isoWeekLabel("2026-12-07"), "2026-W50", "W50");
  want(m.isoWeekLabel("2026-12-28"), "2026-W53", "W53");
  const v = view(m, root, "ok-8");
  want(v.rows.map((r) => r.week).join(","), "2026-W43,2026-W44,2026-W45,2026-W46,2026-W47,2026-W48,2026-W49,2026-W50", "contiguous");
  for (const r of v.rows) want(m.isoWeekLabel(r.startDay), r.week, "label vs start " + r.week);
}

async function rowWC4(root) {
  const m = await loadMod(root);
  const { card } = show(m, root, "ok-8");
  want(card.stateKey, "ok", "ok state");
  want(card.recent.length, 3, "newest 3 visible");
  want(card.recent[0].key, "2026-W50", "newest first");
  want(card.older.length, 8, "details lists all 8");
  want(card.older[0].key, "2026-W50", "details newest first");
  want(card.olderLabel, "All 8 weeks \u00b7 week by week", "details label");
  ok(card.total === "8 of 8 weeks priced \u00b7 64.2 kWh \u00b7 " + eur(24.95) + " (" + eur(10.52) + " energy + " + eur(14.43) + " power)", "totals line: " + card.total);
  want(card.prices, "EDP tariff (ex-VAT): 0,1638" + NB + "\u20ac/kWh + 0,2833" + NB + "\u20ac/day \u00b7 bill-check rounding", "prices footer");
  ok(card.footer === "as of 12:00 (Lisbon)", "as of Lisbon: " + card.footer);
  const y = show(m, root, "young-57").card;
  want(y.collapsed && y.collapsed.count, 48, "48 before-history weeks fold at 57");
  ok(y.collapsed.text.startsWith("48 earlier weeks before history"), "collapsed text");
  want(m.leadingGap(view(m, root, "ok-13")) >= 2, true, "ok-13 leading run");
  want(m.leadingGap(view(m, root, "young-26")) >= 2, true, "young-26 leading run");
  const vac = show(m, root, "vacuous").card;
  want(vac.stateKey, "empty", "vacuous state");
  want(vac.total, null, "vacuous hides numeric totals");
  want(vac.message, m.VACUOUS_NOTE, "vacuous note");
  ok(!/\b0[,.]00\b/.test(visible(vac)), "vacuous never 0,00");
  const st = show(m, root, "stale").card;
  ok(st.staleNote && st.staleNote.includes("2026-11-20") && st.staleNote.includes("2026-12-09"), "stale note: " + st.staleNote);
  const one = clone(readFix(root, "ok-8"));
  Object.assign(one.weeks[0], { status: "unknown", reason: "missing snapshot", days_covered: null, wh: null, kwh: null, energy_eur: null, power_eur: null, total_eur: null });
  one.snapshots.first_day = one.weeks[1].start_day;
  one.totals.weeks_ok -= 1; one.totals.weeks_unknown += 1; one.totals.weeks_priced -= 1; one.totals.weeks_unpriced += 1;
  one.totals.kwh = Math.round((one.totals.kwh - one.weeks[0].kwh) * 10) / 10;
  // rebuild totals from remaining priced rows using API values already on the fixture after mutation is messy; instead drop via unknown and recompute from remaining
  const priced = one.weeks.filter((w) => w.total_eur !== null);
  one.totals.kwh = Math.round(priced.reduce((s, w) => s + w.kwh, 0) * 10) / 10;
  one.totals.energy_eur = Math.round(priced.reduce((s, w) => s + w.energy_eur, 0) * 100) / 100;
  one.totals.power_eur = Math.round(priced.reduce((s, w) => s + w.power_eur, 0) * 100) / 100;
  one.totals.total_eur = Math.round(priced.reduce((s, w) => s + w.total_eur, 0) * 100) / 100;
  const lone = m.normalizeWeeksCost(one, 8);
  ok(lone.ok === true, "lone before-history accepted: " + (lone.error || ""));
  want(m.leadingGap(lone.view), 1, "lone before-history week");
  ok(m.buildWeeksCostCard(m.stepWeeksCost(null, { ok: true, body: m.pickWeeksCost(one) }, CLOCK, 8), CLOCK.mono).collapsed === null, "lone week is not folded");
}

async function rowWC5(root) {
  const m = await loadMod(root);
  const b = readFix(root, "ok-8");
  const { card } = show(m, root, "ok-8");
  const api = b.weeks.slice().reverse();
  for (let i = 0; i < 8; i++) {
    want(card.older[i].key, api[i].week, "order " + i);
    want(card.older[i].value, eur(api[i].total_eur), "verbatim total " + api[i].week);
    want(card.older[i].energy, eur(api[i].energy_eur), "verbatim energy " + api[i].week);
    want(card.older[i].power, eur(api[i].power_eur), "verbatim power " + api[i].week);
    ok(card.older[i].note.startsWith(api[i].kwh.toFixed(1) + " kWh"), "kwh dot " + api[i].week);
  }
  want(card.older.find((r) => r.key === "2026-W49").value, "3,47" + NB + "\u20ac", "3,47 €");
  want(card.older.find((r) => r.key === "2026-W50").value, "1,00" + NB + "\u20ac", "1,00 €");
  const p = show(m, root, "pending").card;
  ok(p.older.some((r) => r.status === "pending" && r.value === EM && r.note === m.PENDING_NOTE), "pending dash + Monday label");
  ok(!p.older.some((r) => r.status === "pending" && /0[,.]00/.test(r.value)), "pending never 0,00");
  const mon = show(m, root, "monday-zero").card;
  const cur = mon.older.find((r) => r.key === "2026-W50");
  want(cur.value, EM, "Monday dash");
  ok(!/0[,.]00/.test(cur.value + cur.note), "Monday never 0,00");
  const miss = show(m, root, "unknown-missing").card;
  ok(miss.older.some((r) => r.note === "unknown \u00b7 missing snapshot" && r.value === EM), "missing snapshot");
  const dec = show(m, root, "unknown-decreased").card;
  ok(dec.older.some((r) => r.note === "unknown \u00b7 counter decreased" && r.value === EM), "counter decreased");
  const part = show(m, root, "partial").card;
  ok(part.older.some((r) => r.status === "partial" && r.note.includes("late snapshot")), "partial note");
  const last = m.buildWeeksCostCard(m.stepWeeksCost(null, { ok: true, body: m.pickWeeksCost(b) }, CLOCK, 8), CLOCK.mono);
  ok(last.footer.includes("(Lisbon)"), "footer Lisbon");
  const keptState = m.stepWeeksCost(m.stepWeeksCost(null, { ok: true, body: m.pickWeeksCost(b) }, CLOCK, 8), null, { mono: 2000, wall: CLOCK.wall + 1000 }, 8);
  const kept = m.buildWeeksCostCard(keptState, 2000);
  ok(kept.kept && kept.kept.includes("(Lisbon)") && /last good \d\d:\d\d:\d\d \(Lisbon\)/.test(kept.kept), "last good Lisbon: " + kept.kept);
}

async function rowWC6(root) {
  const m = await loadMod(root);
  for (const [name, week] of [["dst-oct", "2026-W43"], ["dst-mar", "2026-W13"]]) {
    const b = readFix(root, name);
    const row = b.weeks.find((w) => w.week === week);
    ok(row && row.days_in_week === 7 && row.days_covered === 7 && row.power_eur === 1.98, name + " 7-day power 1.98");
    ok(!("snap_start" in row) && !("snap_end" in row), name + " no snap keys");
    const v = view(m, root, name);
    const vr = v.rows.find((r) => r.week === week);
    want(vr.daysCovered, 7, name + " daysCovered");
    want(vr.powerC, 198, name + " power cents");
  }
}

function forgeries(root) {
  const base = () => clone(readFix(root, "ok-8"));
  const f = [];
  const add = (name, mut, req) => { const b = base(); mut(b); f.push([name, b, req || 8]); };
  add("weeks_requested echo", (b) => { b.weeks_requested = 9; });
  add("asked 13 got 8", () => {}, 13);
  add("row dropped", (b) => { b.weeks.shift(); });
  add("label wrong", (b) => { b.weeks[3].week = "2026-W47"; });
  add("vat included", (b) => { b.prices.vat_included = true; });
  add("vat not boolean", (b) => { b.prices.vat_included = "false"; });
  add("rate zero", (b) => { b.prices.energy_eur_per_kwh = 0; });
  add("pending with reason", (b) => {
    const w = b.weeks[7];
    Object.assign(w, { status: "pending", reason: "missing snapshot", days_covered: null, wh: null, kwh: null, energy_eur: null, power_eur: null, total_eur: null });
    b.totals.weeks_in_progress -= 1; b.totals.weeks_pending += 1; b.totals.weeks_priced -= 1; b.totals.weeks_unpriced += 1;
  });
  add("ok with reason", (b) => { b.weeks[1].reason = "missing snapshot"; });
  add("total != energy + power", (b) => { b.weeks[1].total_eur = Math.round(b.weeks[1].total_eur * 100 + 1) / 100; });
  add("totals do not add up", (b) => { b.totals.total_eur = Math.round(b.totals.total_eur * 100 + 1) / 100; });
  add("EUR on unknown", (b) => {
    const w = b.weeks[1];
    Object.assign(w, { status: "unknown", reason: "missing snapshot", days_covered: null, wh: null, kwh: null });
  });
  add("3-decimal EUR", (b) => { b.weeks[1].power_eur = b.weeks[1].power_eur + 0.001; });
  add("null EUR on priced", (b) => { b.weeks[1].energy_eur = null; });
  return f;
}

async function rowWC7(root) {
  const m = await loadMod(root);
  const s2 = clone(readFix(root, "ok-8")); s2.schema_version = 2;
  want(m.normalizeWeeksCost(s2, 8).error, m.E_SCHEMA, "schema 2");
  for (const [name, b, req] of forgeries(root)) {
    const r = m.normalizeWeeksCost(b, req);
    ok(r.ok === false && r.error === m.E_BAD, "forgery accepted: " + name);
  }
  want(m.normalizeWeeksCost(null, 8).error, m.E_BAD, "null body");
  const pendingReason = clone(readFix(root, "pending"));
  const ip = pendingReason.weeks.findIndex((r) => r.status === "pending");
  pendingReason.weeks[ip].reason = "missing snapshot";
  want(m.normalizeWeeksCost(pendingReason, 8).error, m.E_BAD, "N-2 pending non-null reason");
  const vat = clone(readFix(root, "ok-8")); vat.prices.vat_included = true;
  want(m.normalizeWeeksCost(vat, 8).error, m.E_BAD, "N-1 vat_included true");
}

async function rowWC8(root) {
  const m = await loadMod(root);
  want(JSON.stringify(m.mapWeeksCostHttp(401)), '{"ok":false,"code":401}', "401 code only");
  want(m.mapWeeksCostHttp(404).error, m.E_OLD_API, "404");
  want(m.mapWeeksCostHttp(503, "no energy snapshots yet").error, m.E_WAIT, "empty");
  want(m.mapWeeksCostHttp(503, "timezone unavailable").error, m.E_TZ, "tz");
  want(m.mapWeeksCostHttp(503, HOSTILE).error, "weeks cost unavailable (HTTP 503)", "other 503");
  const timeout = new Error("t"); timeout.name = "TimeoutError";
  want(m.catchWeeksCost(timeout, false), m.E_TIMEOUT, "timeout");
  want(m.catchWeeksCost(new TypeError("fetch failed"), false), m.E_UNREACH, "unreachable");
  want(m.catchWeeksCost(new SyntaxError("x"), true), m.E_BAD, "bad json");
  want(m.catchWeeksCost(new Error("MAGNETO_API_TOKEN is not set"), false), "MAGNETO_API_TOKEN is not set", "token unset");
  want(m.catchWeeksCost(new Error(HOSTILE), false), m.E_UNREACH, "thrown never shown");
}

async function rowWC9(root) {
  const m = await loadMod(root);
  const f = await fakeServer(root);
  let loaded = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      loaded = await importTranspiled(root, "lib/magneto.ts");
      const mag = loaded.mod;
      ok(typeof mag.fetchWeeksCost === "function", "fetchWeeksCost exported");
      const r = await mag.fetchWeeksCost(8);
      ok(r.ok === true && r.body.weeks.length === 8, "200 ok");
      want(f.st.hits.length, 1, "one upstream request");
      want(f.st.hits[0].url, UPSTREAM + "?weeks=8", "canonical query");
      ok(f.st.hits[0].auth && f.st.hits[0].method === "GET" && f.st.hits[0].host, "bearer on loopback");
      ok(!JSON.stringify(r).includes(DUMMY), "token not in the result");
      ok(!("source" in r.body) && !("tz" in r.body), "pick drops unconsumed keys");
      const before = f.st.hits.length;
      for (const bad of [0, 58, 8.5, NaN, -1]) want((await mag.fetchWeeksCost(bad)).error, "weeks cost unavailable (HTTP 400)", "reject " + bad);
      want(f.st.hits.length, before, "invalid n makes zero upstream requests");
      const modes = { wait: m.E_WAIT, tz: m.E_TZ, "503x": "weeks cost unavailable (HTTP 503)", "500": "weeks cost unavailable (HTTP 500)",
        old: m.E_OLD_API, "422": "weeks cost unavailable (HTTP 422)", "502": "weeks cost unavailable (HTTP 502)", garbage: m.E_BAD, echo: m.E_BAD };
      for (const [mode, exp] of Object.entries(modes)) {
        f.st.mode = mode;
        const x = await mag.fetchWeeksCost(8);
        want(x.ok === false && x.error, exp, "mode " + mode);
      }
      f.st.mode = "hostile";
      const h = await mag.fetchWeeksCost(8);
      ok(h.ok === true, "hostile unknown accepted after pick");
      ok(!JSON.stringify(h).includes("<img") && !JSON.stringify(h).includes("onerror"), "hostile reason not on the wire");
      f.st.mode = "ok";
      process.env.MAGNETO_API_TOKEN = "dummy-v199-wrong";
      want(JSON.stringify(await mag.fetchWeeksCost(8)), '{"ok":false,"code":401}', "401 code only");
      const hits = f.st.hits.length;
      process.env.MAGNETO_API_TOKEN = "";
      want(JSON.stringify(await mag.fetchWeeksCost(8)), '{"ok":false,"code":0,"kind":"token_unset"}', "token unset");
      want(f.st.hits.length, hits, "token unset does not call upstream");
    });
  } finally {
    rmTranspiled(loaded);
    await new Promise((res) => f.server.close(res));
  }
}

async function rowWC10(root) {
  readText(root, "app/api/weeks-cost/route.ts");
  const f = await fakeServer(root);
  let mag = null;
  let route = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      mag = await importTranspiled(root, "lib/magneto.ts");
      route = await importTranspiled(root, "app/api/weeks-cost/route.ts", (src) => src.replace('from "@/lib/magneto"', "from " + JSON.stringify(pathToFileURL(mag.tmp).href)));
      const src = codeOf(readText(root, "app/api/weeks-cost/route.ts"));
      ok(/export async function GET\(/.test(src) && !/export (async )?function (POST|PUT|PATCH|DELETE)/.test(src), "GET only");
      ok(src.includes('export const dynamic = "force-dynamic"') && src.includes('"Cache-Control": "no-store"'), "dynamic, no-store");
      const get = (q) => route.mod.GET(new Request("http://localhost:3000/api/weeks-cost" + q));
      for (const q of ["?weeks=abc", "?weeks=0", "?weeks=58", "?weeks=8&weeks=8", "?weeks=8_0", "?weeks=%208"]) {
        const r = await get(q);
        want(r.status, 400, "400 for " + q);
      }
      want(f.st.hits.length, 0, "a 400 never reaches Magneto");
      const r8 = await get("");
      ok(r8.status === 200 && (await r8.json()).ok === true, "missing = 8, ok");
      want(f.st.hits[0].url, UPSTREAM + "?weeks=8", "default 8 upstream");
      await get("?weeks=13&token=x");
      want(f.st.hits[1].url, UPSTREAM + "?weeks=13", "other params never forwarded");
      want(r8.headers.get("cache-control"), "no-store", "no-store header");
    });
  } finally {
    rmTranspiled(route);
    rmTranspiled(mag);
    await new Promise((res) => f.server.close(res));
  }
}

async function rowWC11(root) {
  const m = await loadMod(root);
  const views = [];
  const timers = new Map();
  let tid = 0;
  const calls = [];
  const sched = m.createWeeksCostScheduler({
    hidden: () => false,
    onLine: () => true,
    nowFn: () => CLOCK,
    onCard: (c) => views.push(c),
    fetch: (url) => {
      let resolve;
      const p = new Promise((r) => { resolve = r; });
      calls.push({ url, resolve });
      return p;
    },
    setTimeout: (fn, ms) => { tid += 1; timers.set(tid, { fn, ms }); return tid; },
    clearTimeout: (h) => { timers.delete(h); },
  });
  const answer = (i, body) => calls[i].resolve({ json: async () => body });
  const flush = () => new Promise((r) => setTimeout(r, 0));
  sched.mount();
  want(calls.length, 1, "mount fetches once");
  want(calls[0].url, "/api/weeks-cost?weeks=8", "default url");
  ok(sched.setWeeks(9) === false && sched.setWeeks(8) === false, "only a new choice switches");
  answer(0, { ok: true, body: m.pickWeeksCost(readFix(root, "ok-8")) });
  await flush();
  ok(views[views.length - 1].stateKey === "ok", "8 shown");
  ok(sched.setWeeks(26) === true, "switch to 26");
  const sw = views[views.length - 1];
  ok(sw.stateKey === "switching" && sw.switching === "loading 26 weeks\u2026", "switching label");
  want(calls.length, 2, "26 fetched");
  want(calls[1].url, "/api/weeks-cost?weeks=26", "26 url");
  answer(1, { ok: true, body: m.pickWeeksCost(readFix(root, "young-26")) });
  await flush();
  ok(views[views.length - 1].requested === 26, "26 shown");
  ok([...timers.values()].some((t) => t.ms === 300000), "300 s poll armed");
  sched.onHidden();
  sched.unmount();
  ok(sched.disabled && sched.setWeeks(57) === false, "unmounted: no switch");
}

async function rowWC12(root) {
  const page = readText(root, "app/page.tsx");
  ok(page.split('import WeeksCostCard from "./weeks-cost-card";').length === 2, "page imports the card once");
  const code = codeOf(page);
  ok(code.split("<WeeksCostCard />").length === 2, "rendered once");
  ok(/<EnergyWeeksCard \/>\s*(?:\{\s*\}\s*)?<WeeksCostCard \/>\s*(?:\{\s*\}\s*)?<MonthsCostCard \/>/.test(code), "after energy weeks, before months cost");
  const card = readText(root, "app/weeks-cost-card.tsx");
  ok(card.startsWith('"use client";'), "client component");
  const cc = codeOf(card);
  ok(/minHeight:\s*24/.test(cc), "chips at least 24 px");
  ok((cc.match(/fetch\(/g) || []).length === 1, "one fetch");
  ok(!/setInterval|localStorage|sessionStorage|router\.refresh|magneto-refresh|NEXT_PUBLIC/.test(cc), "no tick, no storage");
  ok(!cc.includes("@/lib/magneto"), "card never imports the server client");
  const lib = codeOf(readText(root, "lib/weeks-cost.mjs"));
  ok(!/eurh|EDP_/.test(lib) && !/from\s+["'][^"']*eurh/.test(lib), "zero tariff math imports");
  ok(!lib.includes(UPSTREAM) && !cc.includes(UPSTREAM), "upstream path stays off the client");
  ok(!lib.includes(LAN_NEEDLE) && !cc.includes(LAN_NEEDLE), "no LAN address");
  const mag = readText(root, "lib/magneto.ts");
  ok(mag.includes("export async function fetchWeeksCost("), "fetcher present");
  ok(mag.includes('bearerFetch("/telemetry/mystique/energy/weeks/cost?weeks=" + v)'), "bearerFetch weeks cost");
}

async function rowWC13(root) {
  const m = await loadMod(root);
  const req = createRequire(path.join(root, "package.json"));
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const loaded = await importTranspiled(root, "app/weeks-cost-card.tsx");
  try {
    const View = loaded.mod.WeeksCostCardView;
    const html = (card) => renderToStaticMarkup(React.createElement(View, { card, weeks: card.requested || 8 }));
    const okc = show(m, root, "ok-8").card;
    const y = html(okc);
    ok(y.includes('data-weeks-cost="1"') && y.includes('data-state="ok"'), "ok render");
    ok(y.includes("<details") && y.includes("All 8 weeks"), "closed details");
    ok(!/<details[^>]*\bopen\b/.test(y), "details closed");
    ok(y.includes('aria-pressed="true"') && (y.match(/data-weeks-cost-choice=/g) || []).length === 4, "4 choices");
    ok(y.includes("64.2 kWh") && y.includes("24,95"), "worked totals rendered");
    ok(!y.includes("snap_start") && !/<img/.test(y), "no snaps, no raw html");
    const vac = html(show(m, root, "vacuous").card);
    ok(vac.includes(m.VACUOUS_NOTE) && !vac.includes("data-weeks-cost-total"), "vacuous hides totals");
    const err = html(m.buildWeeksCostCard(m.stepWeeksCost(null, m.mapWeeksCostHttp(404), CLOCK, 8), CLOCK.mono));
    ok(err.includes(m.E_OLD_API) && err.includes("#6b7280"), "old API grey");
    const loading = renderToStaticMarkup(React.createElement(loaded.mod.default));
    ok(loading.includes("loading"), "default export loading first");
  } finally {
    rmTranspiled(loaded);
  }
}

async function rowWC14(root) {
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.30.0", "package.json");
  want(lock.version + "|" + lock.packages[""].version, "0.30.0|0.30.0", "lock");
  const page = readText(root, "app/page.tsx");
  want(page.split('title: "Magneto \u2014 v0.30.0"').length - 1, 1, "title");
  ok(page.includes("web v0.30.0)"), "subtitle");
  want(JSON.stringify(pkg.dependencies), '{"next":"^15.0.0","react":"^19.0.0","react-dom":"^19.0.0"}', "no new deps");
}

async function rowWC15(root) {
  const ci = readText(root, ".github/workflows/ci.yml").split("\n").map((l) => l.trim());
  ok(ci.includes("- run: node scripts/check-weeks-cost.mjs"), "plain step");
  ok(ci.includes("- run: TZ=America/Los_Angeles node scripts/check-weeks-cost.mjs"), "TZ step");
  ok(ci.includes("- name: WC1 WC10 WC12 WC14 must fail on 234e2eef (fail-on-main)"), "fail-on-main step");
  ok(ci.includes("WC_BASE: 234e2eefa9228eb8aee28b757cc79c978ee8f390"), "fail-on-main pin");
  const iPost = ci.indexOf("- run: node scripts/check-weeks-cost.mjs --post-build");
  ok(iPost > ci.indexOf("- run: npm run build"), "--post-build after the build");
  const fx = readText(root, "scripts/fixtures/weeks-cost-bodies/PROVENANCE.tsv");
  for (const n of FIXTURES) ok(fx.includes(n + ".json\t"), "provenance " + n);
  ok(fs.existsSync(path.join(root, "scripts/fake-magneto-api-v199.mjs")), "fake api present");
}

async function rowWC16(root) {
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
    if (t.includes("Energy cost by week")) sawCard = true;
  }
  ok(sawCard, "the card is in the client bundle");
}

const ROWS = { WC1: rowWC1, WC2: rowWC2, WC3: rowWC3, WC4: rowWC4, WC5: rowWC5, WC6: rowWC6, WC7: rowWC7, WC8: rowWC8, WC9: rowWC9,
  WC10: rowWC10, WC11: rowWC11, WC12: rowWC12, WC13: rowWC13, WC14: rowWC14, WC15: rowWC15, WC16: rowWC16 };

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
console.log("check-weeks-cost" + (tag ? " " + tag : "") + ": " + res.passed + "/" + total + " PASS" + (res.skipped ? ", WC16 SKIP" : ""));
process.exit(res.failed ? 1 : 0);
