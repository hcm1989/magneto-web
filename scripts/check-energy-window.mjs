#!/usr/bin/env node
/**
 * CI (v1.92): read-only energy window card (GET /telemetry/mystique/energy/window via /api/energy-window).
 * Rows EW1-EW20. Plain CI has TZ unset; GitHub-hosted ubuntu-24.04 is UTC. CI also runs TZ=America/Los_Angeles.
 * EW3 itself compares UTC, America/Los_Angeles, Asia/Tokyo and Pacific/Kiritimati.
 * --post-build scans .next and fails (does not skip) when .next/static is absent.
 * Counting: a row that returns "skip" prints SKIP and is not a PASS.
 * Plain and TZ runs print "19/19 PASS, EW16 SKIP" (the leak scan is not run).
 * --post-build runs the scan, so EW16 PASS and the summary is "20/20 PASS".
 * --root=<absolute dir> runs EW1-EW15 against another tree (the v1.90 contract rows).
 * On 70fe70b3 (pre-v1.92 main) that run is mixed: EW1, EW12 and EW13 fail; EW2-EW11, EW14 and EW15 pass.
 * Those rows are not the v1.92 fail-on-main set.
 * --fail-on-main requires --root and runs only FAIL_ON_MAIN_ROWS (EW17, EW18, EW19, EW20).
 * On 70fe70b3 each of EW17, EW18, EW19 and EW20 fails. CI runs it as the step named
 * "EW17-EW20 must fail on 70fe70b3 (fail-on-main)" in .github/workflows/ci.yml (pin EW_BASE).
 * --only=EW3 runs one row (mutant harness). Built-ins only at the import level.
 * Every server binds 127.0.0.1. The token is a dummy and is never printed.
 *
 * Mutant map: EM1 EW10, EM2 EW3, EM3 EW3, EM4 EW6, EM5 EW5, EM6 EW4, EM7 EW8, EM8 EW7/EW9,
 * EM9 EW6, EM10 EW9, EM11 EW13, EM12 EW13, EM13 EW8, EM14 EW13, EM15 EW14, EM16 EW2, EM17 EW15,
 * EM18 EW13, EM19 EW3, EM20 EW3, EM21 EW2, EM22 EW2, EM23 EW14, EM24 EW11, EM25 EW12, EM26 EW7, EM27 EW13,
 * EM28 EW17/EW18, EM29 EW17, EM30 EW19, EM31 EW19, EM32 EW20.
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
const DUMMY = "dummy-v190-not-a-token";
const EM = "\u2014";
const POST_BUILD = process.argv.includes("--post-build");
const ENV_TOKEN = /^dummy-[a-z0-9-]{3,60}$/.test(process.env.MAGNETO_API_TOKEN ?? "") ? process.env.MAGNETO_API_TOKEN : "";
const LEAK_TOKENS = ENV_TOKEN && ENV_TOKEN !== DUMMY ? [DUMMY, ENV_TOKEN] : [DUMMY];
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/window";
const FIXTURES = ["ok-last-month", "ok-zero", "partial-late-end", "pending-this-month-open", "pending-end-yesterday-no-today", "unknown-missing-start", "unknown-decreased"];
const BASE_ROWS = ["EW1", "EW2", "EW3", "EW4", "EW5", "EW6", "EW7", "EW8", "EW9", "EW10", "EW11", "EW12", "EW13", "EW14", "EW15"];
const FAIL_ON_MAIN_ROWS = ["EW17", "EW18", "EW19", "EW20"];
const HEAD_ROWS = BASE_ROWS.concat(FAIL_ON_MAIN_ROWS, ["EW16"]);
const HOSTILE = "<img src=x onerror=alert(9)>";
const PROBE_ISO = ["2026-03-29T00:59:59Z", "2026-03-29T22:59:59Z", "2026-03-29T23:00:00Z", "2026-10-24T23:00:00Z", "2026-10-25T23:59:59Z", "2026-07-01T22:59:59Z", "2026-07-01T23:00:00Z"];
const PROBE_EXPECT = ["2026-03-29", "2026-03-29", "2026-03-30", "2026-10-25", "2026-10-25", "2026-07-01", "2026-07-02"];

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFix = (root, n) => JSON.parse(readText(root, "scripts/fixtures/energy-window-bodies/" + n + ".json"));
const clone = (v) => JSON.parse(JSON.stringify(v));
function codeOf(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
}
async function loadMod(root) {
  const p = path.join(root, "lib/energy-window.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/energy-window.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
function visible(card) {
  const bits = [card.title, card.pill, card.message, card.heading, card.value, card.note, card.tzNote, card.skewNote, card.hint, card.footer, card.caption, card.retention, card.customMessage, card.clockNote, card.aria];
  for (const p of card.presets || []) bits.push(p.text);
  for (const line of card.audit || []) bits.push(line);
  return bits.filter((x) => typeof x === "string").join("\n");
}
function cardOf(m, body, today) {
  const day = today || body.today;
  let s = m.stepEnergyWindow(m.createEnergyWindowState(), { type: "loading", presets: m.presets(day), today: day, selected: "lastMonth", start: body.start, end: body.end });
  s = m.stepEnergyWindow(s, { type: "result", input: { ok: true, body: m.pickEnergyWindow(body) }, start: body.start, end: body.end });
  return { state: s, card: m.buildEnergyWindowCard(s) };
}

if (process.argv.includes("--tz-probe")) {
  const dir = process.env.EW_ROOT || rootHere;
  const m = await import(pathToFileURL(path.join(dir, "lib/energy-window.mjs")).href);
  const out = PROBE_ISO.map((iso) => {
    const today = m.lisbonToday(Date.parse(iso));
    const p = m.presets(today);
    return { today, y: p.yesterday, l7: p.last7, mo: p.monthSoFar, lm: p.lastMonth };
  });
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

async function rowEW1(root) {
  const m = await loadMod(root);
  want(m.TITLE, "Energy in a date range \u00b7 read-only", "title");
  want(m.CLIENT_TIMEOUT_MS, 10000, "client timeout");
  want(m.MAX_DAYS, 400, "max days");
  want(m.DATE_MIN, "2020-01-01", "min");
  want(m.DATE_MAX, "2100-12-31", "max");
  want(m.LISBON, "Europe/Lisbon", "lisbon");
  ok(m.LOADING === "loading\u2026" && m.E_422.includes("HTTP 422") && m.E_OLD_API.includes("0.122.0"), "fixed texts");
  ok(m.CAPTION.includes("(on the 1st) Last month"), "caption says Last month is pending on the 1st");
  for (const n of FIXTURES.concat(["ok-tenths", "partial-late-start", "partial-late-both", "pending-future"])) {
    const b = readFix(root, n);
    const r = m.normalizeEnergyWindow(b, { start: b.start, end: b.end });
    ok(r.ok === true, n + " accepted");
    const picked = m.pickEnergyWindow(b);
    ok(m.normalizeEnergyWindow(picked, { start: b.start, end: b.end }).ok === true, n + " picked");
    ok(!("extra" in picked), n + " no extra");
  }
}

async function rowEW2(root) {
  const m = await loadMod(root);
  want(m.DATE_RE.source, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "ascii class");
  ok(m.DATE_RE.flags === "", "no unicode flag");
  const matrix = JSON.parse(readText(root, "scripts/fixtures/energy-window-bodies/parse-window-matrix.json"));
  ok(Array.isArray(matrix.rows) && matrix.rows.length > 400, "matrix size");
  ok(matrix.rows.some((r) => r.start === "0001-01-01" && r.reason === "date out of bounds"), "year 0001 row");
  ok(matrix.rows.some((r) => r.start === "0099-12-31" && r.reason === "date out of bounds"), "year 0099 row");
  for (const row of matrix.rows) {
    const g = m.validateRange(row.start, row.end);
    if (row.ok) {
      if (!g.ok || g.start !== row.norm_start || g.end !== row.norm_end) throw new Error("matrix ok " + row.start + ".." + row.end);
    } else if (g.ok || g.reason !== row.reason) {
      throw new Error("matrix " + JSON.stringify(row.start) + ".." + JSON.stringify(row.end) + " py " + row.reason + " js " + (g.ok ? "ok" : g.reason));
    }
  }
  want(m.validateRange("2101-01-05", "2100-12-31").reason, "date out of bounds", "crossed is bounds");
  want(m.validateRange("2026-02-02", "2026-02-01").reason, "end before start", "order after bounds");
  const days400 = m.addDays("2020-01-01", 399);
  const days401 = m.addDays("2020-01-01", 400);
  ok(m.validateRange("2020-01-01", days400).ok === true, "400 allowed");
  want(m.validateRange("2020-01-01", days401).reason, "period too long", "401 rejected");
  want(m.customForm("", "2026-01-01").message, "enter both dates", "empty is the form message");
  ok(!m.DATE_RE.test("\u0662\u0660\u0662\u0666-\u0661\u0661-\u0660\u0661"), "arabic-indic rejected by the class");
}

function probe(root, tz) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--tz-probe"], {
    env: { ...process.env, TZ: tz, EW_ROOT: root },
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error("tz probe " + tz + " failed");
  return r.stdout;
}

async function rowEW3(root) {
  const m = await loadMod(root);
  for (let i = 0; i < PROBE_ISO.length; i++) want(m.lisbonToday(Date.parse(PROBE_ISO[i])), PROBE_EXPECT[i], PROBE_ISO[i]);
  const zones = ["UTC", "America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati"];
  const dumps = zones.map((tz) => probe(root, tz));
  ok(dumps.every((d) => d === dumps[0] && d.length > 50), "preset output identical in UTC, Los Angeles, Tokyo and Kiritimati");
  want(m.addDays("2026-11-30", 1), "2026-12-01", "end+1 November");
  want(m.addDays("2028-02-28", 1), "2028-02-29", "end+1 leap");
  const dec6 = m.presets("2026-12-06");
  want(dec6.yesterday.start, "2026-12-05", "yesterday start");
  want(dec6.yesterday.end, "2026-12-05", "yesterday ends yesterday");
  want(dec6.last7.end, "2026-12-05", "last 7 ends yesterday");
  want(m.inclusiveDays(dec6.last7.start, dec6.last7.end), 7, "last 7 is 7 days");
  want(dec6.last7.scent, "7 closed days", "scent");
  want(dec6.monthSoFar.start, "2026-12-01", "month so far start");
  want(dec6.monthSoFar.end, "2026-12-05", "month so far ends yesterday");
  ok(dec6.monthSoFar.disabled === false, "month so far enabled after the 1st");
  want(dec6.lastMonth.start, "2026-11-01", "last month start");
  want(dec6.lastMonth.end, "2026-11-30", "last month end");
  const first = m.presets("2026-12-01");
  ok(first.monthSoFar.disabled === true && first.monthSoFar.start === null, "disabled on the 1st");
  want(first.lastMonth.start, "2026-11-01", "last month on the 1st");
  want(m.presets("2028-03-01").yesterday.start, "2028-02-29", "leap yesterday");
  want(m.presets("2026-01-01").last7.start, "2025-12-25", "last 7 crosses the year");
  const dec2 = m.presets("2026-12-02");
  want(dec2.yesterday.start + ".." + dec2.yesterday.end, dec2.monthSoFar.start + ".." + dec2.monthSoFar.end, "2 Dec: Yesterday and This month so far are the same days");
  const dec8 = m.presets("2026-12-08");
  want(dec8.last7.start + ".." + dec8.last7.end, dec8.monthSoFar.start + ".." + dec8.monthSoFar.end, "8 Dec: Last 7 days and This month so far are the same days");
  ok(dec6.yesterday.end < "2026-12-06" && dec6.last7.end < "2026-12-06" && dec6.lastMonth.end < "2026-12-06", "presets end before today");
}

async function rowEW4(root) {
  const m = await loadMod(root);
  const okBody = readFix(root, "ok-last-month");
  const zero = readFix(root, "ok-zero");
  const tenths = readFix(root, "ok-tenths");
  const a = cardOf(m, okBody);
  const z = cardOf(m, zero);
  const t = cardOf(m, tenths);
  want(a.card.value, "175.0 kWh", "175.0");
  want(z.card.value, "0.0 kWh", "zero is a number");
  ok(!z.card.value.includes(EM), "zero is not a dash");
  want(t.card.value, "175.1 kWh", "tenths from the API kwh");
  want(a.state.data.kwh, okBody.kwh, "view keeps the API kwh");
  want(t.state.data.kwh, tenths.kwh, "tenths view keeps the API kwh");
  want(a.card.note, m.OK_NOTE, "ok caption");
  ok(a.card.heading.includes("30 calendar days") && a.card.heading.includes("1 Nov 2026"), "heading");
  const src = codeOf(readText(root, "lib/energy-window.mjs"));
  const fn = src.slice(src.indexOf("function valueOf"), src.indexOf("function lateSide"));
  ok(fn.includes("kwh.toFixed(1)") && !/wh\s*\/\s*1000|wh\s*\/\s*100\b/.test(fn), "value line does not recompute from wh");
}

async function rowEW5(root) {
  const m = await loadMod(root);
  const end = cardOf(m, readFix(root, "partial-late-end")).card;
  const start = cardOf(m, readFix(root, "partial-late-start")).card;
  const both = cardOf(m, readFix(root, "partial-late-both")).card;
  ok(end.value.includes("175.0 kWh (partial)") && end.value.includes("(partial)"), "partial marker");
  ok(end.note.includes("late (end)") && end.tone === "amber", "end side, amber");
  ok(start.note.includes("late (start)"), "start side");
  ok(both.note.includes("late (both)"), "both sides");
}

async function rowEW6(root) {
  const m = await loadMod(root);
  const open = cardOf(m, readFix(root, "pending-this-month-open")).card;
  const yest = cardOf(m, readFix(root, "pending-end-yesterday-no-today")).card;
  const future = cardOf(m, readFix(root, "pending-future")).card;
  const missing = cardOf(m, readFix(root, "unknown-missing-start"));
  want(open.value, EM, "pending dash");
  ok(!open.value.includes("0") && open.note.includes("Not closed yet") && open.note.includes("7 Dec 2026"), "open sentence");
  ok(yest.note.includes("Waiting for today's midnight reading"), "yesterday sentence");
  ok(future.note.includes("Starts in the future") && future.note.includes("13 Dec 2026"), "future sentence");
  ok(!open.note.toLowerCase().includes("late") && !yest.note.toLowerCase().includes("late"), "pending sentence does not claim late");
  const nullLine = missing.card.audit.find((l) => l.startsWith("start reading"));
  want(nullLine, "start reading: not stored", "null snap is not stored");
  ok(!nullLine.includes("late") && !visible(missing.card).includes("on time"), "null snap is not called late or on time");
  ok(visible(missing.card).includes("oldest stored reading:"), "oldest stored reading");
}

async function rowEW7(root) {
  const m = await loadMod(root);
  const dec = cardOf(m, readFix(root, "unknown-decreased")).card;
  const miss = cardOf(m, readFix(root, "unknown-missing-start")).card;
  ok(dec.note.includes("counter went down") && dec.value === EM, "decreased");
  ok(miss.note.includes("not stored") && miss.note.includes("start reading 2026-11-01 missing") && miss.note.includes("newest stored reading:"), "missing");
  const base = clone(readFix(root, "unknown-decreased"));
  for (const reason of [HOSTILE, "constructor", "__proto__"]) {
    const b = clone(base);
    b.reason = reason;
    b.tz = "Pacific/NotLisbon" + reason;
    b.source = reason;
    const n = m.normalizeEnergyWindow(b, { start: b.start, end: b.end });
    ok(n.ok === true && n.view.reason === null, "non-canonical reason dropped");
    const card = m.buildEnergyWindowCard(m.stepEnergyWindow(m.stepEnergyWindow(m.createEnergyWindowState(), {
      type: "loading", presets: m.presets(b.today), today: b.today, selected: "lastMonth", start: b.start, end: b.end,
    }), { type: "result", input: { ok: true, body: b }, start: b.start, end: b.end }));
    const text = visible(card);
    want(card.note, "No number.", "other reason");
    ok(!text.includes(reason) && !text.includes("<img") && !text.includes("constructor") && !text.includes("__proto__") && !text.includes("Pacific/NotLisbon"), "hostile text absent");
    ok(text.includes(m.TZ_NOTE) && !text.includes("NotLisbon"), "tz note is the fixed sentence");
  }
}

function breakBody(root, name, edit) {
  const b = clone(readFix(root, name));
  edit(b);
  return b;
}

async function rowEW8(root) {
  const m = await loadMod(root);
  const reqOf = (b) => ({ start: "2026-11-01", end: "2026-11-30" });
  const cases = [
    ["not object", null, reqOf()],
    ["missing key", breakBody(root, "ok-last-month", (b) => { delete b.kwh; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["echo", readFix(root, "ok-last-month"), { start: "2026-11-02", end: "2026-11-30" }],
    ["days", breakBody(root, "ok-last-month", (b) => { b.days = 31; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["in_progress pending", breakBody(root, "pending-this-month-open", (b) => { b.status = "in_progress"; }), { start: "2026-12-01", end: "2026-12-06" }],
    ["in_progress unknown", breakBody(root, "unknown-missing-start", (b) => { b.status = "in_progress"; b.reason = null; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["today", breakBody(root, "ok-last-month", (b) => { b.today = "2026-13-01"; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["as_of", breakBody(root, "ok-last-month", (b) => { b.as_of = "yesterday"; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["null kwh", breakBody(root, "ok-last-month", (b) => { b.kwh = null; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["pending kwh", breakBody(root, "pending-this-month-open", (b) => { b.kwh = 1; }), { start: "2026-12-01", end: "2026-12-06" }],
    ["partial late false", breakBody(root, "partial-late-end", (b) => { b.late = false; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["wh delta", breakBody(root, "ok-last-month", (b) => { b.wh = 1; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["ok open", breakBody(root, "ok-last-month", (b) => { b.today = "2026-11-30"; b.snapshots.last_day = "2026-11-30"; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["partial open", breakBody(root, "partial-late-end", (b) => { b.today = "2026-11-30"; b.snapshots.last_day = "2026-11-30"; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["pending reason", breakBody(root, "pending-this-month-open", (b) => { b.reason = "missing snapshot"; }), { start: "2026-12-01", end: "2026-12-06" }],
    ["unknown reason type", breakBody(root, "unknown-missing-start", (b) => { b.reason = 1; }), { start: "2026-11-01", end: "2026-11-30" }],
    ["snap date", breakBody(root, "pending-this-month-open", (b) => { b.snap_start.date = "2026-12-02"; }), { start: "2026-12-01", end: "2026-12-06" }],
    ["schema", breakBody(root, "ok-last-month", (b) => { b.schema_version = 2; }), { start: "2026-11-01", end: "2026-11-30" }],
  ];
  for (const [name, body, req] of cases) {
    const r = m.normalizeEnergyWindow(body, req);
    ok(r.ok === false, name + " rejected");
    if (name === "schema") want(r.error, m.E_SCHEMA, "schema");
    else want(r.error, m.E_BAD, name);
    ok(!JSON.stringify(r).includes("175.0"), name + " has no number");
  }
}

async function rowEW9(root) {
  const m = await loadMod(root);
  want(JSON.stringify(m.mapEnergyWindowHttp(401, "Invalid token")), '{"ok":false,"code":401}', "401 code only");
  want(m.mapEnergyWindowHttp(404).error, m.E_OLD_API, "404");
  const a = m.mapEnergyWindowHttp(422, "bad date");
  const b = m.mapEnergyWindowHttp(422, [{ type: "string_pattern_mismatch", msg: HOSTILE }]);
  want(a.error, m.E_422, "422 string");
  want(b.error, a.error, "422 list matches string");
  ok(!JSON.stringify(a).includes("bad date") && !JSON.stringify(b).includes("<img") && !JSON.stringify(b).includes("onerror"), "422 detail dropped");
  want(m.mapEnergyWindowHttp(500, "MAGNETO_API_TOKEN is not configured").error, "energy window unavailable (HTTP 500)", "500");
  want(m.mapEnergyWindowHttp(503, "no energy snapshots yet").error, m.E_WAIT, "503 wait");
  want(m.mapEnergyWindowHttp(503, "timezone unavailable").error, m.E_TZ, "503 tz");
  want(m.mapEnergyWindowHttp(503, HOSTILE).error, "energy window unavailable (HTTP 503)", "other 503");
  ok(!m.mapEnergyWindowHttp(503, HOSTILE).error.includes("<img"), "hostile 503 detail dropped");
  want(m.mapEnergyWindowHttp(502).error, "energy window unavailable (HTTP 502)", "502");
  want(m.mapEnergyWindowHttp(504).error, "energy window unavailable (HTTP 504)", "504");
  want(m.mapEnergyWindowHttp(400).error, m.E_400, "400");
  const timeout = new Error("t"); timeout.name = "TimeoutError";
  want(m.catchEnergyWindow(timeout, false), m.E_TIMEOUT, "timeout");
  want(m.catchEnergyWindow(new TypeError("fetch failed"), false), m.E_UNREACH, "unreachable");
  want(m.catchEnergyWindow(new SyntaxError("bad"), true), m.E_BAD, "bad json");
  const unset = new Error("MAGNETO_API_TOKEN is not set");
  want(m.catchEnergyWindow(unset, false), "MAGNETO_API_TOKEN is not set", "token unset text");
  want(m.safeError({ kind: "token_unset" }), "MAGNETO_API_TOKEN is not set", "safe token");
  want(m.safeError({ code: 401 }), m.UNAUTH, "safe 401");
  want(m.safeError({ error: HOSTILE }), m.E_UNREACH, "safe drops hostile");
}

function rewriteLibs(root, src) {
  return src.replace(/from "@\/lib\/([\w.-]+\.mjs)"/g, (_, f) => "from " + JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href));
}
async function importTranspiled(root, rel, extra) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  let src = rewriteLibs(root, readText(root, rel));
  if (extra) src = extra(src);
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: rel }).outputText;
  const tmp = path.join(root, "scripts", "_ew_" + crypto.randomBytes(4).toString("hex") + ".mjs");
  fs.writeFileSync(tmp, js);
  try { return { mod: await import(pathToFileURL(tmp).href), tmp }; }
  catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}

function fakeServer(root) {
  const body = readFix(root, "ok-last-month");
  const st = { mode: "ok", hits: [] };
  const server = http.createServer((req, res) => {
    const host = req.headers.host || "";
    st.hits.push({ method: req.method, url: req.url, auth: req.headers.authorization === "Bearer " + DUMMY, host: host.startsWith("127.0.0.1") });
    const send = (code, payload) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(typeof payload === "string" ? payload : JSON.stringify(payload)); };
    if (req.method !== "GET" || !req.url.startsWith(UPSTREAM + "?")) return send(404, { detail: "Not Found" });
    if (req.headers.authorization !== "Bearer " + DUMMY) return send(401, { detail: "Invalid token" });
    if (st.mode === "ok") return send(200, body);
    if (st.mode === "wait") return send(503, { detail: "no energy snapshots yet" });
    if (st.mode === "tz") return send(503, { detail: "timezone unavailable" });
    if (st.mode === "503x") return send(503, { detail: HOSTILE });
    if (st.mode === "500") return send(500, { detail: "MAGNETO_API_TOKEN is not configured" });
    if (st.mode === "404") return send(404, { detail: "Not Found" });
    if (st.mode === "422s") return send(422, { detail: "bad date" });
    if (st.mode === "422l") return send(422, { detail: [{ msg: HOSTILE }] });
    if (st.mode === "502") return send(502, { detail: "bad gateway" });
    if (st.mode === "504") return send(504, { detail: "gateway timeout" });
    if (st.mode === "garbage") return send(200, "{");
    if (st.mode === "hostile") {
      const b = clone(readFix(root, "unknown-decreased"));
      b.reason = HOSTILE;
      b.tz = "Pacific/NotLisbon";
      return send(200, b);
    }
    return send(500, {});
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port, st }));
  });
}

async function rowEW10(root) {
  const m = await loadMod(root);
  const f = await fakeServer(root);
  const saved = { b: process.env.MAGNETO_API_BASE_URL, t: process.env.MAGNETO_API_TOKEN };
  let loaded = null;
  try {
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + f.port;
    process.env.MAGNETO_API_TOKEN = DUMMY;
    ok(process.env.MAGNETO_API_BASE_URL.startsWith("http://127.0.0.1:"), "loopback only");
    loaded = await importTranspiled(root, "lib/magneto.ts");
    const mag = loaded.mod;
    const r = await mag.fetchEnergyWindow("2026-11-01", "2026-11-30");
    ok(r.ok === true, "200 ok");
    ok(m.normalizeEnergyWindow(r.body, { start: "2026-11-01", end: "2026-11-30" }).ok === true, "picked body validates");
    ok(!JSON.stringify(r).includes(DUMMY), "token not in the result");
    want(f.st.hits.length, 1, "one upstream request");
    want(f.st.hits[0].url, UPSTREAM + "?start=2026-11-01&end=2026-11-30", "inclusive end, nothing else");
    ok(f.st.hits[0].auth === true && f.st.hits[0].method === "GET" && f.st.hits[0].host === true, "bearer on loopback");
    const before = f.st.hits.length;
    await mag.fetchEnergyWindow("2026-02-30", "2026-03-01");
    await mag.fetchEnergyWindow("2101-01-05", "2100-12-31");
    await mag.fetchEnergyWindow("2026-02-02", "2026-02-01");
    await mag.fetchEnergyWindow("2020-01-01", m.addDays("2020-01-01", 400));
    want(f.st.hits.length, before, "invalid range makes zero upstream requests");
    const modes = { wait: m.E_WAIT, tz: m.E_TZ, "503x": "energy window unavailable (HTTP 503)", "500": "energy window unavailable (HTTP 500)", "404": m.E_OLD_API, "422s": m.E_422, "422l": m.E_422, "502": "energy window unavailable (HTTP 502)", "504": "energy window unavailable (HTTP 504)", garbage: m.E_BAD };
    for (const [mode, exp] of Object.entries(modes)) {
      f.st.mode = mode;
      const x = await mag.fetchEnergyWindow("2026-11-01", "2026-11-30");
      want(x.ok === false && x.error, exp, "mode " + mode);
      ok(!JSON.stringify(x).includes("<img") && !JSON.stringify(x).includes("onerror"), "mode " + mode + " drops detail");
    }
    f.st.mode = "hostile";
    const h = await mag.fetchEnergyWindow("2026-11-01", "2026-11-30");
    ok(h.ok === true && !JSON.stringify(h).includes("<img") && !JSON.stringify(h).includes("Pacific/NotLisbon"), "hostile reason and tz are not on the wire");
    want(h.body.reason, null, "hostile reason becomes null");
    f.st.mode = "ok";
    process.env.MAGNETO_API_TOKEN = "dummy-v190-wrong";
    want(JSON.stringify(await mag.fetchEnergyWindow("2026-11-01", "2026-11-30")), '{"ok":false,"code":401}', "401 code only");
    const hits = f.st.hits.length;
    process.env.MAGNETO_API_TOKEN = "";
    want(JSON.stringify(await mag.fetchEnergyWindow("2026-11-01", "2026-11-30")), '{"ok":false,"code":0,"kind":"token_unset"}', "token unset");
    want(f.st.hits.length, hits, "token unset does not call upstream");
    const closed = await new Promise((res) => { const s = http.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + closed;
    process.env.MAGNETO_API_TOKEN = DUMMY;
    const down = await mag.fetchEnergyWindow("2026-11-01", "2026-11-30");
    want(down.ok === false && down.error, m.E_UNREACH, "closed loopback port");
  } finally {
    if (saved.b === undefined) delete process.env.MAGNETO_API_BASE_URL; else process.env.MAGNETO_API_BASE_URL = saved.b;
    if (saved.t === undefined) delete process.env.MAGNETO_API_TOKEN; else process.env.MAGNETO_API_TOKEN = saved.t;
    if (loaded) fs.rmSync(loaded.tmp, { force: true });
    await new Promise((res) => f.server.close(res));
  }
}

async function rowEW11(root) {
  const routeText = readText(root, "app/api/energy-window/route.ts");
  const bare = routeText.replace(/\/\*[\s\S]*?\*\//g, "");
  ok(/export async function GET\(/.test(bare) && !/export async function (POST|PUT|PATCH|DELETE|HEAD)\(/.test(bare), "GET only");
  ok(routeText.includes('dynamic = "force-dynamic"') && routeText.includes("no-store"), "force-dynamic + no-store");
  const f = await fakeServer(root);
  const saved = { b: process.env.MAGNETO_API_BASE_URL, t: process.env.MAGNETO_API_TOKEN };
  let mag = null;
  let route = null;
  try {
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + f.port;
    process.env.MAGNETO_API_TOKEN = DUMMY;
    mag = await importTranspiled(root, "lib/magneto.ts");
    route = await importTranspiled(root, "app/api/energy-window/route.ts", (src) => src.replace('from "@/lib/magneto"', "from " + JSON.stringify(pathToFileURL(mag.tmp).href)));
    const good = await route.mod.GET(new Request("http://127.0.0.1/api/energy-window?start=2026-11-01&end=2026-11-30&injected=1&start_path=../x"));
    want(good.status, 200, "valid is 200");
    want(good.headers.get("cache-control"), "no-store", "no-store");
    want(f.st.hits[0].url, UPSTREAM + "?start=2026-11-01&end=2026-11-30", "extra params not forwarded");
    const before = f.st.hits.length;
    const bad = [
      "http://127.0.0.1/api/energy-window",
      "http://127.0.0.1/api/energy-window?start=2026-11-01",
      "http://127.0.0.1/api/energy-window?start=2026-11-01&start=2026-11-02&end=2026-11-30",
      "http://127.0.0.1/api/energy-window?start=2026-02-30&end=2026-03-01",
      "http://127.0.0.1/api/energy-window?start=2101-01-05&end=2100-12-31",
      "http://127.0.0.1/api/energy-window?end=2026-11-30&end=2026-12-01&start=2026-11-01",
    ];
    for (const url of bad) {
      const res = await route.mod.GET(new Request(url));
      want(res.status, 400, "400 " + url);
      const body = await res.json();
      want(body.error, "energy window unavailable (HTTP 400)", "400 text");
    }
    want(f.st.hits.length, before, "invalid proxy requests do not reach upstream");
  } finally {
    if (saved.b === undefined) delete process.env.MAGNETO_API_BASE_URL; else process.env.MAGNETO_API_BASE_URL = saved.b;
    if (saved.t === undefined) delete process.env.MAGNETO_API_TOKEN; else process.env.MAGNETO_API_TOKEN = saved.t;
    if (mag) fs.rmSync(mag.tmp, { force: true });
    if (route) fs.rmSync(route.tmp, { force: true });
    await new Promise((res) => f.server.close(res));
  }
}

async function renderView(root, card) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const libUrl = (n) => pathToFileURL(path.join(root, "lib", n)).href;
  let src = readText(root, "app/energy-window-card.tsx").replace(/^"use client";\s*/, "");
  src = src.replace('from "@/lib/energy-window.mjs"', "from " + JSON.stringify(libUrl("energy-window.mjs"))).replace('from "@/lib/waiting.mjs"', "from " + JSON.stringify(libUrl("waiting.mjs")));
  const js = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }, fileName: "energy-window-card.tsx" }).outputText;
  const tmp = path.join(root, "scripts", "_ew_ssr_" + crypto.randomBytes(4).toString("hex") + ".mjs");
  fs.writeFileSync(tmp, js);
  try {
    const mod = await import(pathToFileURL(tmp).href);
    return {
      html: renderToStaticMarkup(React.createElement(mod.EnergyWindowCardView, { card })),
      idle: renderToStaticMarkup(React.createElement(mod.default)),
    };
  } finally { fs.rmSync(tmp, { force: true }); }
}

async function rowEW12(root) {
  const m = await loadMod(root);
  const day = "2026-12-06";
  const states = {
    ok: cardOf(m, readFix(root, "ok-last-month"), day).card,
    partial: cardOf(m, readFix(root, "partial-late-end"), day).card,
    pending: cardOf(m, readFix(root, "pending-this-month-open"), day).card,
    unknown: cardOf(m, readFix(root, "unknown-missing-start"), day).card,
    waiting: m.buildEnergyWindowCard(m.stepEnergyWindow(m.createEnergyWindowState(), { type: "result", input: m.mapEnergyWindowHttp(503, "no energy snapshots yet"), start: "2026-11-01", end: "2026-11-30" })),
    error: m.buildEnergyWindowCard(m.stepEnergyWindow(m.createEnergyWindowState(), { type: "result", input: m.mapEnergyWindowHttp(500), start: "2026-11-01", end: "2026-11-30" })),
    unauth: m.buildEnergyWindowCard(m.stepEnergyWindow(m.createEnergyWindowState(), { type: "result", input: m.mapEnergyWindowHttp(401), start: "2026-11-01", end: "2026-11-30" })),
    loading: m.buildEnergyWindowCard(m.stepEnergyWindow(m.createEnergyWindowState(), { type: "loading", presets: m.presets(day), today: day, selected: "lastMonth", start: "2026-11-01", end: "2026-11-30" })),
    idle: m.buildEnergyWindowCard(m.createEnergyWindowState()),
    invalid: m.buildEnergyWindowCard({ ...m.createEnergyWindowState(), phase: "invalid", presets: m.presets("2026-12-01"), today: "2026-12-01" }),
  };
  const src = readText(root, "app/energy-window-card.tsx");
  ok(!src.includes("dangerouslySetInnerHTML"), "no raw html");
  ok(/e\.currentTarget\.focus\(\)/.test(src), "focus stays on the pressed control");
  const bodySrc = src.slice(src.indexOf("export default function"));
  const effectAt = bodySrc.indexOf("useEffect(");
  ok(effectAt > 0 && !/lisbonToday|presets\(/.test(bodySrc.slice(0, effectAt)), "presets are not resolved during render");
  for (const [key, card] of Object.entries(states)) {
    const { html, idle } = await renderView(root, card);
    ok(html.includes('data-energy-window="1"') && html.includes('data-state="' + key + '"'), key + " data-state");
    ok(html.includes('aria-live="polite"') && html.includes('aria-busy='), key + " live region");
    ok(html.includes('aria-label="Range presets"'), key + " preset group");
    ok(html.includes('role="group"') && html.includes("aria-label=\"" + card.aria.slice(0, 24)), key + " result group uses the card aria");
    ok(html.includes("<label") && html.includes('for="ew-from"') && html.includes('for="ew-to"') && html.includes("From (inclusive)") && html.includes("To (inclusive)"), key + " labels");
    ok(!/<details[^>]*\sopen[\s>]/.test(html), key + " details closed");
    ok(!/<script|<iframe|dangerously/i.test(html), key + " text only");
    ok(idle.includes('data-state="idle"') && idle.includes("loading"), "default export is idle loading");
    const today = m.lisbonToday(Date.now());
    const live = m.presets(today);
    const liveCard = m.buildEnergyWindowCard(m.stepEnergyWindow(m.createEnergyWindowState(), { type: "loading", presets: live, today: today, selected: "lastMonth", start: live.lastMonth.start, end: live.lastMonth.end }));
    const liveLabel = liveCard.presets.find((p) => p.id === "lastMonth").text;
    ok(!idle.includes(liveLabel), "idle html has no resolved preset date");
    if (key === "ok") {
      ok(html.includes("175.0 kWh") && html.includes("7 closed days") && html.includes("1 Nov 2026"), "ok labels");
      ok(html.includes("How this was measured"), "audit present");
    }
    if (key === "loading") ok(html.includes('aria-busy="true"'), "busy while loading");
    if (key === "invalid") ok(html.includes("from the 2nd") && html.includes("enter both dates") && html.includes("readings are kept 400 days") && html.includes("disabled"), "1st label, empty form, retention");
    if (key === "error" || key === "unauth" || key === "waiting") ok(html.includes("Check again"), key + " check again");
  }
}

function abortError() {
  const e = new Error("The operation was aborted");
  e.name = "AbortError";
  return e;
}

async function rowEW13(root) {
  const m = await loadMod(root);
  const lib = codeOf(readText(root, "lib/energy-window.mjs"));
  ok(!lib.includes("process.env") && !lib.includes(UPSTREAM) && !/from\s+["'][^"']*magneto/.test(lib), "client lib has no env, path, or server import");
  ok(!/\bsetTimeout\b|\bsetInterval\b|visibilitychange/.test(lib), "no timer chain and no visibility listener");
  const issue = lib.slice(lib.indexOf("async function issue"));
  const guardAt = issue.indexOf("if (id !== seq || stopped) return;");
  const mapAt = issue.indexOf("fixedError(");
  ok(guardAt > issue.indexOf("catch (e)") && mapAt > guardAt, "seq check runs before error mapping");
  const origTimeout = globalThis.setTimeout;
  const origInterval = globalThis.setInterval;
  let timers = 0;
  globalThis.setTimeout = (...a) => { timers += 1; return origTimeout(...a); };
  globalThis.setInterval = (...a) => { timers += 1; return origInterval(...a); };
  try {
    const calls = [];
    let now = Date.parse("2026-11-15T12:00:00Z");
    const held = [];
    const ctrl = m.createEnergyWindowController({
      nowFn: () => now,
      fetchFn: (start, end, signal) => new Promise((resolve, reject) => {
        calls.push([start, end]);
        const job = { resolve, reject };
        held.push(job);
        signal.addEventListener("abort", () => reject(abortError()));
      }),
      onCard: () => {},
    });
    const cards = [];
    const watch = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-06T12:00:00Z"),
      fetchFn: (start, end, signal) => new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(abortError()));
        if (start === "2026-12-05") resolve({ ok: true, body: m.pickEnergyWindow(readFix(root, "ok-zero")) });
      }),
      onCard: (c) => cards.push(c),
    });
    const first = watch.start();
    await watch.select("yesterday");
    await first;
    ok(!cards.some((c) => visible(c).includes("energy window timeout")), "superseded abort is not a timeout");
    ok(cards[cards.length - 1].value === "0.0 kWh" && cards[cards.length - 1].heading.includes("5 Dec 2026"), "late reply lost; yesterday won");
    let releaseLate = null;
    let lateCalls = 0;
    const lateCards = [];
    const late = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-06T12:00:00Z"),
      fetchFn: (start, end, signal) => new Promise((resolve) => {
        lateCalls += 1;
        if (lateCalls === 1) {
          releaseLate = () => resolve({ ok: true, body: m.pickEnergyWindow(readFix(root, "ok-last-month")) });
          signal.addEventListener("abort", () => {});
          return;
        }
        resolve({ ok: true, body: m.pickEnergyWindow(readFix(root, "ok-zero")) });
      }),
      onCard: (c) => lateCards.push(c),
    });
    const lateStart = late.start();
    await late.select("yesterday");
    releaseLate();
    await lateStart;
    ok(lateCards[lateCards.length - 1].value === "0.0 kWh", "a late success does not replace the newer result");
    const p = ctrl.start();
    await Promise.resolve();
    want(calls.length, 1, "mount requests last month");
    want(calls[0][0] + ".." + calls[0][1], "2026-10-01..2026-10-31", "October while today is 15 Nov");
    await ctrl.select("lastMonth");
    want(calls.length, 1, "same range in flight is a no-op");
    ctrl.stop();
    await p;
    const overlapCalls = [];
    const overlapCards = [];
    let releaseOverlap = null;
    const overlap = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-02T15:00:00Z"),
      fetchFn: (start, end, signal) => new Promise((resolve, reject) => {
        overlapCalls.push([start, end]);
        signal.addEventListener("abort", () => reject(abortError()));
        releaseOverlap = resolve;
      }),
      onCard: (c) => overlapCards.push(c),
    });
    const overlapFlight = overlap.select("yesterday");
    await Promise.resolve();
    want(overlapCalls.length, 1, "Yesterday on 2 Dec requests one day");
    want(overlapCalls[0][0] + ".." + overlapCalls[0][1], "2026-12-01..2026-12-01", "2 Dec shared range");
    await overlap.select("monthSoFar");
    want(overlapCalls.length, 1, "same dates, different preset, no second request");
    const pressed = overlapCards[overlapCards.length - 1].presets.filter((b) => b.pressed).map((b) => b.id);
    want(pressed.join(","), "monthSoFar", "pressed moves to This month so far");
    releaseOverlap({ ok: false, code: 500, error: "energy window unavailable (HTTP 500)" });
    await overlapFlight;
    const weekCalls = [];
    const weekCards = [];
    let releaseWeek = null;
    const week = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-08T15:00:00Z"),
      fetchFn: (start, end, signal) => new Promise((resolve, reject) => {
        weekCalls.push([start, end]);
        signal.addEventListener("abort", () => reject(abortError()));
        releaseWeek = resolve;
      }),
      onCard: (c) => weekCards.push(c),
    });
    const weekFlight = week.select("last7");
    await Promise.resolve();
    await week.select("monthSoFar");
    want(weekCalls.length, 1, "8 Dec: Last 7 days and This month so far share one request");
    const weekPressed = weekCards[weekCards.length - 1].presets.filter((b) => b.pressed).map((b) => b.id);
    want(weekPressed.join(","), "monthSoFar", "pressed moves to This month so far on 8 Dec");
    releaseWeek({ ok: false, code: 500, error: "energy window unavailable (HTTP 500)" });
    await weekFlight;
    const againCards = [];
    const againCalls = [];
    const again = m.createEnergyWindowController({
      nowFn: () => now,
      fetchFn: async (start, end) => { againCalls.push([start, end]); return { ok: false, code: 500, error: "energy window unavailable (HTTP 500)" }; },
      onCard: (c) => againCards.push(c),
    });
    await again.start();
    now = Date.parse("2026-12-02T12:00:00Z");
    await again.again();
    want(againCalls[1][0] + ".." + againCalls[1][1], "2026-11-01..2026-11-30", "check again re-resolves the preset");
    const dropCards = [];
    let stepN = 0;
    const drop = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-06T12:00:00Z"),
      fetchFn: async () => {
        stepN += 1;
        if (stepN === 1) return { ok: true, body: m.pickEnergyWindow(readFix(root, "ok-last-month")) };
        return { ok: false, code: 0, error: m.E_UNREACH };
      },
      onCard: (c) => dropCards.push(c),
    });
    await drop.start();
    ok(dropCards.some((c) => c.value === "175.0 kWh"), "number shown first");
    await drop.again();
    const last = dropCards[dropCards.length - 1];
    ok(last.stateKey === "error" && !visible(last).includes("175.0"), "a failure drops the old number");
    let kept = m.stepEnergyWindow(m.createEnergyWindowState(), { type: "loading", presets: m.presets("2026-12-06"), today: "2026-12-06", selected: "lastMonth", start: "2026-11-01", end: "2026-11-30" });
    kept = m.stepEnergyWindow(kept, { type: "result", input: { ok: true, body: m.pickEnergyWindow(readFix(root, "ok-last-month")) }, start: "2026-11-01", end: "2026-11-30" });
    kept = m.stepEnergyWindow(kept, { type: "result", input: { ok: false, code: 0, error: m.E_UNREACH }, start: "2026-11-01", end: "2026-11-30" });
    const keptCard = m.buildEnergyWindowCard(kept);
    ok(keptCard.stateKey === "error" && !visible(keptCard).includes("175.0"), "an error step drops the number that was showing");
    const timeoutCards = [];
    const timeoutCtrl = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-06T12:00:00Z"),
      fetchFn: async () => { const e = new Error("t"); e.name = "TimeoutError"; throw e; },
      onCard: (c) => timeoutCards.push(c),
    });
    await timeoutCtrl.start();
    ok(visible(timeoutCards[timeoutCards.length - 1]).includes("energy window timeout"), "a live timeout is still a timeout");
    let aborted = 0;
    const mount = m.createEnergyWindowController({
      nowFn: () => Date.parse("2026-12-06T12:00:00Z"),
      fetchFn: (s, e, signal) => new Promise((resolve, reject) => { signal.addEventListener("abort", () => { aborted += 1; reject(abortError()); }); }),
      onCard: () => {},
    });
    const pending = mount.start();
    mount.stop();
    await pending;
    want(aborted, 1, "unmount aborts");
    const rawLib = readText(root, "lib/energy-window.mjs");
    const seqLine = rawLib.split("\n").findIndex((l) => l.includes("if (id !== seq || stopped) return;")) + 1;
    ok(rawLib.includes("lib/energy-window.mjs:" + seqLine), "seq check cite is lib/energy-window.mjs:" + seqLine);
    want(timers, 0, "zero setTimeout/setInterval calls");
  } finally {
    globalThis.setTimeout = origTimeout;
    globalThis.setInterval = origInterval;
  }
}

async function rowEW14(root) {
  const page = readText(root, "app/page.tsx");
  const mag = readText(root, "lib/magneto.ts");
  ok(page.includes('import EnergyWindowCard from "./energy-window-card"'), "import");
  want(page.split("<EnergyWindowCard />").length - 1, 1, "one mount");
  want(page.split("EnergyWindowCard").length - 1, 2, "import and mount only");
  const iN = page.indexOf("<MidnightsCard />");
  const iE = page.indexOf("<EnergyWindowCard />");
  const iS = page.indexOf('<MgGroup label="Sabretooth"');
  const iM = page.indexOf("<MystiqueEnergyMonthsCard />");
  ok(iM >= 0 && iN > iM && iE > iN && iS > iE, "after midnights, before Sabretooth, inside Mystique");
  ok(!page.includes("fetchEnergyWindow"), "page does not call the fetcher");
  ok(!/mystiqueSum|mystiqueClear/.test(page.slice(page.indexOf("function "), 0) || ""), "not used before the return");
  want(page.split('title: "Magneto \u2014 v0.23.0"').length - 1, 1, "title");
  ok(page.includes("Magneto \u2014 v0.23.0") && page.includes("web v0.23.0)"), "h1 and subtitle");
  ok(mag.includes('"/telemetry/mystique/energy/window?start=" + v.start + "&end=" + v.end'), "upstream rebuilt from the two strings");
  ok(mag.includes("bearerFetch(path)") && mag.includes("mapEnergyWindowHttp(503, detail.detail)"), "fetcher shape");
}

async function rowEW15(root) {
  const ci = readText(root, ".github/workflows/ci.yml");
  const lines = ci.split(/\r?\n/).map((l) => l.trim());
  const iPlain = lines.indexOf("- run: node scripts/check-energy-window.mjs");
  const iTz = lines.indexOf("- run: TZ=America/Los_Angeles node scripts/check-energy-window.mjs");
  const iBuild = lines.indexOf("- run: npm run build");
  const iPost = lines.indexOf("- run: node scripts/check-energy-window.mjs --post-build");
  ok(iPlain >= 0 && iTz > iPlain && iTz < iBuild, "plain and Los Angeles before the build");
  ok(iPost > iBuild, "--post-build after the build");
  ok(lines.slice(iPost + 1, iPost + 4).some((l) => /^MAGNETO_API_TOKEN: dummy-[a-z0-9-]+$/.test(l)), "post-build dummy token");
  ok(lines.slice(iPost + 1, iPost + 4).some((l) => l === "MAGNETO_API_BASE_URL: http://127.0.0.1:8765"), "post-build loopback");
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.23.0", "package.json");
  want(lock.version + "|" + lock.packages[""].version, "0.23.0|0.23.0", "lock");
  ok(fs.existsSync(path.join(root, "scripts/fake-magneto-api-v190.mjs")), "fake present");
  const title = spawnSync(process.execPath, [path.join(root, "scripts/check-title-version.mjs"), "--root=" + root], { encoding: "utf8" });
  ok(title.status === 0 && title.stdout.includes("check-title-version: 10/10 PASS"), "check-title-version 10/10");
}

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const st = [dir];
  while (st.length) {
    const c = st.pop();
    for (const e of fs.readdirSync(c, { withFileTypes: true })) {
      const p = path.join(c, e.name);
      if (e.isDirectory()) st.push(p);
      else if (e.isFile()) out.push(p);
    }
  }
  return out;
}
function scan(dir, fields) {
  const r = { files: 0 };
  for (const k of Object.keys(fields)) r[k] = 0;
  for (const f of walk(dir)) {
    const s = fs.readFileSync(f).toString("utf8");
    r.files += 1;
    for (const [k, pred] of Object.entries(fields)) if (pred(s)) r[k] += 1;
  }
  return r;
}

async function rowEW16(root) {
  if (!POST_BUILD) return "skip";
  const st = path.join(root, ".next", "static");
  ok(fs.existsSync(st) && fs.existsSync(path.join(root, ".next", "server")), "--post-build needs .next (run npm run build first)");
  const a = scan(st, {
    withToken: (s) => LEAK_TOKENS.some((t) => s.includes(t)),
    withLanIp: (s) => s.includes(LAN_NEEDLE),
    withUpstreamPath: (s) => s.includes(UPSTREAM),
  });
  console.log("  EW16 leak-scan RAN static: files=" + a.files + " withToken=" + a.withToken + " withLanIp=" + a.withLanIp + " withUpstreamPath=" + a.withUpstreamPath);
  ok(a.files > 0 && a.withToken === 0 && a.withLanIp === 0 && a.withUpstreamPath === 0, "static leak");
  const b = scan(path.join(root, ".next", "server"), { withToken: (s) => LEAK_TOKENS.some((t) => s.includes(t)) });
  console.log("  EW16 leak-scan RAN server: files=" + b.files + " withToken=" + b.withToken);
  ok(b.withToken === 0, "server bundle has a dummy token");
  ok(fs.existsSync(path.join(root, ".next", "server", "app", "api", "energy-window", "route.js")), "the build holds /api/energy-window");
}

const E_CLOCK = "energy window: Lisbon calendar unavailable";
const SANE_MS = Date.parse("2026-12-07T12:00:00Z");
const R500 = { ok: false, code: 500, error: "energy window unavailable (HTTP 500)" };
const R503 = { ok: false, code: 503, error: "energy window unavailable (HTTP 503)" };
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
const terminal = (c) => c.stateKey !== "idle" && c.stateKey !== "loading";
const labelOnly = (c) => c.presets.length === 4 && c.presets.every((b) => b.disabled && !b.pressed && !/\u2013/.test(b.text));
const visLast = (m, cards) => cards.length ? cards[cards.length - 1] : m.buildEnergyWindowCard(m.createEnergyWindowState());
function stubIntl(kind) {
  if (!kind) return () => {};
  const RealDTF = Intl.DateTimeFormat;
  const F = function (loc, opts) {
    if (kind === "ctor" && opts && opts.timeZone === "Europe/Lisbon") return new RealDTF(loc, { ...opts, timeZone: "Nowhere/Bogus" });
    const real = new RealDTF(loc, opts);
    if (opts && opts.timeZone === "Europe/Lisbon") {
      const f = {
        ftpThrows: () => { throw new TypeError("formatToParts unavailable"); },
        ftpRange: () => { throw new RangeError("Invalid time value"); },
        ftpNull: () => null,
        ftpUndef: () => undefined,
        ftpEmpty: () => [],
        ftpLen3: () => ({ length: 3 }),
        ftpNullEl: () => [null, null, null],
      }[kind];
      if (f) real.formatToParts = f;
    }
    return real;
  };
  F.prototype = RealDTF.prototype;
  F.supportedLocalesOf = RealDTF.supportedLocalesOf;
  Intl.DateTimeFormat = F;
  return () => { Intl.DateTimeFormat = RealDTF; };
}
const CLOCK_BROKEN = [
  ["c", () => SANE_MS, "ctor"],
  ["d", () => SANE_MS, "ftpThrows"],
  ["d2", () => SANE_MS, "ftpRange"],
  ["e1", () => SANE_MS, "ftpNull"],
  ["e2", () => SANE_MS, "ftpUndef"],
  ["e3", () => SANE_MS, "ftpEmpty"],
  ["e8", () => SANE_MS, "ftpLen3"],
  ["e9", () => SANE_MS, "ftpNullEl"],
  ["f1", () => NaN, null],
  ["f2", () => { throw new Error("clock gone"); }, null],
  ["f3", () => "1796", null],
  ["f4", () => 9e15, null],
  ["f5", () => Infinity, null],
];
async function resolves(fn) {
  try { const r = fn(); if (r && r.then) await r; return true; } catch { return false; }
}
function syncSafe(fn) {
  try { const r = fn(); if (r && r.catch) r.catch(() => {}); return true; } catch { return false; }
}
function heldCtrl(m, nowFn) {
  const st = { calls: [], cards: [], held: [], aborted: 0 };
  st.ctrl = m.createEnergyWindowController({
    nowFn,
    onCard: (c) => st.cards.push(c),
    fetchFn: (s, e, signal) => new Promise((res, rej) => {
      let done = false;
      st.calls.push(s + ".." + e);
      st.held.push((v) => { if (!done) { done = true; res(v); } });
      signal.addEventListener("abort", () => {
        if (done) return;
        done = true;
        st.aborted += 1;
        const x = new Error("aborted");
        x.name = "AbortError";
        rej(x);
      });
    }),
  });
  return st;
}
async function midFlight(m, mode) {
  let alive = true;
  const st = heldCtrl(m, () => { if (!alive) throw new Error("clock gone"); return SANE_MS; });
  const p0 = st.ctrl.start();
  st.held[0](R500);
  await p0;
  await settle();
  st.ctrl.setCustom("2026-11-01", "2026-11-30");
  const p1 = st.ctrl.apply();
  await settle();
  alive = false;
  let ok2 = true;
  let p2;
  try {
    if (mode === "A") { st.ctrl.setCustom("2026-10-01", "2026-10-31"); p2 = st.ctrl.apply(); }
    else if (mode === "B") p2 = st.ctrl.select("yesterday");
    else p2 = st.ctrl.again();
  } catch { ok2 = false; }
  if (p2 && p2.catch) p2.catch(() => { ok2 = false; });
  await settle();
  for (const h of st.held) h(R503);
  await Promise.allSettled([p0, p1, p2]);
  await settle();
  return { ...st, ok2, v: visLast(m, st.cards) };
}
function countOf(hay, needle) { return hay.split(needle).length - 1; }
function visibleText(html) { return html.replace(/<[^>]*>/g, "\n"); }

async function rowEW17(root) {
  const m = await loadMod(root);
  const bad = [];
  for (const [name, nowFn, intl] of [["sane", () => SANE_MS, null], ...CLOCK_BROKEN]) {
    const restore = stubIntl(intl);
    try {
      const calls = [];
      const cards = [];
      const ctrl = m.createEnergyWindowController({
        nowFn,
        onCard: (c) => cards.push(c),
        fetchFn: async (s, e) => { calls.push(s + ".." + e); return R500; },
      });
      const r1 = await resolves(() => ctrl.start());
      await settle();
      const v1 = visLast(m, cards);
      const pc = calls.length;
      const r2 = await resolves(() => ctrl.again());
      await settle();
      const v2 = visLast(m, cards);
      const r3 = await resolves(() => ctrl.select("yesterday"));
      await settle();
      const v3 = visLast(m, cards);
      const pc2 = calls.length;
      ctrl.setCustom("2026-11-01", "2026-11-30");
      const before = calls.length;
      const r4 = await resolves(() => ctrl.apply());
      await settle();
      const v4 = visLast(m, cards);
      const ac = calls.length - before;
      let okCase;
      if (name === "sane") okCase = r1 && pc === 1 && terminal(v1) && r4 && ac === 1 && terminal(v4) && v4.clockNote == null;
      else okCase = r1 && r2 && r3 && r4 && terminal(v1) && terminal(v2) && terminal(v3) && terminal(v4) && v1.stateKey === "error" && v1.message === E_CLOCK && v2.message === E_CLOCK && v3.message === E_CLOCK && labelOnly(v1) && pc === 0 && pc2 === 0 && ac === 1 && v4.clockNote === E_CLOCK;
      if (!okCase) bad.push(name);
    } finally { restore(); }
  }
  for (const [name, nowFn, intl] of CLOCK_BROKEN) {
    const restore = stubIntl(intl);
    try {
      const ctrl = m.createEnergyWindowController({ nowFn, onCard: () => {}, fetchFn: async () => R500 });
      const startOk = (() => {
        try {
          const r = ctrl.start();
          if (r && r.catch) r.catch(() => {});
          return !!(r && typeof r.then === "function");
        } catch { return false; }
      })();
      ctrl.setCustom("2026-11-01", "2026-11-30");
      if (!startOk || !syncSafe(() => ctrl.select("last7")) || !syncSafe(() => ctrl.again()) || !syncSafe(() => ctrl.apply())) bad.push("sync " + name);
      await settle();
    } finally { restore(); }
  }
  ok(bad.length === 0, "EW17 " + bad.join(", "));
}

async function rowEW18(root) {
  const m = await loadMod(root);
  const bad = [];
  for (const [name, nowFn, intl] of CLOCK_BROKEN) {
    const restore = stubIntl(intl);
    try {
      let v;
      try { v = m.lisbonToday(intl ? SANE_MS : (() => { try { return nowFn(); } catch { return NaN; } })()); }
      catch { v = "THREW"; }
      if (v !== null) bad.push(name + "=" + v);
      if (name === "f2") {
        let w;
        try { w = m.lisbonToday(nowFn); } catch { w = "THREW"; }
        if (w !== null) bad.push("f2(fn)=" + w);
      }
    } finally { restore(); }
  }
  const anchors = [["2026-12-06T23:59:59Z", "2026-12-06"], ["2026-07-01T23:30:00Z", "2026-07-02"], ["2026-03-29T00:30:00Z", "2026-03-29"], ["2026-10-25T00:30:00Z", "2026-10-25"]];
  for (const [iso, wantDay] of anchors) {
    const ms = Date.parse(iso);
    let a;
    let b;
    try { a = m.lisbonToday(ms); b = m.lisbonToday(() => ms); } catch { a = "THREW"; }
    if (a !== wantDay || b !== wantDay) bad.push(iso + "->" + a + "/" + b);
  }
  ok(bad.length === 0, "EW18 " + bad.join(", "));
}

async function rowEW19(root) {
  const m = await loadMod(root);
  const bad = [];
  const a = await midFlight(m, "A");
  if (!(a.ok2 && terminal(a.v) && a.calls.length === 3)) bad.push("MID-A calls=" + a.calls.length + " state=" + a.v.stateKey);
  const b = await midFlight(m, "B");
  if (!(b.ok2 && terminal(b.v) && b.calls.length === 2 && b.aborted === 1 && b.v.message === E_CLOCK && labelOnly(b.v))) bad.push("MID-B aborted=" + b.aborted + " msg=" + b.v.message + " state=" + b.v.stateKey);
  let alive = true;
  const midC = heldCtrl(m, () => { if (!alive) throw new Error("clock gone"); return SANE_MS; });
  const p0 = midC.ctrl.start();
  await settle();
  alive = false;
  let cOk = true;
  let pC;
  try { pC = midC.ctrl.again(); } catch { cOk = false; }
  if (pC && pC.catch) pC.catch(() => { cOk = false; });
  await settle();
  for (const h of midC.held) h(R503);
  await Promise.allSettled([p0, pC]);
  await settle();
  const vC = visLast(m, midC.cards);
  if (!(cOk && terminal(vC) && vC.message === E_CLOCK && midC.aborted === 1 && labelOnly(vC))) bad.push("MID-C msg=" + vC.message + " aborted=" + midC.aborted + " state=" + vC.stateKey);
  const before = b.calls.length;
  b.ctrl.setCustom("2026-11-01", "2026-11-30");
  const pApply = b.ctrl.apply();
  if (pApply && pApply.catch) pApply.catch(() => {});
  await settle();
  for (const h of b.held) h(R500);
  await Promise.allSettled([pApply]);
  await settle();
  const vApply = visLast(m, b.cards);
  if (!(b.calls.length - before === 1 && terminal(vApply) && vApply.clockNote === E_CLOCK)) bad.push("re-apply requests=" + (b.calls.length - before) + " state=" + vApply.stateKey + " clockNote=" + vApply.clockNote);
  ok(bad.length === 0, "EW19 " + bad.join(", "));
}

async function rowEW20(root) {
  const m = await loadMod(root);
  const bad = [];
  const restore = stubIntl("ctor");
  let card = null;
  try {
    const cards = [];
    const ctrl = m.createEnergyWindowController({ nowFn: () => SANE_MS, onCard: (x) => cards.push(x), fetchFn: async () => R500 });
    try { await ctrl.start(); } catch { /* base throws synchronously; the row fails below */ }
    await settle();
    card = cards.length ? cards[cards.length - 1] : null;
  } finally { restore(); }
  let rendered;
  try { rendered = await renderView(root, card || m.buildEnergyWindowCard(m.createEnergyWindowState())); }
  catch (e) { throw new Error("EW20 render threw " + e.message); }
  const aria = "Energy in a date range \u00b7 read-only \u00b7 " + E_CLOCK;
  if (!card) bad.push("no clock-down card");
  else {
    const text = visibleText(rendered.html);
    if (!rendered.html.includes('data-state="error"')) bad.push("data-state");
    if (countOf(text, E_CLOCK) !== 1) bad.push("visible clock text x" + countOf(text, E_CLOCK));
    if (countOf(rendered.html, 'aria-label="' + aria + '"') !== 1) bad.push("aria-label");
    const btns = rendered.html.match(/<button[^>]*data-preset="[^"]+"[^>]*>/g) || [];
    if (btns.length !== 4 || !btns.every((b) => / disabled=""/.test(b))) bad.push("buttons " + btns.length);
    if (!rendered.html.includes('aria-busy="false"')) bad.push("aria-busy");
  }
  if (countOf(rendered.idle, "data-preset=") !== 0 || !rendered.idle.includes("loading")) bad.push("idle changed");
  const restoreApply = stubIntl("ctor");
  let applied = null;
  try {
    const cards = [];
    const ctrl = m.createEnergyWindowController({ nowFn: () => SANE_MS, onCard: (x) => cards.push(x), fetchFn: async () => R500 });
    await ctrl.start();
    await settle();
    ctrl.setCustom("2026-11-01", "2026-11-30");
    await ctrl.apply();
    await settle();
    applied = visLast(m, cards);
  } catch (e) { bad.push("apply threw " + e.message); }
  finally { restoreApply(); }
  if (applied) {
    let post;
    try { post = await renderView(root, applied); }
    catch (e) { bad.push("apply render threw " + e.message); }
    if (post) {
      const text = visibleText(post.html);
      const n = countOf(text, E_CLOCK);
      if (n !== 1 || !/<p data-clock="1"[^>]*>energy window: Lisbon calendar unavailable<\/p>/.test(post.html) || !text.includes("HTTP 500")) bad.push("post-apply clock text x" + n + " dataClock=" + post.html.includes('data-clock="1"'));
    }
  }
  ok(bad.length === 0, "EW20 " + bad.join(", "));
}

const ROWS = { EW1: rowEW1, EW2: rowEW2, EW3: rowEW3, EW4: rowEW4, EW5: rowEW5, EW6: rowEW6, EW7: rowEW7, EW8: rowEW8, EW9: rowEW9, EW10: rowEW10, EW11: rowEW11, EW12: rowEW12, EW13: rowEW13, EW14: rowEW14, EW15: rowEW15, EW16: rowEW16, EW17: rowEW17, EW18: rowEW18, EW19: rowEW19, EW20: rowEW20 };
async function runRows(root, ids) {
  const failed = [], passed = [], skipped = [];
  for (const id of ids) {
    try {
      const mark = await ROWS[id](root);
      if (mark === "skip") { console.log(id + " SKIP"); skipped.push(id); }
      else { console.log(id + " PASS"); passed.push(id); }
    } catch (e) { console.log(id + " FAIL " + ((e && e.message) ? e.message.split("\n")[0] : String(e)).split(DUMMY).join("[dummy]")); failed.push(id); }
  }
  return { failed, passed, skipped };
}
function tally(passed, failed, skipped) {
  const ran = passed.length + failed.length;
  return passed.length + "/" + ran + " PASS" + (skipped.length ? ", " + skipped.join(" ") + " SKIP" : "");
}
const only = process.argv.find((a) => a.startsWith("--only="));
const rootArg = process.argv.find((a) => a.startsWith("--root="));
const failOnMain = process.argv.includes("--fail-on-main");
if (failOnMain && !rootArg) { console.log("FAIL-ON-MAIN STOP --fail-on-main requires --root=<absolute pre-slice tree>"); process.exit(1); }
if (rootArg) {
  const dir = rootArg.slice("--root=".length);
  if (!path.isAbsolute(dir) || !fs.existsSync(path.join(dir, "package.json"))) { console.log("ROOT-LOAD STOP --root must be an absolute tree with package.json"); process.exit(1); }
  const ids = only ? [only.slice("--only=".length)] : (failOnMain ? FAIL_ON_MAIN_ROWS : BASE_ROWS);
  console.log("check-energy-window node " + process.version + " tz " + (process.env.TZ || "(unset)"));
  const { failed, passed, skipped } = await runRows(dir, ids);
  console.log("check-energy-window " + (failOnMain ? "--fail-on-main" : "--root") + ": " + tally(passed, failed, skipped));
  process.exit(failed.length === 0 ? 0 : 1);
}
const ids = only ? [only.slice("--only=".length)] : HEAD_ROWS;
console.log("check-energy-window node " + process.version + " tz " + (process.env.TZ || "(unset)"));
const { failed, passed, skipped } = await runRows(rootHere, ids);
console.log("check-energy-window: " + tally(passed, failed, skipped));
process.exit(failed.length === 0 ? 0 : 1);
