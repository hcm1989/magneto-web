#!/usr/bin/env node
/**
 * CI (v1.96): read-only energy-by-week card (GET /telemetry/mystique/energy/weeks via /api/energy-weeks).
 * Rows WK1-WK16. Plain CI has TZ unset (GitHub-hosted ubuntu-24.04 is UTC); CI also runs TZ=America/Los_Angeles,
 * and WK3 itself re-runs the ISO label oracle under UTC, America/Los_Angeles, Asia/Tokyo and Pacific/Kiritimati.
 * Plain and TZ runs print "15/15 PASS, WK16 SKIP"; --post-build runs WK16 (scan of .next/static) and fails when
 * .next/static is absent, so the summary is "16/16 PASS".
 * --root=<absolute dir> runs WK1-WK15 against another tree. --fail-on-main requires --root and runs only
 * FAIL_ON_MAIN_ROWS (WK1, WK10, WK12, WK14); on 4453ca01 (pre-v1.96 main) each fails and the run exits 1.
 * --only=WK5 runs one row (mutant harness). Built-ins plus the repo's own typescript/react only.
 * Every server binds 127.0.0.1. The token is a dummy and is never printed.
 * Fixtures are verbatim bodies of the real route at magneto-api 6c966c91 (scripts/fixtures/energy-weeks-bodies/PROVENANCE.tsv).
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
const selfPath = fileURLToPath(import.meta.url);
const DUMMY = "dummy-v196-not-a-token";
const EM = "\u2014";
const POST_BUILD = process.argv.includes("--post-build");
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/weeks";
const HOSTILE = "<img src=x onerror=alert(9)>";
const FIXTURES = ["ok-8", "ok-13", "young-57-first-1012", "young-57-first-1006", "young-26", "partial-late-monday", "pending-monday",
  "decreased", "stale", "vacuous-all-unknown", "w53-year-edge", "dst-oct", "dst-mar", "weeks-1", "zero-kwh", "full-57"];
const BASE_ROWS = ["WK1", "WK2", "WK3", "WK4", "WK5", "WK6", "WK7", "WK8", "WK9", "WK10", "WK11", "WK12", "WK13", "WK14", "WK15"];
const FAIL_ON_MAIN_ROWS = ["WK1", "WK10", "WK12", "WK14"];
const HEAD_ROWS = BASE_ROWS.concat(["WK16"]);

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFix = (root, n) => JSON.parse(readText(root, "scripts/fixtures/energy-weeks-bodies/" + n + ".json"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
function listItem(html, week) {
  const parts = html.split('role="listitem"').slice(1);
  const p = parts.find((x) => x.includes('data-energy-weeks-bar="' + week + '"'));
  if (!p) return "";
  const tick = p.indexOf("data-energy-weeks-tick");
  return tick < 0 ? p : p.slice(0, tick);
}
function renderedBarStyle(chunk) {
  const m = chunk.match(/<div style="(width:min\(70%, 56px\)[^"]*)"/);
  return m ? m[1] : "";
}
function renderedValue(chunk) {
  const m = chunk.match(/<span style="([^"]*)" data-energy-weeks-value="1"[^>]*>([^<]*)</);
  return m ? { style: m[1], text: m[2] } : { style: "", text: "" };
}
function zeroDayBody(root) {
  const monday = clone(readFix(root, "ok-8"));
  const cur = monday.weeks[7];
  cur.days_covered = 0;
  cur.wh = 0;
  cur.kwh = 0;
  cur.snap_end = { wh: cur.snap_start.wh, t: cur.snap_start.t, late: false, date: cur.start_day };
  return monday;
}
function styleArm(src, slot) {
  const at = src.indexOf('bar.slot === "' + slot + '"');
  if (at < 0) return "";
  const ret = src.indexOf("return", at);
  const open = ret < 0 ? -1 : src.indexOf("{", ret);
  const close = open < 0 ? -1 : src.indexOf("}", open);
  if (close < 0) return "";
  return src.slice(open, close + 1);
}
async function loadMod(root) {
  const p = path.join(root, "lib/energy-weeks.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/energy-weeks.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
function view(m, root, name) {
  const b = readFix(root, name);
  const v = m.normalizeEnergyWeeks(b, b.weeks_requested);
  ok(v.ok === true, name + " accepted");
  return v;
}
function rewriteLibs(root, src) {
  return src.replace(/from "@\/lib\/([\w.-]+\.mjs)"/g, (_, f) => "from " + JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href));
}
async function importTranspiled(root, rel, extra) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  let src = rewriteLibs(root, readText(root, rel));
  if (typeof extra === "function") src = extra(src);
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: rel }).outputText;
  // N-245: a per-run directory, so overlapping checks never share scripts/_wk_magneto.mjs.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wk-" + process.pid + "-"));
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
      const name = n === 13 ? "ok-13" : n === 57 ? "young-57-first-1012" : n === 26 ? "young-26" : n === 1 ? "weeks-1" : "ok-8";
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
      const b = readFix(root, "decreased");
      b.weeks[4].reason = HOSTILE;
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

// --- rows ---------------------------------------------------------------------------------------------------
async function rowWK1(root) {
  const m = await loadMod(root);
  want(m.TITLE, "Mystique energy by week \u00b7 read-only", "title");
  want(JSON.stringify(m.WEEK_CHOICES), "[8,13,26,57]", "choices");
  want(m.WEEKS_DEFAULT, 8, "default = API default (main.py:602)");
  want(m.WEEKS_MAX, 57, "max = API le=57");
  want(m.ENERGY_WEEKS_POLL_MS, 300000, "poll");
  // N-222: freshness is exactly 600 s (600_000 ms). 6000 s is 6_000_000 and must fail.
  want(m.ENERGY_WEEKS_FRESH_MS, 600000, "freshness is 600 s");
  ok(m.E_OLD_API.includes("0.123.0") && m.E_OLD_API.includes("404"), "old-API text names 0.123.0 and 404");
  want(m.WAITING, "no energy snapshots yet (FastAPI 503)", "waiting text");
  ok(m.CAPTION.includes("Monday 00:00") && m.CAPTION.includes("Lisbon") && m.CAPTION.includes("No totals, no euros"), "caption");
  const dts = readText(root, "energy-weeks-modules.d.ts");
  const lib = readText(root, "lib/energy-weeks.mjs");
  const names = [...lib.matchAll(/^export (?:const|function|async function) (\w+)/gm)].map((x) => x[1]);
  ok(names.length >= 30, "exports found");
  for (const n of names) ok(new RegExp("export (?:const|function) " + n + "\\b").test(dts), "d.ts declares " + n);
}

async function rowWK2(root) {
  const m = await loadMod(root);
  want(m.parseWeeks([]), 8, "missing = 8");
  for (const s of ["1", "8", "13", "26", "57", "9", "40"]) want(m.parseWeeks([s]), Number(s), "accept " + s);
  for (const s of ["0", "58", "abc", "08", "8_0", " 8", "8 ", "+8", "-1", "1e1", "1.5", "", "\u00a08", "0x8", "57.0", "100"]) want(m.parseWeeks([s]), null, "reject " + JSON.stringify(s));
  want(m.parseWeeks(["8", "8"]), null, "repeated");
  ok(m.WEEKS_RE.test("57") && !m.WEEKS_RE.test("58") && !m.WEEKS_RE.test("0") && !m.WEEKS_RE.test("08"), "frozen regex itself is 1..57 canonical");
  want(m.parseWeeks("8"), null, "not an array");
}

function isoOracle() {
  // Independent oracle: walk Mondays from 2019-12-30 (= 2020-W01), counting weeks; a new ISO year starts at the
  // Monday whose Thursday is in a new calendar year. No Date.getDay on the label path.
  const out = {};
  let ms = Date.UTC(2019, 11, 30);
  let year = 2020;
  let week = 1;
  while (ms < Date.UTC(2031, 0, 1)) {
    const ymd = new Date(ms).toISOString().slice(0, 10);
    out[ymd] = String(year) + "-W" + String(week).padStart(2, "0");
    ms += 7 * 86400000;
    const thu = new Date(ms + 3 * 86400000).getUTCFullYear();
    if (thu !== year) { year = thu; week = 1; } else week += 1;
  }
  return out;
}

async function rowWK3(root) {
  const m = await loadMod(root);
  const o = isoOracle();
  let n = 0;
  for (const [ymd, label] of Object.entries(o)) {
    want(m.isoWeekLabel(ymd), label, "monday " + ymd);
    const sunday = new Date(Date.parse(ymd + "T00:00:00Z") + 6 * 86400000).toISOString().slice(0, 10);
    want(m.isoWeekLabel(sunday), label, "sunday " + sunday);
    n += 1;
  }
  ok(n > 570, "oracle covers 2020-2030");
  want(m.isoWeekLabel("2020-12-28"), "2020-W53", "2020 has 53");
  want(m.isoWeekLabel("2024-12-30"), "2025-W01", "2025-W01 starts 2024-12-30");
  want(m.isoWeekLabel("2026-12-28"), "2026-W53", "2026-W53");
  want(m.isoWeekLabel("2027-01-03"), "2026-W53", "Sun 2027-01-03 is 2026-W53");
  want(m.isoWeekLabel("2027-01-04"), "2027-W01", "2027-W01");
  want(m.isoWeekLabel("2026-02-30"), null, "invalid date");
  if (!process.env.WK3_CHILD) {
    for (const tz of ["UTC", "America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati"]) {
      const r = spawnSync(process.execPath, [selfPath, "--root=" + root, "--only=WK3"], { env: { ...process.env, TZ: tz, WK3_CHILD: "1" }, encoding: "utf8" });
      ok(r.status === 0 && /WK3 PASS/.test(r.stdout), "WK3 under TZ=" + tz + ": " + (r.stdout + r.stderr).slice(-200));
    }
  }
}

async function rowWK4(root) {
  const m = await loadMod(root);
  for (const n of FIXTURES) {
    const v = view(m, root, n);
    const l = m.energyWeeksLines(v);
    ok(l && l.bars.length >= 1 && l.table.length === v.weeks.length, n + " lines");
    ok(!JSON.stringify(v).includes("\"extra\""), n + " picks fields");
  }
  const y = m.energyWeeksLines(view(m, root, "young-57-first-1012"));
  want(y.collapsed && y.collapsed.count, 48, "48 before-history weeks collapse at weeks=57");
  want(y.bars.length, 9, "9 bars remain (8 ok + in progress)");
  ok(y.collapsed.text.startsWith("48 earlier weeks before history (2025-W46 \u2013 2026-W41)"), "collapsed text");
  want(y.historyNote, "history starts 12 Oct 2026", "history note");
  want(m.energyWeeksLines(view(m, root, "young-57-first-1006")).collapsed.count, 48, "first day on a Tuesday: still 48");
  const v = m.energyWeeksLines(view(m, root, "vacuous-all-unknown"));
  want(v.collapsed.count, 7, "current week never collapses");
  want(v.bars.length, 1, "one bar: the current week");
  want(v.vacuousNote, m.VACUOUS_NOTE, "vacuous note");
  ok(v.bars[0].mark === EM && v.bars[0].heightPct === null, "no number, no height");
  const f = m.energyWeeksLines(view(m, root, "full-57"));
  ok(f.collapsed === null && f.bars.length === 57, "full 57: 57 bars");
  ok(f.bars.every((b) => b.valueShown === false), "values hidden above 13 bars (table carries them)");
  ok(f.bars[56].tickShown && f.bars.filter((b) => b.tickShown).length <= 14, "ticks thinned, current week labelled");
  const e = m.energyWeeksLines(view(m, root, "ok-13"));
  ok(e.bars.every((b) => b.valueShown && b.tickShown), "13 bars: every value and tick");
  const one = clone(readFix(root, "ok-8"));
  Object.assign(one.weeks[0], { status: "unknown", reason: "missing snapshot", days_covered: null, wh: null, kwh: null, snap_start: null });
  one.snapshots.first_day = "2026-10-20";
  one.totals.weeks_ok -= 1; one.totals.weeks_unknown += 1;
  const l1 = m.energyWeeksLines(m.normalizeEnergyWeeks(one, 8));
  ok(l1.collapsed === null && l1.bars.length === 8 && l1.bars[0].slot === "unknown", "a single before-history week keeps its own bar");
  // N-213: fold boundary is exactly 2, and a week that starts on first_day (a Monday) is not before history.
  const blankUnknown = (w) => Object.assign(w, { status: "unknown", reason: "missing snapshot", days_covered: null, wh: null, kwh: null, snap_start: null, snap_end: null });
  const exactlyOne = clone(readFix(root, "ok-8"));
  blankUnknown(exactlyOne.weeks[0]);
  exactlyOne.snapshots.first_day = exactlyOne.weeks[1].start_day;
  exactlyOne.totals.weeks_ok -= 1; exactlyOne.totals.weeks_unknown += 1;
  const fold1 = m.energyWeeksLines(m.normalizeEnergyWeeks(exactlyOne, 8));
  ok(fold1 && fold1.collapsed === null && fold1.bars.length === 8, "a run of exactly 1 week does not fold");
  const exactlyTwo = clone(readFix(root, "ok-8"));
  blankUnknown(exactlyTwo.weeks[0]);
  blankUnknown(exactlyTwo.weeks[1]);
  exactlyTwo.snapshots.first_day = exactlyTwo.weeks[2].start_day;
  exactlyTwo.totals.weeks_ok -= 2; exactlyTwo.totals.weeks_unknown += 2;
  const fold2 = m.energyWeeksLines(m.normalizeEnergyWeeks(exactlyTwo, 8));
  ok(fold2 && fold2.collapsed && fold2.collapsed.count === 2 && fold2.bars.length === 6, "a run of exactly 2 weeks folds");
  const onMonday = clone(readFix(root, "ok-8"));
  blankUnknown(onMonday.weeks[0]);
  blankUnknown(onMonday.weeks[1]);
  onMonday.snapshots.first_day = onMonday.weeks[1].start_day;
  onMonday.totals.weeks_ok -= 2; onMonday.totals.weeks_unknown += 2;
  const mondayView = m.normalizeEnergyWeeks(onMonday, 8);
  ok(mondayView.ok === true, "first-Monday boundary body accepted");
  want(m.leadingGap(mondayView), 1, "a week starting on first_day Monday is not before history");
  ok(m.energyWeeksLines(mondayView).collapsed === null, "that one counted week does not fold");
  const missingNext = clone(readFix(root, "ok-8"));
  missingNext.snapshots.first_day = missingNext.weeks[0].start_day;
  blankUnknown(missingNext.weeks[1]);
  missingNext.totals.weeks_ok -= 1; missingNext.totals.weeks_unknown += 1;
  const missingLines = m.energyWeeksLines(m.normalizeEnergyWeeks(missingNext, 8));
  ok(missingLines && missingLines.collapsed === null && missingLines.bars.length === 8 && missingLines.bars[1].slot === "unknown", "a missing next Monday after history starts is not a leading fold");
  want(m.energyWeeksLines(view(m, root, "weeks-1")).heading, "1 week \u00b7 2026-W50", "single heading");
  want(m.energyWeeksLines(view(m, root, "ok-8")).heading, "8 weeks \u00b7 2026-W43 \u2013 2026-W50", "heading");
  want(m.energyWeeksLines(view(m, root, "ok-8")).footer, "7 ok \u00b7 1 in progress \u00b7 as of 12:00", "footer");
}

async function rowWK5(root) {
  const m = await loadMod(root);
  const bar = (name, week) => m.energyWeeksLines(view(m, root, name)).bars.find((b) => b.week === week);
  want(bar("ok-8", "2026-W49").title, "2026-W49 \u00b7 30 Nov \u2013 6 Dec \u00b7 13.1 kWh \u00b7 7 days", "ok title");
  want(bar("partial-late-monday", "2026-W48").title, "2026-W48 \u00b7 23\u201329 Nov \u00b7 13.0 kWh \u00b7 partial (late Monday reading)", "partial title");
  want(bar("partial-late-monday", "2026-W48").slot, "partial", "partial slot");
  want(bar("ok-8", "2026-W50").title, "2026-W50 \u00b7 7\u201313 Dec \u00b7 3.8 kWh so far \u00b7 2 of 7 days (to 9 Dec 00:00)", "in-progress title");
  want(bar("ok-8", "2026-W50").slot, "progress", "progress slot");
  want(bar("decreased", "2026-W47").title, "2026-W47 \u00b7 16\u201322 Nov \u00b7 unknown \u00b7 counter decreased", "decreased");
  want(bar("stale", "2026-W49").title, "2026-W49 \u00b7 30 Nov \u2013 6 Dec \u00b7 unknown \u00b7 missing snapshot", "missing");
  want(bar("pending-monday", "2026-W50").title, "2026-W50 \u00b7 7\u201313 Dec \u00b7 pending \u00b7 waiting for the 7 Dec reading", "pending");
  for (const n of FIXTURES) {
    for (const b of m.energyWeeksLines(view(m, root, n)).bars) {
      if (b.status === "unknown" || b.status === "pending") ok(b.mark === EM && b.kwhText === null && b.heightPct === null, n + " " + b.week + " no number");
      else ok(/^\d+\.\d$/.test(b.mark), n + " " + b.week + " one decimal");
    }
  }
  const z = m.energyWeeksLines(view(m, root, "zero-kwh"));
  ok(z.flat === true && z.bars[0].mark === "0.0" && z.bars.every((b) => b.heightPct === 0), "0.0 kWh is a number, zero-height bars");
  const s = m.energyWeeksLines(view(m, root, "stale"));
  want(s.staleNote, "newest reading 20 Nov (today 9 Dec) \u00b7 no reading since", "stale note (README: compare last_day with today)");
  want(m.energyWeeksLines(view(m, root, "ok-8")).staleNote, null, "fresh: no stale note");
  const t = clone(readFix(root, "ok-8")); t.tz = "Atlantic/Azores";
  want(m.energyWeeksLines(m.normalizeEnergyWeeks(t, 8)).tzNote, "weeks in Atlantic/Azores (MAGNETO_TZ)", "tz note");
  // N-211: the API emits an in_progress row with days_covered 0 every Monday, once that Monday's snapshot has landed.
  const monday = zeroDayBody(root);
  const accepted = m.normalizeEnergyWeeks(monday, 8);
  ok(accepted.ok === true && accepted.weeks[7].status === "in_progress" && accepted.weeks[7].days_covered === 0, "Monday 0-day in_progress is accepted");
  const zeroDay = m.energyWeeksLines(accepted);
  // N-223: no number, so the dash is grey; the label is not "— kWh so far".
  const label = "no full day yet \u00b7 0 of 7 days (to 7 Dec 00:00)";
  ok(zeroDay && zeroDay.bars[7].heightPct === 0, "0-day bar stays zero height");
  want(zeroDay.bars[7].kwhText, null, "0-day kwhText is null");
  want(zeroDay.bars[7].mark, EM, "0-day dash is drawn");
  want(zeroDay.table[7].detail, label, "0-day label");
  want(zeroDay.bars[7].title, "2026-W50 \u00b7 7\u201313 Dec \u00b7 " + label, "0-day title");
  want(zeroDay.bars[7].aria, "2026-W50, 7\u201313 Dec, " + label, "0-day accessible name");
  ok(!zeroDay.bars[7].title.includes("0.0") && !zeroDay.bars[7].title.includes("kWh so far"), "0-day does not read as kWh so far");
  // N-233: ok-8 has no unknown or pending week, so the loop has to run on a payload that puts one of each beside the 0-day week.
  const mixed = zeroDayBody(root);
  const blankGap = (w, status, reason) => Object.assign(w, { status, reason, days_covered: null, wh: null, kwh: null, snap_start: null, snap_end: null });
  blankGap(mixed.weeks[1], "unknown", "missing snapshot");
  blankGap(mixed.weeks[2], "pending", null);
  mixed.totals.weeks_ok -= 2;
  mixed.totals.weeks_unknown += 1;
  mixed.totals.weeks_pending += 1;
  const mixedView = m.normalizeEnergyWeeks(mixed, 8);
  ok(mixedView.ok === true, "0-day week beside an unknown and a pending week is accepted");
  const mixedLines = m.energyWeeksLines(mixedView);
  let unknownN = 0;
  let pendingN = 0;
  for (const b of mixedLines.bars) {
    if (b.status !== "unknown" && b.status !== "pending") continue;
    if (b.status === "unknown") unknownN += 1;
    else pendingN += 1;
    ok(b.mark === EM && b.kwhText === null && b.heightPct === null, "0-day view " + b.week + " has no number");
  }
  ok(unknownN >= 1 && pendingN >= 1, "loop visits at least one unknown bar and one pending bar");
  ok(mixedLines.bars.some((b) => b.status === "in_progress" && b.kwhText === null && b.mark === EM), "0-day week stays beside them");
  // N-234: Tuesday, one full day. Treating days_covered <= 1 as a zero-day must fail.
  const oneDay = clone(readFix(root, "ok-8"));
  const tue = oneDay.weeks[7];
  tue.days_covered = 1;
  tue.snap_end = { wh: tue.snap_end.wh, t: tue.snap_end.t, late: false, date: "2026-12-08" };
  const oneView = m.normalizeEnergyWeeks(oneDay, 8);
  ok(oneView.ok === true && oneView.weeks[7].days_covered === 1, "1-day in_progress is accepted");
  const oneLines = m.energyWeeksLines(oneView);
  ok(oneLines && oneLines.bars[7], "1-day week still has a bar");
  const oneBar = oneLines.bars[7];
  const oneLabel = "3.8 kWh so far \u00b7 1 of 7 days (to 8 Dec 00:00)";
  want(oneBar.kwhText, "3.8", "1-day number shows");
  want(oneBar.mark, "3.8", "1-day mark is the number");
  want(oneBar.title, "2026-W50 \u00b7 7\u201313 Dec \u00b7 " + oneLabel, "1-day label");
  want(oneBar.aria, "2026-W50, 7\u201313 Dec, " + oneLabel, "1-day accessible name");
}

async function rowWK6(root) {
  const m = await loadMod(root);
  const bars = (n) => m.energyWeeksLines(view(m, root, n)).bars;
  ok(bars("dst-oct").find((b) => b.week === "2026-W43").title.endsWith("clock change (169 h)"), "October week is 169 h");
  ok(bars("dst-mar").find((b) => b.week === "2026-W13").title.endsWith("clock change (167 h)"), "March week is 167 h");
  ok(!bars("dst-oct").find((b) => b.week === "2026-W42").title.includes("clock change"), "plain week: no note");
  ok(!bars("dst-oct").find((b) => b.week === "2026-W44").title.includes("clock change"), "week after: no note");
  const w = bars("w53-year-edge");
  want(w.map((b) => b.tick).join(","), "W47,W48,W49,W50,W51,W52,W53,W01 27", "ticks across the ISO year");
  ok(w[6].title.startsWith("2026-W53 \u00b7 28 Dec 2026 \u2013 3 Jan 2027"), "W53 spans the calendar year");
  want(m.weekSpan("2026-03-23", "2026-03-29"), "23\u201329 Mar", "span");
}

function forgeries(root) {
  const base = () => clone(readFix(root, "ok-8"));
  const f = [];
  const add = (name, mut, req) => { const b = base(); mut(b); f.push([name, b, req || 8]); };
  add("weeks_requested echo", (b) => { b.weeks_requested = 9; });
  add("asked 13 got 8", () => {}, 13);
  add("row dropped", (b) => { b.weeks.shift(); });
  add("label wrong", (b) => { b.weeks[3].week = "2026-W47"; });
  add("start not monday", (b) => { b.weeks[0].start_day = "2026-10-20"; b.weeks[0].end_day = "2026-10-26"; });
  add("end not start+6", (b) => { b.weeks[0].end_day = "2026-10-26"; });
  add("rows reversed", (b) => { b.weeks.reverse(); });
  add("past in_progress", (b) => { b.weeks[2].status = "in_progress"; b.weeks[2].days_covered = 3; b.totals.weeks_ok -= 1; b.totals.weeks_in_progress += 1; });
  add("current ok", (b) => { b.weeks[7].status = "ok"; b.totals.weeks_ok += 1; b.totals.weeks_in_progress -= 1; });
  add("totals wrong", (b) => { b.totals.weeks_ok = 6; b.totals.weeks_unknown = 1; });
  add("kwh off wh", (b) => { b.weeks[1].kwh = b.weeks[1].kwh + 1; });
  add("partial not late", (b) => { b.weeks[1].status = "partial"; b.totals.weeks_ok -= 1; b.totals.weeks_partial += 1; });
  add("ok but late", (b) => { b.weeks[1].snap_end.late = true; });
  add("unknown with kwh", (b) => { const w = b.weeks[1]; w.status = "unknown"; w.reason = "missing snapshot"; w.days_covered = null; b.totals.weeks_ok -= 1; b.totals.weeks_unknown += 1; });
  add("unknown hostile reason", (b) => { const w = b.weeks[1]; Object.assign(w, { status: "unknown", reason: HOSTILE, days_covered: null, wh: null, kwh: null }); b.totals.weeks_ok -= 1; b.totals.weeks_unknown += 1; });
  add("pending with reason", (b) => { const w = b.weeks[7]; Object.assign(w, { status: "pending", reason: "missing snapshot", days_covered: null, wh: null, kwh: null }); b.totals.weeks_in_progress -= 1; b.totals.weeks_pending += 1; });
  add("today outside last row", (b) => { b.today = "2026-12-15"; });
  add("last_day after today", (b) => { b.snapshots.last_day = "2026-12-10"; });
  add("days_covered 8", (b) => { b.weeks[7].days_covered = 8; });
  add("0-day with energy", (b) => {
    const w = b.weeks[7];
    w.days_covered = 0;
    w.wh = 5000;
    w.kwh = 5.0;
    w.snap_end = { wh: w.snap_start.wh, t: w.snap_start.t, late: false, date: w.start_day };
  });
  // N-242: each half of the 0-day rule, inside the ±0.05 kWh slack so only that rule rejects them.
  const zeroDaySnap = (w) => { w.days_covered = 0; w.snap_end = { wh: w.snap_start.wh, t: w.snap_start.t, late: false, date: w.start_day }; };
  add("0-day wh 0 kwh 0.04", (b) => { const w = b.weeks[7]; zeroDaySnap(w); w.wh = 0; w.kwh = 0.04; });
  add("0-day wh 40 kwh 0", (b) => { const w = b.weeks[7]; zeroDaySnap(w); w.wh = 40; w.kwh = 0; });
  add("in_progress end date off", (b) => { b.weeks[7].days_covered = 1; });
  add("NaN-ish kwh", (b) => { b.weeks[2].kwh = "13.0"; });
  add("weeks not array", (b) => { b.weeks = {}; });
  add("snapshots count 0", (b) => { b.snapshots.count = 0; });
  const plus = (ymd, d) => new Date(Date.parse(ymd + "T00:00:00Z") + d * 86400000).toISOString().slice(0, 10);
  add("all weeks start on Tuesday", (b) => {
    for (const w of b.weeks) {
      w.start_day = plus(w.start_day, 1); w.end_day = plus(w.end_day, 1);
      if (w.snap_start) w.snap_start.date = plus(w.snap_start.date, 1);
      if (w.snap_end) w.snap_end.date = plus(w.snap_end.date, 1);
    }
  });
  add("row duplicated", (b) => { b.weeks[3] = clone(b.weeks[2]); });
  add("past week in_progress, self-consistent", (b) => {
    const w = b.weeks[2]; w.status = "in_progress"; w.days_covered = 3; w.snap_end.date = plus(w.start_day, 3);
    b.totals.weeks_ok -= 1; b.totals.weeks_in_progress += 1;
  });
  add("current week closed ok, self-consistent", (b) => {
    const w = b.weeks[7]; w.status = "ok"; w.days_covered = 7; w.snap_end.date = plus(w.start_day, 7);
    b.totals.weeks_ok += 1; b.totals.weeks_in_progress -= 1;
  });
  return f;
}

async function rowWK7(root) {
  const m = await loadMod(root);
  const s2 = clone(readFix(root, "ok-8")); s2.schema_version = 2;
  want(m.normalizeEnergyWeeks(s2, 8).error, m.E_SCHEMA, "schema 2");
  for (const [name, b, req] of forgeries(root)) {
    const r = m.normalizeEnergyWeeks(b, req);
    ok(r.ok === false && r.error === m.E_BAD, "forgery accepted: " + name);
  }
  // N-236: the real Monday row is wh 0 and kwh 0. Energy on a 0-day row is the forgery above.
  ok(m.normalizeEnergyWeeks(zeroDayBody(root), 8).ok === true, "real 0-day payload is accepted");
  want(m.energyWeeksLines({ ok: false, error: "x" }), null, "error view has no lines");
  // N-214: |kwh - wh/1000| is accepted at 0.05 and rejected just past 0.05 + 1e-9, on both signs.
  const wh = readFix(root, "ok-8").weeks[1].wh;
  const atLimit = (delta) => {
    const b = clone(readFix(root, "ok-8"));
    b.weeks[1].kwh = wh / 1000 + delta;
    return m.normalizeEnergyWeeks(b, 8).ok === true;
  };
  ok(atLimit(0.05) && atLimit(-0.05), "kwh within 0.05 of wh/1000 is accepted");
  ok(!atLimit(0.05 + 1e-6) && !atLimit(-0.05 - 1e-6), "kwh past the 0.05 limit is rejected");
  want(m.normalizeEnergyWeeks(null, 8).error, m.E_BAD, "null body");
}

async function rowWK8(root) {
  const m = await loadMod(root);
  want(m.mapEnergyWeeksHttp(401).error, "unauthorized (check MAGNETO_API_TOKEN)", "401");
  want(m.mapEnergyWeeksHttp(404, "Not Found").error, m.E_OLD_API, "404 = API before 0.123.0");
  want(m.mapEnergyWeeksHttp(503, "no energy snapshots yet").error, m.WAITING, "empty store");
  want(m.mapEnergyWeeksHttp(503, "timezone unavailable").error, m.E_TZ, "tz");
  want(m.mapEnergyWeeksHttp(503, HOSTILE).error, "energy weeks unavailable (HTTP 503)", "other 503, detail dropped");
  want(m.mapEnergyWeeksHttp(422).error, "energy weeks unavailable (HTTP 422)", "422");
  want(m.mapEnergyWeeksHttp(500).error, "energy weeks unavailable (HTTP 500)", "500");
  const timeout = new Error("t"); timeout.name = "TimeoutError";
  want(m.catchEnergyWeeks(timeout, false), m.E_TIMEOUT, "timeout");
  want(m.catchEnergyWeeks(new TypeError("fetch failed"), false), m.E_UNREACH, "unreachable");
  want(m.catchEnergyWeeks(new SyntaxError("x"), true), m.E_BAD, "bad json");
  want(m.catchEnergyWeeks(new Error("MAGNETO_API_TOKEN is not set"), false), "MAGNETO_API_TOKEN is not set", "token unset");
  want(m.catchEnergyWeeks(new Error(HOSTILE), false), m.E_UNREACH, "thrown message never shown");
}

async function rowWK9(root) {
  const m = await loadMod(root);
  const f = await fakeServer(root);
  let loaded = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      loaded = await importTranspiled(root, "lib/magneto.ts");
      const mag = loaded.mod;
      ok(typeof mag.fetchMystiqueEnergyWeeks === "function", "fetchMystiqueEnergyWeeks exported");
      const r = await mag.fetchMystiqueEnergyWeeks(8);
      ok(r.ok === true && r.weeks.length === 8, "200 ok");
      want(f.st.hits.length, 1, "one upstream request");
      want(f.st.hits[0].url, UPSTREAM + "?weeks=8", "canonical query, nothing else");
      ok(f.st.hits[0].auth && f.st.hits[0].method === "GET" && f.st.hits[0].host, "bearer on loopback");
      ok(!JSON.stringify(r).includes(DUMMY), "token not in the result");
      const before = f.st.hits.length;
      for (const bad of [0, 58, 8.5, NaN, -1]) want((await mag.fetchMystiqueEnergyWeeks(bad)).error, "energy weeks unavailable (HTTP 400)", "reject " + bad);
      want(f.st.hits.length, before, "invalid n makes zero upstream requests");
      const modes = { wait: m.WAITING, tz: m.E_TZ, "503x": "energy weeks unavailable (HTTP 503)", "500": "energy weeks unavailable (HTTP 500)",
        old: m.E_OLD_API, "422": "energy weeks unavailable (HTTP 422)", "502": "energy weeks unavailable (HTTP 502)", garbage: m.E_BAD, echo: m.E_BAD, hostile: m.E_BAD };
      for (const [mode, exp] of Object.entries(modes)) {
        f.st.mode = mode;
        const x = await mag.fetchMystiqueEnergyWeeks(8);
        want(x.ok === false && x.error, exp, "mode " + mode);
        ok(!JSON.stringify(x).includes("onerror"), "mode " + mode + " drops detail");
      }
      f.st.mode = "ok";
      process.env.MAGNETO_API_TOKEN = "dummy-v196-wrong";
      want((await mag.fetchMystiqueEnergyWeeks(8)).error, "unauthorized (check MAGNETO_API_TOKEN)", "401");
      const hits = f.st.hits.length;
      process.env.MAGNETO_API_TOKEN = "";
      want((await mag.fetchMystiqueEnergyWeeks(8)).error, "MAGNETO_API_TOKEN is not set", "token unset");
      want(f.st.hits.length, hits, "token unset does not call upstream");
      const closed = await new Promise((res) => { const s = http.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
      process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + closed;
      process.env.MAGNETO_API_TOKEN = DUMMY;
      want((await mag.fetchMystiqueEnergyWeeks(8)).error, m.E_UNREACH, "closed loopback port");
    });
  } finally {
    rmTranspiled(loaded);
    await new Promise((res) => f.server.close(res));
  }
}

async function rowWK10(root) {
  const f = await fakeServer(root);
  let mag = null;
  let route = null;
  try {
    await withEnv(f.port, DUMMY, async () => {
      mag = await importTranspiled(root, "lib/magneto.ts");
      route = await importTranspiled(root, "app/api/energy-weeks/route.ts", (src) => src.replace('from "@/lib/magneto"', "from " + JSON.stringify(pathToFileURL(mag.tmp).href)));
      const src = codeOf(readText(root, "app/api/energy-weeks/route.ts"));
      ok(/export async function GET\(/.test(src) && !/export (async )?function (POST|PUT|PATCH|DELETE)/.test(src), "GET only");
      ok(src.includes('export const dynamic = "force-dynamic"') && src.includes('"Cache-Control": "no-store"'), "dynamic, no-store");
      const get = (q) => route.mod.GET(new Request("http://localhost:3000/api/energy-weeks" + q));
      for (const q of ["?weeks=abc", "?weeks=0", "?weeks=58", "?weeks=8&weeks=8", "?weeks=8_0", "?weeks=%208"]) {
        const r = await get(q);
        want(r.status, 400, "400 for " + q);
        want((await r.json()).error, "energy weeks unavailable (HTTP 400)", "400 text " + q);
      }
      want(f.st.hits.length, 0, "a 400 never reaches Magneto");
      const r8 = await get("");
      ok(r8.status === 200 && (await r8.json()).ok === true, "missing = 8, ok");
      want(f.st.hits[0].url, UPSTREAM + "?weeks=8", "default 8 upstream");
      await get("?weeks=13&token=x&start=2026-01-01");
      want(f.st.hits[1].url, UPSTREAM + "?weeks=13", "other params never forwarded");
      want(r8.headers.get("cache-control"), "no-store", "no-store header");
    });
  } finally {
    rmTranspiled(route);
    rmTranspiled(mag);
    await new Promise((res) => f.server.close(res));
  }
}

function harness(m, root) {
  const views = [];
  const timers = new Map();
  let tid = 0;
  const calls = [];
  const sched = m.createEnergyWeeksScheduler({
    hidden: () => false,
    onLine: () => true,
    now: () => 1000,
    setView: (v) => views.push(v),
    fetch: (url, init) => {
      let resolve;
      const p = new Promise((r) => { resolve = r; });
      calls.push({ url, init, resolve });
      return p;
    },
    setTimeout: (fn, ms) => { tid += 1; timers.set(tid, { fn, ms }); return tid; },
    clearTimeout: (h) => { timers.delete(h); },
  });
  const answer = (i, body) => calls[i].resolve({ json: async () => body });
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return { sched, views, timers, calls, answer, flush };
}

async function rowWK11(root) {
  const m = await loadMod(root);
  const okView = (n) => m.normalizeEnergyWeeks(readFix(root, n), readFix(root, n).weeks_requested);
  const h = harness(m, root);
  h.sched.mount();
  want(h.calls.length, 1, "mount fetches once");
  want(h.calls[0].url, "/api/energy-weeks?weeks=8", "default url");
  ok(h.sched.setWeeks(9) === false && h.sched.setWeeks(8) === false, "only a new choice switches");
  ok(h.sched.setWeeks(26) === true, "switch to 26");
  ok(h.calls[0].init.signal.aborted, "old request aborted (supersede)");
  want(h.views[h.views.length - 1].kind, "refreshing", "no data yet: refreshing");
  h.answer(0, okView("ok-8"));
  await h.flush();
  want(h.calls.length, 2, "26 fetched after the old one settled");
  want(h.calls[1].url, "/api/energy-weeks?weeks=26", "26 url");
  ok(!h.views.some((v) => v.kind === "data"), "late 8-week answer dropped by generation");
  h.answer(1, okView("young-26"));
  await h.flush();
  const last = h.views[h.views.length - 1];
  ok(last.kind === "data" && last.data.weeks_requested === 26, "26 shown");
  ok([...h.timers.values()].some((t) => t.ms === 300000), "300 s poll armed");
  // N-222: the armed freshness timer is that same 600 s, so a 6000 s delay fails.
  {
    const delays = [...h.timers.values()].map((t) => t.ms).sort((a, b) => a - b);
    want(delays.join(","), "300000,600000", "poll is 300 s and freshness is 600 s");
  }
  // N-235: fire the armed 600 s timer. The view dims and names the stale snapshot.
  const fresh = [...h.timers.values()].find((t) => t.ms === 600000);
  ok(fresh, "freshness timer is armed");
  fresh.fn();
  const dimmed = h.views[h.views.length - 1];
  ok(dimmed.kind === "data" && dimmed.dim === true, "freshness timer dims the view");
  // N-243: the dimmed view keeps the accepted answer, not an empty payload.
  ok(dimmed.data != null && JSON.stringify(dimmed.data) === JSON.stringify(last.data), "dimmed data equals the accepted answer");
  want(dimmed.data.weeks_requested, 26, "dimmed weeks_requested is 26");
  // N-244: the note text is pinned, not compared with the constant that produces it.
  want(dimmed.staleNote, "snapshot older than 600 s (monotonic, this browser)", "freshness timer shows the stale note");
  ok(h.sched.setWeeks(13), "switch to 13");
  const sw = h.views[h.views.length - 1];
  ok(sw.kind === "switching" && sw.weeks === 13 && sw.data.weeks_requested === 26, "old data kept, dimmed, labelled with the new count");
  h.answer(2, okView("ok-8"));
  await h.flush();
  const mis = h.views[h.views.length - 1];
  ok(mis.kind === "error" && mis.error === m.E_BAD, "an answer for another count is a bad payload");
  h.sched.onHidden();
  want(h.views[h.views.length - 1].kind, "refreshing", "hidden clears");
  h.sched.unmount();
  ok(h.sched.disabled && h.sched.setWeeks(57) === false, "unmounted: no switch");

  // N-235: a superseded answer's freshness timer does nothing once a newer answer has arrived.
  {
    const views = [];
    const timers = new Map();
    let tid = 0;
    let now = 1000;
    const calls = [];
    const sched = m.createEnergyWeeksScheduler({
      hidden: () => false,
      onLine: () => true,
      now: () => now,
      setView: (v) => views.push(v),
      fetch: () => {
        let resolve;
        const p = new Promise((r) => { resolve = r; });
        calls.push({ resolve });
        return p;
      },
      setTimeout: (fn, ms) => { tid += 1; timers.set(tid, { fn, ms }); return tid; },
      clearTimeout: (handle) => { timers.delete(handle); },
    });
    const answer = (i, body) => calls[i].resolve({ json: async () => body });
    const flush = () => new Promise((r) => setTimeout(r, 0));
    sched.mount();
    answer(0, okView("ok-8"));
    await flush();
    const staleFn = [...timers.values()].find((t) => t.ms === 600000).fn;
    now = 2000;
    ok(sched.setWeeks(13), "newer count");
    answer(1, okView("ok-13"));
    await flush();
    const newer = views[views.length - 1];
    ok(newer.kind === "data" && newer.dim === false && newer.staleNote == null && newer.data.weeks_requested === 13, "newer answer is fresh");
    const n = views.length;
    staleFn();
    want(views.length, n, "superseded freshness timer does not publish");
    ok(views[n - 1].dim === false && views[n - 1].staleNote == null, "newer answer stays fresh");
    sched.unmount();
  }

  // N-210: an error view still arms the 300 s poll, for 401, 404, 503 and a network error.
  async function pollAfter(label, expected, deliver) {
    const views = [];
    const timers = new Map();
    let tid = 0;
    const calls = [];
    const sched = m.createEnergyWeeksScheduler({
      hidden: () => false,
      onLine: () => true,
      now: () => 1000,
      setView: (v) => views.push(v),
      fetch: () => {
        let resolve;
        let reject;
        const p = new Promise((res, rej) => { resolve = res; reject = rej; });
        calls.push({ resolve, reject });
        return p;
      },
      setTimeout: (fn, ms) => { tid += 1; timers.set(tid, { fn, ms }); return tid; },
      clearTimeout: (handle) => { timers.delete(handle); },
    });
    sched.mount();
    want(calls.length, 1, label + " fetches on mount");
    deliver(calls[0]);
    await new Promise((r) => setTimeout(r, 0));
    const view = views[views.length - 1];
    ok(view.kind === "error" && view.error === expected, label + " stays an error view");
    const poll = [...timers.values()].find((t) => t.ms === m.ENERGY_WEEKS_POLL_MS);
    ok(poll, label + " arms the 300 s poll after the error");
    poll.fn();
    want(calls.length, 2, label + " poll fires another fetch");
    sched.unmount();
  }
  const json = (error) => ({ json: async () => ({ ok: false, error }) });
  await pollAfter("401", "unauthorized (check MAGNETO_API_TOKEN)", (c) => c.resolve(json("unauthorized (check MAGNETO_API_TOKEN)")));
  await pollAfter("404", m.E_OLD_API, (c) => c.resolve(json(m.E_OLD_API)));
  await pollAfter("503", "energy weeks unavailable (HTTP 503)", (c) => c.resolve(json("energy weeks unavailable (HTTP 503)")));
  await pollAfter("network", m.E_UNREACH, (c) => c.reject(new TypeError("fetch failed")));
}

async function rowWK12(root) {
  const page = readText(root, "app/page.tsx");
  ok(page.split('import EnergyWeeksCard from "./energy-weeks-card";').length === 2, "page imports the card once");
  const code = codeOf(page);
  ok(code.split("<EnergyWeeksCard />").length === 2, "rendered once");
  ok(/<MystiqueEnergyMonthsCard \/>\s*(?:\{\s*\}\s*)?<EnergyWeeksCard \/>/.test(code), "directly after the months card");
  const card = readText(root, "app/energy-weeks-card.tsx");
  ok(card.startsWith('"use client";'), "client component");
  const cc = codeOf(card);
  // N-224: a min-height that lives only in a comment is not a chip style.
  ok(/minHeight:\s*24/.test(cc), "week chips are at least 24 px tall");
  // N-222: unknown is a dashed transparent outline; pending is a transparent outline. Solid cyan fails.
  const unknownArm = styleArm(cc, "unknown");
  const pendingArm = styleArm(cc, "pending");
  ok(unknownArm.includes('border: "1px dashed #6b7280"') && unknownArm.includes('background: "transparent"') && !unknownArm.includes("CYAN") && !unknownArm.includes("#7dd3fc"), "unknown bar is dashed and transparent");
  ok(pendingArm.includes('border: "1px solid #2a3540"') && pendingArm.includes('background: "transparent"') && !pendingArm.includes("CYAN") && !pendingArm.includes("#7dd3fc"), "pending bar is a transparent outline");
  ok((cc.match(/fetch\(/g) || []).length === 1, "one fetch, inside the scheduler opts");
  ok(!/setInterval|localStorage|sessionStorage|router\.refresh|magneto-refresh|NEXT_PUBLIC/.test(cc), "no tick, no storage, no public env");
  ok(!cc.includes("@/lib/magneto"), "card never imports the server client");
  const lib = codeOf(readText(root, "lib/energy-weeks.mjs"));
  ok(!/Date\.now\(|new Date\(\)|performance\.now|Intl\.DateTimeFormat|toLocale/.test(lib), "lib reads no clock and no locale");
  ok(!lib.includes(LAN_NEEDLE) && !cc.includes(LAN_NEEDLE), "no LAN address");
}

async function rowWK13(root) {
  const m = await loadMod(root);
  const req = createRequire(path.join(root, "package.json"));
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const loaded = await importTranspiled(root, "app/energy-weeks-card.tsx");
  try {
    const Card = loaded.mod.default;
    const html = (v) => renderToStaticMarkup(React.createElement(Card, { initialView: v }));
    const y = html({ kind: "data", data: m.normalizeEnergyWeeks(readFix(root, "young-57-first-1012"), 57), dim: false, staleNote: null });
    want((y.match(/data-energy-weeks-bar="/g) || []).length, 9, "9 bars rendered");
    ok(y.includes('data-energy-weeks-collapsed="48"') && y.includes("48 earlier weeks before history"), "collapsed line");
    want((y.match(/data-energy-weeks-row="20/g) || []).length, 9, "table: 9 week rows");
    want((y.match(/data-energy-weeks-row="collapsed"/g) || []).length, 1, "table: one collapsed row");
    ok(y.includes("<details") && y.includes("Week by week"), "native details");
    ok(y.includes('aria-pressed="true"') && (y.match(/data-energy-weeks-choice=/g) || []).length === 4, "4 choices, one pressed");
    // N-224: the rendered chip, not a comment in the source, is 24px with border-box.
    const chips = [...y.matchAll(/<button\b[^>]*>/g)].map((mm) => mm[0]).filter((t) => t.includes("data-energy-weeks-choice="));
    want(chips.length, 4, "4 week chips");
    for (const chip of chips) {
      ok(/box-sizing:border-box/.test(chip) && /min-height:24px/.test(chip), "rendered week chip is 24px border-box");
    }
    const er = html({ kind: "error", error: m.E_OLD_API });
    ok(er.includes(m.E_OLD_API) && er.includes("#6b7280") && !er.includes("data-energy-weeks-bar"), "old API: grey text, no bars");
    const un = html({ kind: "error", error: "unauthorized (check MAGNETO_API_TOKEN)" });
    ok(un.includes("#f0a8a8") && !un.includes("kWh"), "401 red, no numbers");
    const wt = html({ kind: "error", error: m.WAITING });
    ok(wt.includes('class="waiting"'), "empty store uses the waiting style");
    const rf = html(null);
    ok(rf.includes("refreshing") && !rf.includes("kWh"), "first paint: refreshing, no numbers");
    const hostile = clone(readFix(root, "ok-8")); hostile.tz = HOSTILE;
    const hz = html({ kind: "data", data: m.normalizeEnergyWeeks(hostile, 8), dim: false, staleNote: null });
    ok(!hz.includes("<img") && hz.includes("&lt;img"), "hostile tz stays text");
    // N-222: rendered unknown bar is dashed and transparent; pending stays a transparent outline, not solid cyan.
    const dec = html({ kind: "data", data: m.normalizeEnergyWeeks(readFix(root, "decreased"), 8), dim: false, staleNote: null });
    const unkStyle = renderedBarStyle(listItem(dec, "2026-W47"));
    want(unkStyle, "width:min(70%, 56px);height:28px;box-sizing:border-box;border:1px dashed #6b7280;background:transparent", "rendered unknown bar is dashed and transparent");
    ok(!unkStyle.includes("#7dd3fc"), "rendered unknown bar is not solid cyan");
    const unkVal = renderedValue(listItem(dec, "2026-W47"));
    want(unkVal.text, EM, "unknown week draws a dash");
    ok(!/\d/.test(unkVal.text), "unknown week shows no number");
    ok(unkVal.style.includes("color:#6b7280"), "unknown dash is grey");
    const pend = html({ kind: "data", data: m.normalizeEnergyWeeks(readFix(root, "pending-monday"), 8), dim: false, staleNote: null });
    for (const week of ["2026-W49", "2026-W50"]) {
      const chunk = listItem(pend, week);
      const st = renderedBarStyle(chunk);
      want(st, "width:min(70%, 56px);height:28px;box-sizing:border-box;border:1px solid #2a3540;background:transparent", week + " rendered pending bar is a transparent outline");
      ok(!st.includes("#7dd3fc"), week + " pending bar is not solid cyan");
      const pv = renderedValue(chunk);
      want(pv.text, EM, week + " pending dash");
      ok(!/\d/.test(pv.text), week + " pending week shows no number");
      ok(pv.style.includes("color:#6b7280"), week + " pending dash is grey");
    }
    // N-223: the 0-day dash is the same grey, and the accessible name matches the new label.
    const zdHtml = html({ kind: "data", data: m.normalizeEnergyWeeks(zeroDayBody(root), 8), dim: false, staleNote: null });
    const zd = listItem(zdHtml, "2026-W50");
    const zdVal = renderedValue(zd);
    const zdLabel = "no full day yet \u00b7 0 of 7 days (to 7 Dec 00:00)";
    want(zdVal.text, EM, "rendered 0-day dash");
    ok(zdVal.style.includes("color:#6b7280") && !zdVal.style.includes("color:#e5e7eb"), "rendered 0-day dash is grey");
    ok(renderedBarStyle(zd).includes("height:0%") && renderedBarStyle(zd).includes("min-height:0"), "rendered 0-day bar is zero height");
    ok(zd.includes('title="2026-W50 \u00b7 7\u201313 Dec \u00b7 ' + zdLabel + '"'), "rendered 0-day label");
    ok(zd.includes('aria-label="2026-W50, 7\u201313 Dec, ' + zdLabel + '"'), "rendered 0-day accessible name");
    ok(!zd.includes("kWh so far") && zdVal.text !== "0.0", "rendered 0-day label has no kWh figure");
    const zeros = html({ kind: "data", data: m.normalizeEnergyWeeks(readFix(root, "zero-kwh"), 8), dim: false, staleNote: null });
    const zeroItems = zeros.split('role="listitem"').slice(1);
    want(zeroItems.length, 8, "all-zero view renders 8 bars");
    ok(zeroItems.every((p) => renderedBarStyle(p).includes("height:0%") && renderedBarStyle(p).includes("min-height:0")), "all-zero view bars stay zero height");
  } finally {
    rmTranspiled(loaded);
  }
}

async function rowWK14(root) {
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.23.0", "package.json");
  want(lock.version + "|" + lock.packages[""].version, "0.23.0|0.23.0", "lock");
  const page = readText(root, "app/page.tsx");
  want(page.split('title: "Magneto \u2014 v0.23.0"').length - 1, 1, "title");
  ok(page.includes("web v0.23.0)"), "subtitle");
  want(JSON.stringify(pkg.dependencies), '{"next":"^15.0.0","react":"^19.0.0","react-dom":"^19.0.0"}', "no new deps");
}

async function rowWK15(root) {
  const ci = readText(root, ".github/workflows/ci.yml").split("\n").map((l) => l.trim());
  ok(ci.includes("- run: node scripts/check-energy-weeks.mjs"), "plain step");
  ok(ci.includes("- run: TZ=America/Los_Angeles node scripts/check-energy-weeks.mjs"), "TZ step");
  ok(ci.includes("- name: WK1 WK10 WK12 WK14 must fail on 4453ca01 (fail-on-main)"), "fail-on-main step");
  ok(ci.includes("WK_BASE: 4453ca01b7d974875fb8344a6653975f0bbc69a2"), "fail-on-main pin");
  const iPost = ci.indexOf("- run: node scripts/check-energy-weeks.mjs --post-build");
  ok(iPost > ci.indexOf("- run: npm run build"), "--post-build after the build");
  ok(ci.slice(iPost + 1, iPost + 4).some((l) => l === "MAGNETO_API_BASE_URL: http://127.0.0.1:8765"), "post-build loopback");
  const fx = readText(root, "scripts/fixtures/energy-weeks-bodies/PROVENANCE.tsv");
  for (const n of FIXTURES) ok(fx.includes(n + ".json\t"), "provenance " + n);
}

async function rowWK16(root) {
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
    if (t.includes("Mystique energy by week")) sawCard = true;
  }
  ok(sawCard, "the card is in the client bundle");
}

const ROWS = { WK1: rowWK1, WK2: rowWK2, WK3: rowWK3, WK4: rowWK4, WK5: rowWK5, WK6: rowWK6, WK7: rowWK7, WK8: rowWK8, WK9: rowWK9,
  WK10: rowWK10, WK11: rowWK11, WK12: rowWK12, WK13: rowWK13, WK14: rowWK14, WK15: rowWK15, WK16: rowWK16 };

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
console.log("check-energy-weeks" + (tag ? " " + tag : "") + ": " + res.passed + "/" + total + " PASS" + (res.skipped ? ", WK16 SKIP" : ""));
process.exit(res.failed ? 1 : 0);
