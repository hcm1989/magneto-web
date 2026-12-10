#!/usr/bin/env node
/**
 * CI (v1.84, v1.84.1): midnight-readings card. Rows MD1-MD15.
 * Three CI runs: plain (before the build), under TZ=America/Los_Angeles (kills a local-getDay weekday mutant), and --post-build (after
 * npm run build: the leak scan of .next MUST run, it fails instead of skipping when .next/static is absent).
 * v1.84.1: only --post-build scans .next. A plain run never scans a .next it finds (its build is of unknown provenance, M-3).
 * Text is split on CRLF or LF, so a Windows core.autocrlf=true checkout gives the same rows as Linux CI (M-4).
 * MD15 re-runs MD12 and MD14 on a CRLF twin of the files they read, with a planted foreign .next (Linux CI never sees CRLF).
 * --base is fail-on-main against MIDNIGHTS_BASE (the pre-slice main). It expects MD1-MD13 FAIL, then prints BASE-FAIL OK.
 * A load problem prints BASE-LOAD STOP and exits 1. It never prints BASE-FAIL OK on a load problem.
 * --root=<absolute dir> runs the rows against another tree (no git): used to show the rows fail on a main tree.
 * Built-ins only at the import level. No live host. No token is sent anywhere.
 * Git is spawned with an argument array and shell: false.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootHere = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE_SHA = "d7161d9320f8cd946e011d21e35061a39a542e44";
const NAME = "MAGNETO_API_TOKEN";
const EM = "\u2014";
const DOT = " \u00b7 ";
const DUMMY = "dummy-v184-not-a-token";
const POST_BUILD = process.argv.includes("--post-build");
// Needles for the build-output scan: this slice's dummy token plus, when the environment carries one, that dummy token (the CI build step sets
// its own dummy). A value that does not start with "dummy-" is never used as a needle.
const ENV_TOKEN = /^dummy-[a-z0-9-]{3,60}$/.test(process.env.MAGNETO_API_TOKEN ?? "") ? process.env.MAGNETO_API_TOKEN : "";
const LEAK_TOKENS = ENV_TOKEN && ENV_TOKEN !== DUMMY ? [DUMMY, ENV_TOKEN] : [DUMMY];
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/midnights";
const LOAD_RAW = "unavailable (unauthorized " + EM + " check " + NAME + ")";
const LOAD_U = "unavailable (unauthorized \\u2014 check " + NAME + ")";
const LOAD_BRACE = "unavailable (unauthorized \\u{2014} check " + NAME + ")";
const ALLOW = ["unauthorized (check " + NAME + ")", NAME + " is not set", LOAD_RAW, LOAD_U, LOAD_BRACE];
const CLIENT_LIBS = [
  "lib/errtext.mjs", "lib/link-health.mjs", "lib/loadshed.mjs", "lib/loadshed-summary.mjs", "lib/energy-snapshot.mjs",
  "lib/mystique-snapshot.mjs", "lib/relays.mjs", "lib/snapshot.mjs", "lib/midnights.mjs",
];
const FIXTURES = ["ok", "fresh", "empty-window"];
const BASE_ROWS = ["MD1", "MD2", "MD3", "MD4", "MD5", "MD6", "MD7", "MD8", "MD9", "MD10", "MD11", "MD12", "MD13"];
const HEAD_ROWS = BASE_ROWS.concat(["MD14", "MD15"]);
const lines = (text) => text.split(/\r?\n/);
const BODY_KEYS = ["schema_version", "as_of", "today", "days_requested", "stored", "days", "totals"];
const ROW_KEYS = ["date", "wh", "kwh", "t", "late"];

class LoadStop extends Error {}
const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };

function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
function readFix(root, name) { return JSON.parse(readText(root, "scripts/fixtures/midnights-bodies/" + name + ".json")); }
function clone(v) { return JSON.parse(JSON.stringify(v)); }
async function loadMod(root) {
  const p = path.join(root, "lib/midnights.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/midnights.mjs missing");
  return import(pathToFileURL(p).href);
}
function visible(card) {
  const bits = [card.title, card.pill, card.message, card.footer, card.stored, card.kept, card.lastGood, card.aria, card.tooltip, card.caption, card.olderLabel];
  for (const r of (card.recent || []).concat(card.older || [])) bits.push(r.label, r.value, r.note, r.title, r.aria);
  return bits.filter((x) => typeof x === "string").join("\n");
}
const CLOCK = { mono: 1000, wall: Date.UTC(2026, 11, 1, 12, 0, 0) };
function show(mod, body, now) {
  const clock = now || CLOCK;
  const picked = mod.pickMidnights(body);
  const state = mod.stepMidnights(null, { ok: true, body: picked }, clock);
  return { picked, state, card: mod.buildMidnightsCard(state, clock.mono) };
}
function nameScan(text, allow) {
  const list = allow || ALLOW;
  let count = 0, stray = 0, i = 0;
  while (i < text.length) {
    const at = text.indexOf(NAME, i);
    if (at < 0) break;
    count += 1;
    let hit = false;
    for (const lit of list) {
      const rel = lit.indexOf(NAME);
      const start = at - rel;
      if (rel >= 0 && start >= 0 && text.slice(start, start + lit.length) === lit) { hit = true; break; }
    }
    if (!hit) stray += 1;
    i = at + NAME.length;
  }
  return { count, stray };
}
function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(p);
      else if (ent.isFile()) out.push(p);
    }
  }
  return out;
}
function scanTree(dir, tokens) {
  const r = { files: 0, withToken: 0, withStrayName: 0, withLanIp: 0, withUpstreamPath: 0 };
  for (const file of walkFiles(dir)) {
    let s = "";
    try { s = fs.readFileSync(file).toString("utf8"); } catch { continue; }
    r.files += 1;
    if (tokens.some((tk) => tk && s.includes(tk))) r.withToken += 1;
    if (s.includes(LAN_NEEDLE)) r.withLanIp += 1;
    if (s.includes(UPSTREAM)) r.withUpstreamPath += 1;
    if (nameScan(s).stray > 0) r.withStrayName += 1;
  }
  return r;
}

async function rowMD1(root) {
  const mod = await loadMod(root);
  ok(typeof mod.normalizeMidnights === "function", "normalizeMidnights missing");
  ok(mod.MIDNIGHTS_POLL_MS === 300000 && mod.KEEP_FAILS === 3 && mod.DAYS === 31 && mod.RECENT_N === 7, "constants");
  ok(mod.TITLE === "Midnight meter readings \u00b7 read-only", "title");
  for (const name of FIXTURES) {
    const body = readFix(root, name);
    ok(BODY_KEYS.every((k) => k in body), name + " has the consumed keys");
    want(body.days.length, 31, name + " 31 rows");
    ok(body.days.every((r) => ROW_KEYS.every((k) => k in r)), name + " row keys");
    const n = mod.normalizeMidnights(body);
    ok(n && n.ok === true && n.view.rows.length === 31, name + " accepted");
  }
}

async function rowMD2(root) {
  const mod = await loadMod(root);
  const base = readFix(root, "ok");
  const isBad = (n) => n && n.ok === false && n.error === mod.E_BAD && n.code === 200;
  const bad = (edit, what) => { const b = clone(base); edit(b); ok(isBad(mod.normalizeMidnights(b)), what); };
  for (const k of BODY_KEYS) { const b = clone(base); delete b[k]; ok(k === "schema_version" ? mod.normalizeMidnights(b).ok === false : isBad(mod.normalizeMidnights(b)), "missing " + k); }
  for (const k of ROW_KEYS) bad((b) => { delete b.days[5][k]; }, "row key " + k);
  for (const k of ["count", "first_day", "last_day"]) bad((b) => { delete b.stored[k]; }, "stored " + k);
  for (const k of ["present", "missing", "late"]) bad((b) => { delete b.totals[k]; }, "totals " + k);
  bad((b) => { b.days = b.days.slice(1); }, "30 rows");
  bad((b) => { b.days.push(clone(b.days[30])); }, "32 rows");
  bad((b) => { b.days_requested = 30; }, "days_requested 30");
  bad((b) => { b.days_requested = "31"; }, "days_requested kind");
  bad((b) => { b.days[3].date = b.days[2].date; }, "duplicate date");
  bad((b) => { const t = b.days[3]; b.days[3] = b.days[4]; b.days[4] = t; }, "unordered");
  bad((b) => { b.days[30].date = "2026-12-02"; }, "ends after today");
  bad((b) => { b.today = "2026-02-30"; }, "impossible today");
  bad((b) => { b.today = "2026-12-1"; }, "today shape");
  bad((b) => { b.as_of = "yesterday"; }, "as_of shape");
  bad((b) => { b.as_of = null; }, "as_of null");
  bad((b) => { b.days[0].wh = -1; b.days[0].kwh = -0.001; }, "wh negative");
  bad((b) => { b.days[0].wh = 1.5; }, "wh float");
  bad((b) => { b.days[0].wh = "5011237"; }, "wh string");
  bad((b) => { b.days[0].kwh = 5011.3; }, "kwh mismatch");
  bad((b) => { b.days[0].kwh = null; }, "kwh null with wh");
  bad((b) => { b.days[9].kwh = 1.0; }, "kwh with null wh");
  bad((b) => { b.days[9].t = "2026-11-10T00:00:04+00:00"; }, "t with null wh");
  bad((b) => { b.days[9].late = false; }, "late with null wh");
  bad((b) => { b.days[0].t = "Mon 1 Nov"; }, "t shape");
  bad((b) => { b.days[0].t = null; }, "t null with wh");
  bad((b) => { b.days[0].late = "no"; }, "late kind");
  bad((b) => { b.days[0].late = null; }, "late null with wh");
  bad((b) => { b.totals.present = 30; }, "present count");
  bad((b) => { b.totals.missing = 1; }, "missing count");
  bad((b) => { b.totals.late = 0; }, "late count");
  bad((b) => { b.stored.count = 28; }, "stored.count below present");
  bad((b) => { b.stored.count = 1.5; }, "stored.count kind");
  bad((b) => { b.stored.first_day = "2026-12-02"; }, "first after last");
  bad((b) => { b.stored.last_day = "2026-12-02"; }, "last after today");
  bad((b) => { b.stored = null; }, "stored null");
  bad((b) => { b.days[2] = null; }, "row null");
  ok(mod.normalizeMidnights(null).ok === false && mod.normalizeMidnights([]).ok === false && mod.normalizeMidnights("x").ok === false, "non-object body");
  const v2 = clone(base); v2.schema_version = 2;
  const n2 = mod.normalizeMidnights(v2);
  ok(n2.ok === false && n2.error === mod.E_SCHEMA, "schema 2");
  const extra = clone(base); extra.path = "/tmp/x"; extra.days[0].extra = 1; extra.stored.more = 2;
  ok(mod.normalizeMidnights(extra).ok === true, "extra keys ignored");
  const zero = clone(base); zero.days[0].wh = 0; zero.days[0].kwh = 0;
  ok(mod.normalizeMidnights(zero).ok === true, "wh 0 is a reading");
}

async function rowMD3(root) {
  const mod = await loadMod(root);
  const body = readFix(root, "ok");
  const hostile = clone(body);
  hostile.source = "<img src=x onerror=alert(1)>"; hostile.tz = "/var/lib/x"; hostile.as_of_t = 1; hostile.path = "/var/lib/midnights.db";
  hostile.stored.retention_days = "<script>"; hostile.days[0].extra = "/var/x";
  const picked = mod.pickMidnights(hostile);
  want(Object.keys(picked).sort().join(","), BODY_KEYS.slice().sort().join(","), "pick top keys");
  want(Object.keys(picked.stored).sort().join(","), "count,first_day,last_day", "pick stored keys");
  want(Object.keys(picked.totals).sort().join(","), "late,missing,present", "pick totals keys");
  ok(picked.days.every((r) => Object.keys(r).sort().join(",") === "date,kwh,late,t,wh"), "pick row keys");
  const text = JSON.stringify(picked);
  ok(!/onerror|<img|<script|\/var\/|midnights\.db/.test(text), "pick has no planted text");
  ok(mod.normalizeMidnights(picked).ok === true, "picked body still normalizes");
  want(JSON.stringify(mod.pickMidnights(body)), JSON.stringify(mod.pickMidnights(JSON.parse(JSON.stringify(picked)))), "pick is idempotent");
}

async function rowMD4(root) {
  const mod = await loadMod(root);
  const s = show(mod, readFix(root, "ok"));
  const c = s.card;
  want(c.stateKey, "ok", "state"); want(c.tone, "green", "tone"); want(c.pill, "29 of 31 days", "pill");
  want(c.recent.length, 7, "recent rows"); want(c.older.length, 24, "older rows"); want(c.olderLabel, "Earlier 24 days", "older label");
  const r0 = c.recent[0];
  want(r0.label, "Tue 1 Dec" + DOT + "today", "today label");
  want(r0.value, "5354.4 kWh", "today value");
  want(r0.note, "read 23:59 on 30 Nov", "carried note");
  ok(r0.title.includes("5354.392 kWh") && r0.title.includes("5354392 Wh"), "title exact reading");
  ok(r0.aria.includes("1 Dec 2026") && r0.aria.includes("5354.392 kWh") && r0.aria.includes("read 23:59 on 30 Nov"), "aria exact reading");
  want(c.recent[1].label, "Mon 30 Nov", "newest first"); want(c.recent[1].note, null, "plain row no note");
  const all = c.recent.concat(c.older);
  want(all.length, 31, "31 rows"); want(all[30].label, "Sun 1 Nov", "oldest last");
  const gap = all.find((r) => r.key === "2026-11-10");
  want(gap.value, EM, "gap value"); want(gap.note, "no reading", "gap note"); ok(gap.muted === true, "gap muted");
  ok(!/kWh/.test(gap.value + gap.note), "gap shows no kWh");
  const late = all.find((r) => r.key === "2026-11-15");
  want(late.note, "late, read 00:11", "late note"); want(late.value, "5169.9 kWh", "late value");
  want(c.footer, "2 missing" + DOT + "2 late" + DOT + "as of 12:00", "footer");
  want(c.stored, "29 stored" + DOT + "1 Nov 2026 to 1 Dec 2026", "stored line");
  ok(/energy reading/.test(c.caption) && /not daily use/.test(c.caption), "caption says readings only");
  const text = visible(c);
  ok(!/\u20ac|EUR|kWh\/day|total|Total/.test(text.replace(c.caption, "")), "no euros, no day use, no totals text");
  const fresh = show(mod, readFix(root, "fresh")).card;
  want(fresh.stateKey, "ok", "fresh ok"); want(fresh.pill, "1 of 31 days", "fresh pill");
  want(fresh.recent[0].value, "5040.9 kWh", "fresh today");
  want(fresh.footer, "30 missing" + DOT + "as of 12:00", "fresh footer no late");
  const nulltoday = clone(readFix(root, "ok")); const t = nulltoday.days[30]; t.wh = null; t.kwh = null; t.t = null; t.late = null;
  nulltoday.totals.present = 28; nulltoday.totals.missing = 3; nulltoday.totals.late = 2;
  const nt = show(mod, nulltoday).card;
  want(nt.recent[0].note, "no reading yet", "today null note");
  const zero = clone(readFix(root, "ok")); zero.days[0].wh = 0; zero.days[0].kwh = 0;
  want(show(mod, zero).card.older[23].value, "0.0 kWh", "zero reading is a reading, not a gap");
}

async function rowMD5(root) {
  const mod = await loadMod(root);
  const table = [[0, "0.0"], [49, "0.0"], [50, "0.1"], [99, "0.1"], [100, "0.1"], [149, "0.1"], [150, "0.2"], [950, "1.0"], [5354392, "5354.4"],
    [5354350, "5354.4"], [5354349, "5354.3"], [5169920, "5169.9"], [99950, "100.0"], [9007199254740000, "9007199254740.0"]];
  for (const [wh, txt] of table) want(mod.fmtKwh1(wh), txt, "fmtKwh1(" + wh + ")");
  const t3 = [[0, "0.000"], [1, "0.001"], [10, "0.010"], [999, "0.999"], [1000, "1.000"], [5169920, "5169.920"], [5354392, "5354.392"]];
  for (const [wh, txt] of t3) want(mod.fmtKwh3(wh), txt, "fmtKwh3(" + wh + ")");
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed; };
  for (let i = 0; i < 20000; i++) {
    const wh = (rnd() * 4096 + rnd()) % 90000000000;
    const exp = (() => { const b = BigInt(wh); const tenths = (b + 50n) / 100n; return (tenths / 10n).toString() + "." + (tenths % 10n).toString(); })();
    if (mod.fmtKwh1(wh) !== exp) throw new Error("fmtKwh1 mismatch at " + wh);
    const k3 = mod.fmtKwh3(wh);
    if (!/^\d+\.\d{3}$/.test(k3) || Math.abs(Number(k3) - wh / 1000) > 1e-6) throw new Error("fmtKwh3 mismatch at " + wh);
  }
  for (const name of FIXTURES) for (const r of readFix(root, name).days) if (r.wh !== null) want(Number(mod.fmtKwh3(r.wh)), r.kwh, name + " fmtKwh3 equals API kwh " + r.date);
}

async function rowMD6(root) {
  const mod = await loadMod(root);
  const c = show(mod, readFix(root, "empty-window")).card;
  want(c.stateKey, "empty", "empty state"); want(c.tone, "grey", "grey"); want(c.pill, "0 of 31 days", "pill");
  want(c.recent.length + c.older.length, 0, "no rows");
  want(c.message, "No midnight reading in the last 31 days. Newest stored: 2 Sep 2026.", "message");
  want(c.olderLabel, null, "no older fold");
  ok(c.footer.includes("31 missing") && !c.footer.includes("late"), "footer");
  ok(!/kWh/.test(c.message), "no numbers");
  const k = mod.stepMidnights(mod.stepMidnights(null, { ok: true, body: mod.pickMidnights(readFix(root, "empty-window")) }, CLOCK), null, { mono: 31000, wall: CLOCK.wall + 30000 });
  want(mod.buildMidnightsCard(k, 31000).stateKey, "kept", "empty kept");
}

async function rowMD7(root) {
  const mod = await loadMod(root);
  const picked = mod.pickMidnights(readFix(root, "ok"));
  const good = () => mod.stepMidnights(null, { ok: true, body: picked }, CLOCK);
  const cardOf = (input) => mod.buildMidnightsCard(mod.stepMidnights(good(), input, CLOCK), CLOCK.mono);
  const un = cardOf({ ok: false, code: 401 });
  want(un.stateKey, "unauth", "401 state"); want(un.message, mod.UNAUTH, "401 text"); want(un.recent.length, 0, "401 drops rows"); want(un.lastGood, null, "401 no last good");
  const noKeep = (input, state, message, what) => {
    const c = cardOf(input);
    want(c.stateKey, state, what + " state"); want(c.message, message, what + " text"); want(c.recent.length + c.older.length, 0, what + " no rows");
    ok(!/kWh|\d{4}\.\d/.test(visible(c).replace(c.caption, "")), what + " shows no reading");
  };
  noKeep({ ok: false, code: 503, error: mod.E_WAIT }, "waiting", mod.E_WAIT, "waiting");
  noKeep({ ok: false, code: 503, error: mod.E_TZ }, "error", mod.E_TZ, "timezone 503");
  noKeep({ ok: false, code: 404, error: mod.E_OLD_API }, "error", mod.E_OLD_API, "404");
  noKeep({ ok: false, code: 500, error: "midnights unavailable (HTTP 500)" }, "error", "midnights unavailable (HTTP 500)", "500");
  noKeep({ ok: false, code: 422, error: "midnights unavailable (HTTP 422)" }, "error", "midnights unavailable (HTTP 422)", "422");
  noKeep({ ok: false, code: 200, error: mod.E_BAD }, "error", mod.E_BAD, "bad payload");
  noKeep({ ok: false, code: 200, error: mod.E_SCHEMA }, "error", mod.E_SCHEMA, "schema");
  noKeep({ ok: false, code: 0, kind: "token_unset", error: "PLANTED /var/x" }, "error", "MAGNETO_API_TOKEN is not set", "token unset");
  const afterUnauth = mod.buildMidnightsCard(mod.stepMidnights(mod.stepMidnights(good(), { ok: false, code: 401 }, CLOCK), null, CLOCK), CLOCK.mono);
  want(afterUnauth.stateKey, "error", "401 then unreachable is an error");
  want(afterUnauth.lastGood, null, "401 forgets the earlier good read");
  const broken = clone(picked); delete broken.totals;
  noKeep({ ok: true, body: broken }, "error", mod.E_BAD, "ok body that fails normalize");
  noKeep({ ok: true, body: null }, "error", mod.E_BAD, "ok with null body");
  const first = mod.buildMidnightsCard(mod.stepMidnights(null, { ok: false, code: 503, error: mod.E_WAIT }, CLOCK), 1);
  want(first.stateKey, "waiting", "waiting on first poll");
  const down = mod.buildMidnightsCard(mod.stepMidnights(null, null, CLOCK), 1);
  want(down.stateKey, "error", "first poll unreachable is an error"); want(down.message, mod.E_UNREACH, "unreachable text");
}

async function rowMD8(root) {
  const mod = await loadMod(root);
  const picked = mod.pickMidnights(readFix(root, "ok"));
  const okIn = { ok: true, body: picked };
  const fail = { ok: false, code: 503, error: "midnights unavailable (HTTP 503)" };
  const wall = CLOCK.wall;
  // The "last good" clock is the browser's own local time (v1.81 pattern); the footer "as of" is the API's Lisbon time. This row pins the first,
  // and the TZ=America/Los_Angeles CI run makes the two differ on purpose.
  const browserClock = (ms) => { const d = new Date(ms); const p2 = (n) => String(n).padStart(2, "0"); return p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()); };
  let state = mod.stepMidnights(null, okIn, { mono: 1000, wall });
  for (let i = 1; i <= 3; i++) {
    const now = { mono: 1000 + i * 300000, wall: wall + i * 300000 };
    state = mod.stepMidnights(state, fail, now);
    const c = mod.buildMidnightsCard(state, now.mono);
    want(c.stateKey, "kept", "kept " + i); ok(c.greyed === true, "greyed " + i);
    ok(c.kept && c.kept.startsWith(fail.error) && c.kept.includes("last good ") && c.kept.includes(i * 300 + " s ago"), "kept line " + i);
    ok(c.kept.includes("last good " + browserClock(wall)), "last good is this browser's local clock " + i);
    ok(c.recent.length === 7 && c.recent[0].value === "5354.4 kWh", "rows kept " + i);
  }
  state = mod.stepMidnights(state, fail, { mono: 1000 + 4 * 300000, wall: wall + 1200000 });
  const dn = mod.buildMidnightsCard(state, 1000 + 4 * 300000);
  want(dn.stateKey, "error", "4th is error"); want(dn.recent.length, 0, "4th drops rows"); want(dn.message, fail.error, "4th text");
  ok(dn.lastGood === "last good " + browserClock(wall), "4th remembers last good (browser clock)");
  state = mod.stepMidnights(state, okIn, { mono: 9e6, wall: wall + 9e6 });
  const back = mod.buildMidnightsCard(state, 9e6);
  want(back.stateKey, "ok", "recovers"); want(state.fails, 0, "fails cleared"); want(state.error, null, "error cleared"); want(back.kept, null, "no kept line");
  const keepOnce = (input, what) => {
    let s = mod.stepMidnights(null, okIn, { mono: 1, wall });
    s = mod.stepMidnights(s, input, { mono: 2, wall });
    want(mod.buildMidnightsCard(s, 2).stateKey, "kept", what);
  };
  keepOnce({ ok: false, code: 502, error: "midnights unavailable (HTTP 502)" }, "502");
  keepOnce({ ok: false, code: 504, error: "midnights unavailable (HTTP 504)" }, "504");
  keepOnce({ ok: false, code: 0, error: mod.E_TIMEOUT }, "timeout");
  keepOnce({ ok: false, code: 0, error: mod.E_UNREACH }, "unreachable");
  keepOnce(null, "null reply");
  const notKept = (input, what) => {
    let s = mod.stepMidnights(null, okIn, { mono: 1, wall });
    s = mod.stepMidnights(s, input, { mono: 2, wall });
    ok(mod.buildMidnightsCard(s, 2).stateKey !== "kept", what + " not kept");
  };
  notKept({ ok: false, code: 503, error: mod.E_WAIT }, "waiting 503");
  notKept({ ok: false, code: 503, error: mod.E_TZ }, "timezone 503");
  notKept({ ok: false, code: 404, error: mod.E_OLD_API }, "404");
  notKept({ ok: false, code: 200, error: mod.E_BAD }, "bad");
  notKept({ ok: false, code: 500, error: "midnights unavailable (HTTP 500)" }, "500");
  notKept({ ok: false, code: 0, kind: "token_unset" }, "token unset");
  notKept({ ok: false, code: 401 }, "401");
  const mid = mod.stepMidnights(mod.stepMidnights(null, okIn, { mono: 1, wall }), fail, { mono: 2, wall });
  const waiting = mod.stepMidnights(mid, { ok: false, code: 503, error: mod.E_WAIT }, { mono: 3, wall });
  want(mod.buildMidnightsCard(waiting, 3).stateKey, "waiting", "kept then waiting");
}

async function rowMD9(root) {
  const mod = await loadMod(root);
  const picked = mod.pickMidnights(readFix(root, "ok"));
  const wall = CLOCK.wall;
  const timers = [];
  const setT = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  const cleared = [];
  const seen = [];
  let hidden = false;
  const listeners = [];
  const doc = { get hidden() { return hidden; }, addEventListener(n, f) { listeners.push([n, f]); }, removeEventListener() {} };
  let call = 0;
  const gates = [];
  const ctrl = mod.createMidnightsController({
    fetchFn: () => new Promise((resolve) => { call += 1; gates.push(resolve); }),
    onCard: (c) => seen.push(c.stateKey),
    nowFn: () => ({ mono: 10, wall }), setTimeoutFn: setT, clearTimeoutFn: (t) => cleared.push(t), doc,
  });
  const started = ctrl.start();
  want(call, 1, "fetch at start");
  gates[0]({ ok: true, body: picked });
  await started;
  want(seen.join(","), "ok", "publishes ok");
  want(timers.length, 1, "one timer"); want(timers[0].ms, 300000, "300 s period");
  hidden = true;
  const before = timers.length;
  await timers[0].fn();
  want(call, 1, "hidden tick does not fetch"); want(timers.length, before, "hidden does not re-arm");
  hidden = false;
  const vis = listeners.find((l) => l[0] === "visibilitychange");
  ok(vis, "visibility listener");
  vis[1]();
  want(call, 2, "visible fetches once");
  const slow = gates[1];
  vis[1]();
  want(call, 3, "second poll while first is in flight");
  gates[2]({ ok: false, code: 401 });
  await new Promise((r) => setTimeout(r, 0));
  slow({ ok: true, body: picked });
  await new Promise((r) => setTimeout(r, 0));
  want(seen[seen.length - 1], "unauth", "late first reply is dropped (out of order)");
  hidden = false;
  const armed = timers.length;
  vis[1]();
  const inflight = gates[gates.length - 1];
  hidden = true;
  inflight({ ok: true, body: picked });
  await new Promise((r) => setTimeout(r, 0));
  want(timers.length, armed, "a poll that ends while hidden does not arm a timer");
  ctrl.stop();
  const n = seen.length;
  vis[1]();
  await new Promise((r) => setTimeout(r, 0));
  want(seen.length, n, "stopped controller publishes nothing");
}

async function rowMD10(root) {
  const mod = await loadMod(root);
  const timeout = new Error("x"); timeout.name = "TimeoutError";
  const abort = new Error("y"); abort.name = "AbortError";
  const token = new Error("MAGNETO_API_TOKEN is not set");
  want(mod.catchMidnights(timeout, true), mod.E_TIMEOUT, "timeout before responded");
  want(mod.catchMidnights(abort, false), mod.E_TIMEOUT, "abort");
  want(mod.catchMidnights(new SyntaxError("n"), true), mod.E_BAD, "responded is bad");
  want(mod.catchMidnights(token, true), mod.E_BAD, "responded before token");
  want(mod.catchMidnights(token, false), "MAGNETO_API_TOKEN is not set", "token");
  want(mod.catchMidnights(new Error("down"), false), mod.E_UNREACH, "unreachable");
  const hostile = "OSError: [Errno 28] No space left on device: '/var/lib/magneto-api/x'";
  want(mod.safeError({ ok: false, error: hostile }), mod.E_UNREACH, "raw text rejected");
  want(mod.safeError({ ok: false, code: 401, error: hostile }), mod.UNAUTH, "401 ignores text");
  want(mod.safeError({ ok: false, code: 0, kind: "token_unset", error: hostile }), "MAGNETO_API_TOKEN is not set", "token kind");
  for (const e of [mod.E_BAD, mod.E_SCHEMA, mod.E_OLD_API, mod.E_TIMEOUT, mod.E_UNREACH, mod.E_WAIT, mod.E_TZ, "midnights unavailable (HTTP 500)", "midnights unavailable (HTTP 504)"]) want(mod.safeError({ ok: false, error: e }), e, "allowed " + e);
  want(mod.safeError({ ok: false, error: "midnights unavailable (HTTP 99)" }), mod.E_UNREACH, "short http rejected");
  want(mod.safeError({ ok: false, error: "midnights unavailable (HTTP 503) PLANTED" }), mod.E_UNREACH, "suffix rejected");
  const http = mod.mapMidnightsHttp;
  want(JSON.stringify(http(401, "Invalid token")), JSON.stringify({ ok: false, code: 401 }), "401 code only");
  want(http(404, "Not Found").error, mod.E_OLD_API, "404");
  want(http(503, "no energy snapshots yet").error, mod.E_WAIT, "503 waiting");
  want(http(503, "timezone unavailable").error, mod.E_TZ, "503 tz");
  want(http(503, "unavailable").error, "midnights unavailable (HTTP 503)", "503 other");
  want(http(503, "<img src=x onerror=1>").error, "midnights unavailable (HTTP 503)", "503 planted");
  want(http(503, undefined).error, "midnights unavailable (HTTP 503)", "503 no detail");
  want(http(500, "MAGNETO_API_TOKEN is not configured").error, "midnights unavailable (HTTP 500)", "500 detail never forwarded");
  want(http(502).error, "midnights unavailable (HTTP 502)", "502");
  want(http(422, "x").error, "midnights unavailable (HTTP 422)", "422");
}

function forbid(src, needle, what) { ok(!src.includes(needle), what + " contains " + needle); }

async function rowMD11(root) {
  const mag = readText(root, "lib/magneto.ts");
  const route = readText(root, "app/api/midnights/route.ts");
  readText(root, "midnights-modules.d.ts");
  want(mag.split("export async function fetchMidnights(").length - 1, 1, "one fetcher");
  ok(mag.includes('const MIDNIGHTS_PATH = "/telemetry/mystique/energy/midnights?days=31";'), "fixed upstream path");
  const at = mag.indexOf("export async function fetchMidnights(");
  const fn = mag.slice(at);
  ok(fn.includes("bearerFetch(MIDNIGHTS_PATH)"), "uses bearerFetch with the fixed path");
  ok(fn.includes("mapMidnightsHttp(503, detail.detail)") && fn.includes("mapMidnightsHttp(res.status)"), "http map");
  ok(!/res\.text\(|\.headers|searchParams|request/.test(fn), "no text read, no headers, no request");
  ok(fn.includes("isTokenUnset(e)") && fn.includes('kind: "token_unset"'), "token-unset becomes a kind");
  ok(!/error:\s*(detail|String\(e|e\.message)/.test(fn), "no API or thrown text forwarded");
  ok(/export async function GET\(\)/.test(route), "proxy is GET with no argument");
  ok(!/export async function (POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\(/.test(route), "proxy has no other method");
  ok(route.includes('dynamic = "force-dynamic"') && route.includes("no-store"), "force-dynamic + no-store");
  ok(!/request|searchParams|new URL|headers\(\)|cookies\(/.test(route.replace(/\/\*[\s\S]*?\*\//g, "")), "proxy reads nothing from the request");
  ok(route.includes("fetchMidnights()"), "proxy calls the fetcher");
}

// host: the tree whose node_modules render the card (the MD15 twin has none, it borrows the checkout's). The lib imports point at root.
async function renderCard(root, card, host = root) {
  const req = createRequire(path.join(host, "package.json"));
  const ts = req("typescript");
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const libUrl = (name) => pathToFileURL(path.join(root, "lib", name)).href;
  let src = readText(root, "app/midnights-card.tsx");
  src = src.replace(/^"use client";\s*/, "");
  src = src.replace('from "@/lib/midnights.mjs"', 'from "' + libUrl("midnights.mjs") + '"').replace('from "@/lib/waiting.mjs"', 'from "' + libUrl("waiting.mjs") + '"');
  const js = ts.transpileModule(src, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
    fileName: "midnights-card.tsx",
  }).outputText;
  const tmp = path.join(host, "scripts", "_md_ssr_view_" + crypto.randomBytes(4).toString("hex") + ".mjs");
  fs.writeFileSync(tmp, js);
  try {
    const mod = await import(pathToFileURL(tmp).href);
    return {
      html: renderToStaticMarkup(React.createElement(mod.MidnightsCardView, { card })),
      loading: renderToStaticMarkup(React.createElement(mod.default)),
    };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

async function rowMD12(root, opt = {}) {
  const postBuild = opt.postBuild ?? POST_BUILD;
  const host = opt.host ?? root;
  const say = opt.say ?? console.log;
  const lib = readText(root, "lib/midnights.mjs");
  const card = readText(root, "app/midnights-card.tsx");
  const route = readText(root, "app/api/midnights/route.ts");
  for (const src of [lib, card, route]) {
    for (const n of ["innerHTML", "dangerouslySetInnerHTML", "NEXT_PUBLIC", DUMMY, "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "localStorage", "sessionStorage"]) forbid(src, n, "new file");
  }
  forbid(lib, "process.env", "lib"); forbid(card, "process.env", "card");
  forbid(lib, NAME, "lib"); forbid(card, NAME, "card");
  forbid(lib, UPSTREAM, "lib"); forbid(card, UPSTREAM, "card");
  ok(/void ctrl\.start\(\);\s*return \(\) => ctrl\.stop\(\);\s*\}, \[\]\);/.test(card), "the card stops its controller on unmount (effect cleanup)");
  ok(card.includes('fetch("/api/midnights", { cache: "no-store" })'), "card fetches only the proxy");
  ok(!/method:|<button|<input|onClick|role="switch"|tabIndex/.test(card), "card has no control");
  ok((card.replace(/\/\*[\s\S]*?\*\//g, "").match(/<details>/g) || []).length === 1, "one native details");
  const self = ALLOW.join("\n");
  want(nameScan(self).stray, 0, "allow-list accepts its own literals");
  ok(nameScan("const t = process.env." + NAME).stray === 1, "stray env read is caught");
  for (const rel of CLIENT_LIBS) ok(nameScan(readText(root, rel)).stray === 0, rel + " stray name");
  const mod = await loadMod(root);
  const okCard = show(mod, readFix(root, "ok")).card;
  const rendered = await renderCard(root, okCard, host);
  ok(rendered.loading.includes('data-state="loading"'), "SSR loading");
  const html = rendered.html;
  want((html.match(/<li /g) || []).length, 31, "31 list items");
  want((html.match(/<details>/g) || []).length, 1, "one details");
  want((html.match(/<ul /g) || []).length, 2, "two lists");
  ok(html.includes('aria-labelledby="midnights-title"') && html.includes('<h2 id="midnights-title"'), "labelled section");
  ok(html.includes('data-state="ok"') && html.includes("5354.4 kWh") && html.includes("Tue 1 Dec"), "ok markup");
  ok(html.includes('aria-label="Midnight readings, newest first"'), "list label");
  ok(/<li [^>]*aria-label="[^"]*5354\.392 kWh/.test(html), "row aria-label has the exact reading");
  ok(!/<img|onerror|<script/i.test(html), "SSR has no img/script");
  for (const name of ["fresh", "empty-window"]) {
    const h = (await renderCard(root, show(mod, readFix(root, name)).card, host)).html;
    ok(!/<img|onerror/i.test(h), name + " SSR clean");
    ok(h.includes('data-state="' + (name === "fresh" ? "ok" : "empty") + '"'), name + " state attr");
  }
  const hostile = show(mod, (() => { const b = clone(readFix(root, "ok")); b.source = "<img src=x onerror=alert(1)>"; b.tz = "/var/lib/x"; b.path = "/var/x"; return b; })());
  const hh = (await renderCard(root, hostile.card, host)).html;
  ok(!/<img|onerror|\/var\//i.test(hh), "hostile extras never reach the page");
  const planted = clone(readFix(root, "ok")); planted.days[3].date = "<img src=x onerror=alert(1)>";
  const pc = mod.buildMidnightsCard(mod.stepMidnights(null, { ok: true, body: planted }, CLOCK), 1);
  want(pc.stateKey, "error", "planted date is a bad payload");
  ok(!/<img|onerror/i.test((await renderCard(root, pc, host)).html), "planted date not rendered");
  const err = (await renderCard(root, mod.buildMidnightsCard(mod.stepMidnights(null, { ok: false, code: 503, error: mod.E_TZ }, CLOCK), 1), host)).html;
  ok(err.includes('data-state="error"') && err.includes(mod.E_TZ), "error markup");
  // The scanner itself: a planted tree must be caught by every needle (so "0 hits" below means something).
  const probe = fs.mkdtempSync(path.join(os.tmpdir(), "midnights-scan-"));
  try {
    const plant = (n, s) => fs.writeFileSync(path.join(probe, n), s);
    plant("a.js", "x=" + LEAK_TOKENS[LEAK_TOKENS.length - 1] + ";"); plant("b.js", "x=" + LAN_NEEDLE + ";"); plant("c.js", "x=" + UPSTREAM + ";");
    plant("d.js", "x=" + NAME + ";"); plant("e.js", "x=1;");
    const pr = scanTree(probe, LEAK_TOKENS);
    ok(pr.files === 5 && pr.withToken === 1 && pr.withLanIp === 1 && pr.withUpstreamPath === 1 && pr.withStrayName === 1, "scanner self-test: " + JSON.stringify(pr));
  } finally { fs.rmSync(probe, { recursive: true, force: true }); }
  const nextStatic = path.join(root, ".next", "static");
  // M-3 (v1.84.1): a plain run builds nothing, so any .next it finds is of unknown provenance (an older build, another branch). It is not
  // scanned and cannot fail the row. Only --post-build, which CI runs right after npm run build, scans, and there the scan cannot be skipped.
  if (!postBuild) {
    say("leak-scan SKIPPED (plain run: a .next it finds is not scanned, " + (fs.existsSync(nextStatic) ? "one is present" : "none present") + "; CI runs --post-build right after npm run build)");
    return;
  }
  ok(fs.existsSync(nextStatic) && fs.existsSync(path.join(root, ".next", "server")), "--post-build needs .next/static and .next/server (run npm run build first); the leak scan may not be skipped");
  const st = scanTree(nextStatic, LEAK_TOKENS);
  say("leak-scan RAN needles=" + LEAK_TOKENS.length + " static: files=" + st.files + " withToken=" + st.withToken + " withStrayName=" + st.withStrayName + " withLanIp=" + st.withLanIp + " withUpstreamPath=" + st.withUpstreamPath);
  ok(st.files > 0, "static scan saw no files");
  ok(st.withToken === 0 && st.withStrayName === 0 && st.withLanIp === 0 && st.withUpstreamPath === 0, "static leak");
  const sv = scanTree(path.join(root, ".next", "server"), LEAK_TOKENS);
  say("leak-scan RAN server: files=" + sv.files + " withToken=" + sv.withToken);
  ok(sv.withToken === 0, "server bundle has a dummy token");
  ok(fs.existsSync(path.join(root, ".next", "server", "app", "api", "midnights", "route.js")), "the build holds /api/midnights (it is this slice's build)");
}

async function rowMD13(root) {
  const page = readText(root, "app/page.tsx");
  want(page.split("<MidnightsCard />").length - 1, 1, "mount count");
  ok(page.includes('import MidnightsCard from "./midnights-card"'), "import");
  const months = page.indexOf("<MystiqueEnergyMonthsCard />");
  const card = page.indexOf("<MidnightsCard />");
  const sabre = page.indexOf('label="Sabretooth"');
  ok(months >= 0 && card > months && sabre > card, "mounted after the monthly card, inside the Mystique group");
  const between = page.slice(months, card);
  ok(!/<MgGroup|<\/MgGroup>/.test(between), "no group boundary between the monthly card and this card");
}

async function rowMD14(root) {
  const ci = lines(readText(root, ".github/workflows/ci.yml"));
  const at = (pred) => ci.findIndex((l) => pred(l.trim()));
  want(ci.filter((l) => l.trim() === "- run: node scripts/check-midnights.mjs").length, 1, "one plain check");
  want(ci.filter((l) => l.trim() === "- run: TZ=America/Los_Angeles node scripts/check-midnights.mjs").length, 1, "one TZ=America/Los_Angeles check");
  want(ci.filter((l) => l.trim() === "- run: node scripts/check-midnights.mjs --post-build").length, 1, "one --post-build check");
  const iBuild = at((l) => l === "- run: npm run build"), iPost = at((l) => l === "- run: node scripts/check-midnights.mjs --post-build");
  const iPlain = at((l) => l === "- run: node scripts/check-midnights.mjs"), iTz = at((l) => l === "- run: TZ=America/Los_Angeles node scripts/check-midnights.mjs");
  ok(iPlain >= 0 && iTz > iPlain && iTz < iBuild, "the TZ run is a pre-build step");
  ok(iBuild >= 0 && iPost > iBuild, "--post-build runs after npm run build");
  ok(ci.slice(iBuild + 1, iPost).every((l) => !/^\s+- run:/.test(l)), "--post-build is the first step after npm run build");
  ok(/^\s+MAGNETO_API_TOKEN: dummy-[a-z0-9-]+$/.test(ci[iPost + 2] ?? "") || /^\s+MAGNETO_API_TOKEN: dummy-[a-z0-9-]+$/.test(ci[iPost + 3] ?? ""), "--post-build carries the dummy token the build used");
  want(ci.filter((l) => l.includes("node scripts/check-midnights.mjs --base")).length, 1, "one --base step");
  want(ci.filter((l) => l.includes("MIDNIGHTS_BASE: " + BASE_SHA)).length, 1, "base pin");
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.23.0", "package.json");
  want(lock.version, "0.23.0", "lock root");
  want(lock.packages[""].version, "0.23.0", "lock packages");
  want(JSON.stringify(pkg.dependencies), '{"next":"^15.0.0","react":"^19.0.0","react-dom":"^19.0.0"}', "no new dependency");
  ok(fs.existsSync(path.join(root, "scripts/fake-magneto-api-v184.mjs")), "fake api present");
  for (const n of FIXTURES) readFix(root, n);
}

// MD15: the files MD12 and MD14 read, copied to a temp twin with every line ending CRLF (what git gives a core.autocrlf=true checkout).
const TWIN_DIRS = ["app", "lib", "scripts/fixtures/midnights-bodies"];
const TWIN_FILES = [".github/workflows/ci.yml", "package.json", "package-lock.json", "midnights-modules.d.ts", "scripts/fake-magneto-api-v184.mjs"];
function crlfCopy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const buf = fs.readFileSync(from);
  if (buf.includes(0)) { fs.writeFileSync(to, buf); return; }
  fs.writeFileSync(to, buf.toString("utf8").replace(/\r?\n/g, "\r\n"));
}
async function rowMD15(root) {
  const twin = fs.mkdtempSync(path.join(os.tmpdir(), "midnights-crlf-"));
  try {
    for (const rel of TWIN_FILES) crlfCopy(path.join(root, rel), path.join(twin, rel));
    for (const dir of TWIN_DIRS) for (const f of walkFiles(path.join(root, dir))) crlfCopy(f, path.join(twin, path.relative(root, f)));
    const ciText = readText(twin, ".github/workflows/ci.yml");
    ok(ciText.includes("\r\n") && !/[^\r]\n/.test(ciText), "twin ci.yml is CRLF");
    ok(ciText.split("\n").some((l) => l.endsWith("\r")), "an LF-only split of the twin keeps a CR (the v1.84 MD14 defect would show)");
    await rowMD14(twin);
    fs.mkdirSync(path.join(twin, ".next", "static", "chunks"), { recursive: true });
    fs.mkdirSync(path.join(twin, ".next", "server"), { recursive: true });
    fs.writeFileSync(path.join(twin, ".next", "static", "chunks", "foreign.js"), "var t=process.env." + NAME + ";\r\n");
    fs.writeFileSync(path.join(twin, ".next", "server", "foreign.js"), "var x=1;\r\n");
    const plain = [];
    await rowMD12(twin, { postBuild: false, host: root, say: (l) => plain.push(l) });
    ok(plain.length === 1 && plain[0].startsWith("leak-scan SKIPPED (plain run") && plain[0].includes("one is present"), "plain run does not scan a foreign .next: " + plain.join(" | "));
    const hard = [];
    let why = "";
    try { await rowMD12(twin, { postBuild: true, host: root, say: (l) => hard.push(l) }); } catch (e) { why = (e && e.message) || String(e); }
    want(why, "static leak", "--post-build still fails hard on a foreign .next with a stray name");
    ok(hard.length === 1 && hard[0].includes("withStrayName=1"), "--post-build scanned the foreign .next: " + hard.join(" | "));
  } finally {
    fs.rmSync(twin, { recursive: true, force: true });
  }
}

const ROWS = { MD1: rowMD1, MD2: rowMD2, MD3: rowMD3, MD4: rowMD4, MD5: rowMD5, MD6: rowMD6, MD7: rowMD7, MD8: rowMD8, MD9: rowMD9, MD10: rowMD10, MD11: rowMD11, MD12: rowMD12, MD13: rowMD13, MD14: rowMD14, MD15: rowMD15 };

function git(args) {
  return spawnSync("git", ["-c", "core.autocrlf=false", "-c", "core.eol=lf", "-c", "core.fsmonitor=false", "--no-optional-locks", "-C", rootHere, ...args], { shell: false, encoding: "utf8" });
}
function gitExit(r) { return typeof r.status === "number" ? r.status : 1; }

async function runRows(root, ids) {
  const failed = [];
  const passed = [];
  for (const id of ids) {
    try { await ROWS[id](root); console.log(id + " PASS"); passed.push(id); }
    catch (e) { console.log(id + " FAIL " + ((e && e.message) ? e.message.split("\n")[0] : String(e))); failed.push(id); }
  }
  return { failed, passed };
}

async function runBase() {
  const base = process.env.MIDNIGHTS_BASE ?? "";
  if (!/^[0-9a-f]{40}$/.test(base)) { console.log("BASE-LOAD STOP MIDNIGHTS_BASE is not 40 lowercase hex"); return 1; }
  const base8 = base.slice(0, 8);
  let dir = null;
  try {
    const have = git(["cat-file", "-e", base + "^{commit}"]);
    if (gitExit(have) !== 0) {
      if (process.env.MIDNIGHTS_NO_FETCH === "1") throw new LoadStop("base " + base8 + " absent and MIDNIGHTS_NO_FETCH=1 (no fetch)");
      const fetched = git(["fetch", "--depth=1", "--no-tags", "origin", base]);
      if (gitExit(fetched) !== 0) throw new LoadStop("git fetch " + base8 + " exit " + gitExit(fetched));
      if (gitExit(git(["cat-file", "-e", base + "^{commit}"])) !== 0) throw new LoadStop("base " + base8 + " absent after fetch");
    }
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "midnights-base-"));
    const added = git(["worktree", "add", "--force", "--detach", dir, base]);
    if (gitExit(added) !== 0) throw new LoadStop("git worktree add " + base8 + " exit " + gitExit(added));
    return await reportBase(dir);
  } catch (e) {
    console.log("BASE-LOAD STOP " + (e instanceof LoadStop ? e.message : ((e && e.name) || "Error")));
    return 1;
  } finally {
    if (dir) { git(["worktree", "remove", "--force", dir]); fs.rmSync(dir, { recursive: true, force: true }); }
  }
}

async function reportBase(dir) {
  const { failed, passed } = await runRows(dir, BASE_ROWS);
  const same = failed.join(",") === BASE_ROWS.join(",") && passed.length === 0;
  if (!same) { console.log("BASE-FAIL STOP fail=[" + failed.join(" ") + "] pass=[" + passed.join(" ") + "]"); return 1; }
  console.log("BASE-FAIL OK");
  return 0;
}

const rootArg = process.argv.find((a) => a.startsWith("--root="));
if (process.argv.includes("--base")) process.exit(await runBase());
if (rootArg) {
  const dir = rootArg.slice("--root=".length);
  if (!path.isAbsolute(dir) || !fs.existsSync(path.join(dir, "package.json"))) { console.log("ROOT-LOAD STOP --root must be an absolute tree with package.json"); process.exit(1); }
  const { failed, passed } = await runRows(dir, BASE_ROWS);
  console.log("check-midnights --root: " + failed.length + " FAIL, " + passed.length + " PASS of " + BASE_ROWS.length);
  process.exit(failed.length === BASE_ROWS.length ? 0 : 1);
}
const { failed, passed } = await runRows(rootHere, HEAD_ROWS);
console.log("check-midnights: " + passed.length + "/" + HEAD_ROWS.length + " PASS");
process.exit(failed.length === 0 ? 0 : 1);
