#!/usr/bin/env node
/**
 * CI (v1.87): read-only energy cost by month card (GET /telemetry/mystique/energy/months/cost via /api/months-cost). Rows MC1-MC15.
 * Run order: both runs happen BEFORE any build in a clean tree except --post-build (npm run build rewrites next-env.d.ts, which breaks check-ingest).
 * Two CI runs: plain (before the build) and --post-build (after npm run build: the .next leak scan MUST run there; it fails
 * instead of skipping when .next/static is absent). A plain run never scans a .next it finds (unknown provenance).
 * --root=<absolute dir> runs MC1-MC13 against another tree (no git): on the pre-slice main every one of them must FAIL.
 * Fixtures (scripts/fixtures/months-cost-bodies) are the verbatim output of the real builders at magneto-api eda9646e
 * (app/energy_months.build_months + app/energy_months_cost.build_months_cost), generated offline, no network.
 * Built-ins only at the import level (react, react-dom/server and typescript come from the repo's own node_modules).
 * Every server is bound to 127.0.0.1; the token is a dummy and is never printed. Text is split on CRLF or LF.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootHere = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const NAME = "MAGNETO_API_TOKEN";
const EM = "\u2014";
const NB = "\u00a0";
const DUMMY = "dummy-v187-not-a-token";
const POST_BUILD = process.argv.includes("--post-build");
const ENV_TOKEN = /^dummy-[a-z0-9-]{3,60}$/.test(process.env.MAGNETO_API_TOKEN ?? "") ? process.env.MAGNETO_API_TOKEN : "";
const LEAK_TOKENS = ENV_TOKEN && ENV_TOKEN !== DUMMY ? [DUMMY, ENV_TOKEN] : [DUMMY];
const LAN_NEEDLE = ["192", "168", "68", "109"].join(".");
const UPSTREAM = "/telemetry/mystique/energy/months/cost";
const PATH_Q = UPSTREAM + "?months=12";
const FIXTURES = ["ok", "mixed", "pending", "young", "priced-2", "mid-month"];
const BASE_ROWS = ["MC1", "MC2", "MC3", "MC4", "MC5", "MC6", "MC7", "MC8", "MC9", "MC10", "MC11", "MC12", "MC13"];
const HEAD_ROWS = BASE_ROWS.concat(["MC14", "MC15"]);
const HOSTILE_REASON = "<img src=x onerror=alert(9)> /var/lib/magneto-api/energy.db";
const CLOCK = { mono: 1000, wall: Date.UTC(2026, 11, 1, 12, 0, 0) };
const lines = (t) => t.split(/\r?\n/);

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFix = (root, n) => JSON.parse(readText(root, "scripts/fixtures/months-cost-bodies/" + n + ".json"));
const clone = (v) => JSON.parse(JSON.stringify(v));
async function loadMod(root) {
  const p = path.join(root, "lib/months-cost.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/months-cost.mjs missing");
  return import(pathToFileURL(p).href);
}
function show(mod, body, clock = CLOCK) {
  const state = mod.stepMonthsCost(null, { ok: true, body: mod.pickMonthsCost(body) }, clock);
  return { state, card: mod.buildMonthsCostCard(state, clock.mono) };
}
function visible(card) {
  const bits = [card.title, card.pill, card.message, card.total, card.footer, card.prices, card.kept, card.lastGood, card.aria, card.tooltip, card.caption, card.olderLabel];
  for (const r of (card.recent || []).concat(card.older || [])) bits.push(r.label, r.value, r.note, r.title, r.aria);
  return bits.filter((x) => typeof x === "string").join("\n");
}
const eur = (v) => {
  const c = Math.round(v * 100);
  let ip = String(Math.floor(c / 100));
  if (ip.length >= 5) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  return ip + "," + String(c % 100).padStart(2, "0") + NB + "\u20ac";
};

// MC1: constants, and every real-builder fixture is accepted with 12 rows.
async function rowMC1(root) {
  const m = await loadMod(root);
  ok(m.MONTHS_COST_POLL_MS === 300000 && m.KEEP_FAILS === 2 && m.MONTHS === 12 && m.RECENT_N === 3 && m.STALE_MS === 900000, "constants");
  want(m.TITLE, "Energy cost by month \u00b7 read-only", "title");
  for (const n of FIXTURES) {
    const b = readFix(root, n);
    want(b.months.length, 12, n + " 12 months");
    const r = m.normalizeMonthsCost(b);
    ok(r.ok === true && r.view.rows.length === 12, n + " accepted");
    const p = m.normalizeMonthsCost(m.pickMonthsCost(b));
    ok(p.ok === true, n + " picked body accepted");
    const pk = m.pickMonthsCost(b);
    ok(!("source" in pk) && !("tz" in pk) && !("as_of_t" in pk) && !("rounding" in pk.prices) && !("source" in pk.prices) && !("retention_days" in pk.snapshots), n + " pick drops unconsumed keys");
  }
}

// MC2: ok rows. Newest first, each priced value is the API's own total_eur in pt-PT, the total line is the API's total.
async function rowMC2(root) {
  const m = await loadMod(root);
  for (const n of ["ok", "mid-month", "priced-2"]) {
    const b = readFix(root, n);
    const { card } = show(m, b);
    want(card.stateKey, "ok", n + " state");
    want(card.tone, "green", n + " tone");
    want(card.pill, b.totals.months_priced + " of 12 priced", n + " pill");
    const rows = card.recent.concat(card.older);
    want(rows.length, 12, n + " rows");
    const api = b.months.slice().reverse();
    for (let i = 0; i < 12; i++) {
      want(rows[i].key, api[i].month, n + " order " + i);
      if (api[i].total_eur === null) want(rows[i].value, EM, n + " unpriced " + api[i].month);
      else {
        want(rows[i].value, eur(api[i].total_eur), n + " value " + api[i].month);
        ok(rows[i].title.includes("energy " + eur(api[i].energy_eur) + " + power " + eur(api[i].power_eur)), n + " split " + api[i].month);
        ok(rows[i].note.startsWith(api[i].kwh.toFixed(1) + " kWh \u00b7 " + api[i].days_covered + " d"), n + " note " + api[i].month);
      }
    }
    ok(card.total.startsWith("Total " + eur(b.totals.total_eur) + " \u00b7 " + b.totals.months_priced + " priced month"), n + " total line: " + card.total);
    ok(rows[0].label.endsWith(" \u00b7 this month"), n + " this month marked");
    ok(card.prices === "0,1638" + NB + "\u20ac/kWh + 0,2833" + NB + "\u20ac/day \u00b7 no VAT", n + " prices line");
  }
  const mid = show(m, readFix(root, "mid-month")).card;
  ok(mid.recent[0].note.endsWith("so far"), "in-progress priced month says so far");
  const okc = show(m, readFix(root, "ok")).card;
  ok(okc.recent.concat(okc.older).some((r) => r.status === "partial" && r.note.includes("late snapshot")), "partial month says late snapshot");
}

// MC3: graceful degradation. pending / unknown / in-progress-with-0-days show an em dash and a fixed note, never 0.
async function rowMC3(root) {
  const m = await loadMod(root);
  const seen = new Set();
  for (const n of ["mixed", "pending", "ok", "priced-2"]) {
    const { card } = show(m, readFix(root, n));
    for (const r of card.recent.concat(card.older)) {
      if (r.status === "ok" || r.status === "partial") continue;
      if (r.value !== EM) continue;
      seen.add(r.status);
      ok(r.muted === true, n + " " + r.key + " muted");
      ok(!/\b0[,.]00\b/.test(r.value + r.note + r.title + r.aria), n + " " + r.key + " shows no 0,00");
      ok(r.aria.includes("not priced"), n + " " + r.key + " aria says not priced");
    }
  }
  ok(seen.has("pending") && seen.has("unknown") && seen.has("in_progress"), "all three unpriced kinds seen: " + [...seen].join(","));
  const p = show(m, readFix(root, "pending")).card;
  want(p.recent[1].note, "pending \u00b7 waiting for a midnight snapshot", "pending note");
  ok(p.footer.startsWith("2 pending (not in the total)"), "footer names the unpriced months");
  const mx = show(m, readFix(root, "mixed")).card;
  ok(mx.recent.concat(mx.older).some((r) => r.note === "unknown \u00b7 missing snapshot"), "unknown reason missing snapshot");
  const b = readFix(root, "mixed");
  const iu = b.months.findIndex((r) => r.status === "unknown");
  b.months[iu].reason = "counter decreased";
  ok(show(m, b).card.recent.concat(show(m, b).card.older).some((r) => r.note === "unknown \u00b7 counter decreased"), "unknown reason counter decreased");
  b.months[iu].reason = "<img src=x onerror=alert(1)> /var/lib/x";
  const hostile = visible(show(m, b).card);
  ok(!hostile.includes("<img") && !hostile.includes("/var/lib"), "an unknown reason text never reaches the screen");
  // M-1: names that exist on every object must never look up to text (a plain-object table would return a function or an object).
  for (const name of ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"]) {
    const bb = clone(readFix(root, "mixed"));
    const ix = bb.months.findIndex((r) => r.status === "unknown");
    bb.months[ix].reason = name;
    const c = show(m, bb).card;
    const row = c.recent.concat(c.older).find((r) => r.key === bb.months[ix].month);
    ok(row, "reason " + name + ": the card still renders the row (state " + c.stateKey + ")");
    want(row.note, "unknown \u00b7 not priced", "reason " + name + " is not text");
    ok(!/function|\[object|native code/.test(visible(c)), "reason " + name + " leaks no function/object text");
    want(m.pickMonthsCost(bb).months[ix].reason, null, "pick drops reason " + name);
  }
  // a reason on a pending row is never shown or forwarded either
  const pb = clone(readFix(root, "pending"));
  const ip = pb.months.findIndex((r) => r.status === "pending");
  pb.months[ip].reason = "missing snapshot";
  want(m.pickMonthsCost(pb).months[ip].reason, null, "pending row reason dropped by pick");
  // N-9: canonReason inside normRow is tested on a raw body. show() picks first, so a normRow-only revert would otherwise survive.
  const raw = clone(readFix(root, "mixed"));
  const ir = raw.months.findIndex((r) => r.status === "unknown");
  raw.months[ir].reason = "constructor";
  const nr = m.normalizeMonthsCost(raw);
  ok(nr.ok === true, "N-9 normalize raw constructor body: " + (nr.error || "ok"));
  const nrow = nr.view.rows.find((r) => r.month === raw.months[ir].month);
  ok(nrow, "N-9 raw constructor row is present");
  ok(typeof nrow.reason !== "function", "N-9 canonReason in normRow: constructor is not a function: got " + (nrow && String(nrow.reason)));
  want(nrow.reason, null, "N-9 canonReason in normRow: constructor is null");
}

// MC4: empty. Zero priced months: totals are null in the API (a sum over no months), the card says so and shows no 0.
async function rowMC4(root) {
  const m = await loadMod(root);
  const b = readFix(root, "young");
  want(b.totals.months_priced, 0, "fixture has no priced month");
  want(b.totals.total_eur, null, "API total is null, not 0");
  const { card } = show(m, b);
  want(card.stateKey, "empty", "state");
  want(card.total, null, "no total line");
  want(card.recent.length + card.older.length, 0, "no rows");
  ok(card.message === "No month can be priced yet (11 unknown, 1 in progress). The total stays blank, not 0.", "message: " + card.message);
  ok(!/\b0[,.]00\b/.test(visible(card)), "no 0,00 anywhere");
  const bad = clone(b); bad.totals.total_eur = 0; bad.totals.energy_eur = 0; bad.totals.power_eur = 0; bad.totals.kwh = 0;
  want(m.normalizeMonthsCost(bad).error, m.E_BAD, "zero priced months with a 0 total is a bad payload (vacuous total must be null)");
}

// MC5: progressive disclosure: 3 rows show, 9 fold into one native <details> (closed), totals under it.
async function rowMC5(root) {
  const m = await loadMod(root);
  const { card } = show(m, readFix(root, "ok"));
  want(card.recent.length, 3, "3 recent");
  want(card.older.length, 9, "9 older");
  want(card.olderLabel, "Earlier 9 months", "older label");
  const html = (await renderView(root, card)).html;
  const iDet = html.indexOf("<details>");
  ok(iDet > 0 && !/<details[^>]*\bopen\b/.test(html), "one closed <details>");
  want(html.split("<details").length - 1, 1, "one details");
  want((html.slice(0, iDet).match(/<li /g) || []).length, 3, "3 li before details");
  const iEnd = html.indexOf("</details>");
  want((html.slice(iDet, iEnd).match(/<li /g) || []).length, 9, "9 li inside details");
  ok(html.indexOf(">Total ") > iEnd, "total after the fold");
}

// MC6: error states. 503 waiting / timezone, other 503 and network error keep the last good table for KEEP_FAILS (2) polls and drop it at the 3rd, 401 and 500 drop at once.
async function rowMC6(root) {
  const m = await loadMod(root);
  const http = (s, d) => m.mapMonthsCostHttp(s, d);
  want(http(503, "no energy snapshots yet").error, m.E_WAIT, "503 waiting");
  want(http(503, "timezone unavailable").error, m.E_TZ, "503 tz");
  want(http(503, "<img src=x>").error, "months cost unavailable (HTTP 503)", "503 other text never forwarded");
  want(http(404).error, m.E_OLD_API, "404 old API");
  want(JSON.stringify(http(401, "x")), '{"ok":false,"code":401}', "401 code only");
  const good = { ok: true, body: m.pickMonthsCost(readFix(root, "ok")) };
  const at = (mono) => ({ mono, wall: CLOCK.wall + mono });
  let s = m.stepMonthsCost(null, good, at(1000));
  want(m.buildMonthsCostCard(s, 1000).stateKey, "ok", "good");
  const w = m.buildMonthsCostCard(m.stepMonthsCost(s, http(503, "no energy snapshots yet"), at(2000)), 2000);
  want(w.stateKey, "waiting", "503 waiting drops data");
  const tz = m.buildMonthsCostCard(m.stepMonthsCost(s, http(503, "timezone unavailable"), at(2000)), 2000);
  want(tz.stateKey + "|" + tz.message, "error|" + m.E_TZ, "503 timezone is an error");
  let k = s;
  for (let i = 1; i <= 2; i++) {
    k = m.stepMonthsCost(k, i === 2 ? null : http(503, "busy"), at(1000 + i * 300000));
    const c = m.buildMonthsCostCard(k, 1000 + i * 300000);
    want(c.stateKey, "kept", "poll " + i + " keeps");
    ok(c.greyed && c.pill === "stale" && c.tone === "amber", "kept is greyed with a stale pill");
    ok(c.kept.includes("last good ") && c.kept.endsWith(i * 300 + " s ago"), "kept footer age: " + c.kept);
    want(c.recent.length, 3, "kept rows still shown");
  }
  k = m.stepMonthsCost(k, { ok: false, code: 0, error: m.E_UNREACH }, at(1000 + 900000));
  const dropped = m.buildMonthsCostCard(k, 1000 + 900000);
  ok(dropped.stateKey === "error" && dropped.message === m.E_UNREACH && dropped.lastGood && dropped.lastGood.startsWith("last good ") && dropped.lastGood.endsWith("(this browser)"), "3rd failure drops (900 s after the last good): " + dropped.stateKey);
  const f500 = m.buildMonthsCostCard(m.stepMonthsCost(s, http(500, "MAGNETO_API_TOKEN is not configured"), at(2000)), 2000);
  want(f500.stateKey + "|" + f500.message + "|" + f500.recent.length, "error|months cost unavailable (HTTP 500)|0", "N-4: a 500 drops at once, it is not kept");
  const f404 = m.buildMonthsCostCard(m.stepMonthsCost(s, http(404), at(2000)), 2000);
  want(f404.stateKey + "|" + f404.recent.length, "error|0", "a 404 drops at once");
  const net0 = m.buildMonthsCostCard(m.stepMonthsCost(null, null, at(1)), 1);
  want(net0.stateKey + "|" + net0.message, "error|" + m.E_UNREACH, "network error with no data");
  const u = m.buildMonthsCostCard(m.stepMonthsCost(s, http(401), at(5000)), 5000);
  want(u.stateKey + "|" + u.recent.length, "unauth|0", "401 drops at once");
  const tk = m.buildMonthsCostCard(m.stepMonthsCost(s, { ok: false, code: 0, kind: "token_unset" }, at(5000)), 5000);
  want(tk.stateKey + "|" + tk.message, "error|MAGNETO_API_TOKEN is not set", "token unset");
  const inj = m.buildMonthsCostCard(m.stepMonthsCost(null, { ok: false, code: 500, error: "<b>pwn</b> /etc/x" }, at(1)), 1);
  want(inj.message, m.E_UNREACH, "a proxy error text outside the fixed set is never shown");
  want(m.buildMonthsCostCard(m.createMonthsCostState(), 0).stateKey, "loading", "loading");
}

// MC7: stale by age (monotonic). Past STALE_MS without a fresh answer the table greys and the pill says stale.
async function rowMC7(root) {
  const m = await loadMod(root);
  const s = m.stepMonthsCost(null, { ok: true, body: m.pickMonthsCost(readFix(root, "ok")) }, CLOCK);
  want(m.buildMonthsCostCard(s, CLOCK.mono + m.STALE_MS).stateKey, "ok", "at the threshold: fresh");
  const c = m.buildMonthsCostCard(s, CLOCK.mono + m.STALE_MS + 1000);
  want(c.stateKey, "stale", "past the threshold: stale");
  ok(c.greyed && c.pill === "stale" && /^not refreshed for 901 s \u00b7 last good \d\d:\d\d:\d\d \(this browser\)$/.test(c.kept), "stale footer: " + c.kept);
  ok(c.footer.endsWith("as of 12:00 (API time)"), "N-5 footer labels the API clock: " + c.footer);
  want(c.recent.length, 3, "stale rows still shown");
}

// MC8: bad payloads are rejected (E_BAD / E_SCHEMA), so a wrong euro never renders.
async function rowMC8(root) {
  const m = await loadMod(root);
  const base = readFix(root, "mixed");
  const iP = base.months.findIndex((r) => r.total_eur !== null);
  const iU = base.months.findIndex((r) => r.status === "unknown");
  const cases = {
    "total != energy + power": (b) => { b.months[iP].total_eur = Math.round(b.months[iP].total_eur * 100 + 1) / 100; },
    "total != energy + power (totals kept consistent)": (b) => {
      b.months[iP].total_eur = Math.round(b.months[iP].total_eur * 100 + 1) / 100;
      b.totals.total_eur = Math.round(b.totals.total_eur * 100 + 1) / 100;
    },
    "EUR on an unknown month": (b) => { b.months[iU].total_eur = 0; },
    "null EUR on a priced month": (b) => { b.months[iP].energy_eur = null; },
    "3-decimal EUR": (b) => { b.months[iP].power_eur = b.months[iP].power_eur + 0.001; },
    "totals do not add up": (b) => { b.totals.total_eur = Math.round(b.totals.total_eur * 100 + 1) / 100; },
    "priced count": (b) => { b.totals.months_priced += 1; },
    "totals.energy_eur wrong (total_eur and power_eur right)": (b) => { b.totals.energy_eur = Math.round(b.totals.energy_eur * 100 + 1) / 100; },
    "totals.power_eur wrong (total_eur and energy_eur right)": (b) => { b.totals.power_eur = Math.round(b.totals.power_eur * 100 + 1) / 100; },
    "totals.kwh wrong (N-1)": (b) => { b.totals.kwh = 999999.9; },
    "totals.kwh off by one tenth (N-1)": (b) => { b.totals.kwh = Math.round(b.totals.kwh * 10 + 1) / 10; },
    "row kwh not a tenth (N-12)": (b) => { b.months[iP].kwh = b.months[iP].kwh + 0.1; b.totals.kwh = b.totals.kwh + 0.1; },
    "11 months": (b) => { b.months.pop(); },
    "month gap": (b) => { b.months[3].month = "2026-02"; },
    "vat included": (b) => { b.prices.vat_included = true; },
    "months_requested 13": (b) => { b.months_requested = 13; },
    "status text": (b) => { b.months[iP].status = "estimated"; },
    "negative EUR": (b) => { b.months[iP].energy_eur = -1; },
    "missing totals key": (b) => { delete b.totals.months_unpriced; },
    "in_progress in a past month": (b) => { b.months[iP].status = "in_progress"; },
  };
  for (const [what, f] of Object.entries(cases)) {
    const b = clone(base); f(b);
    want(m.normalizeMonthsCost(b).error, m.E_BAD, what);
  }
  const s2 = clone(base); s2.schema_version = 2;
  want(m.normalizeMonthsCost(s2).error, m.E_SCHEMA, "schema 2");
  want(m.normalizeMonthsCost(null).error, m.E_BAD, "null body");
  // N-13: a kWh that is not a whole tenth is rejected, even when integer tenths still match Wh / totals.
  // These are the ok.json values Teca used (row 291.1, wh 291052, totals.kwh 3137.2). The N-12 "wrong tenth" case above is unchanged.
  const okb = readFix(root, "ok");
  const iOk = okb.months.findIndex((r) => r.status === "ok" && r.kwh === 291.1);
  ok(iOk >= 0 && okb.totals.kwh === 3137.2 && okb.months[iOk].wh === 291052, "N-13 uses the ok.json 291.1 / 3137.2 row");
  const b14 = clone(okb); b14.months[iOk].kwh = 291.14;
  want(m.normalizeMonthsCost(b14).error, m.E_BAD, "row kwh 291.14 is not a whole tenth (N-13)");
  const t24 = clone(okb); t24.totals.kwh = 3137.24;
  want(m.normalizeMonthsCost(t24).error, m.E_BAD, "totals.kwh 3137.24 is not a whole tenth (N-13)");
  // N-15: the claim is "every accepted kwh rounds to a whole tenth (within 1e-6)", not "is a whole tenth". A near-tenth inside the
  // window is accepted and shown as 291.1 kWh. This positive row pins the tolerance direction (it kills sumK floor and an exact-match tolerance).
  const near = clone(okb); near.months[iOk].kwh = 291.09999992;
  const nn = m.normalizeMonthsCost(near);
  ok(nn.ok === true, "N-15 row kwh 291.09999992 (whole tenth within 1e-6) is accepted: " + (nn.error || "ok"));
  ok(m.normalizeMonthsCost(m.pickMonthsCost(near)).ok === true, "N-15 the picked near-tenth body is accepted too");
  const nrowK = nn.ok ? nn.view.rows.find((r) => r.month === near.months[iOk].month) : null;
  ok(nrowK && nrowK.kwh === 291.09999992, "N-15 the accepted row keeps the API value");
  const ncard = show(m, near).card;
  ok(ncard.recent.concat(ncard.older).find((r) => r.key === near.months[iOk].month).note.startsWith("291.1 kWh"), "N-15 the near-tenth row is shown as 291.1 kWh");
  const tnear = clone(okb); tnear.totals.kwh = 3137.20000008;
  ok(m.normalizeMonthsCost(tnear).ok === true, "N-15 totals.kwh 3137.20000008 (whole tenth within 1e-6) is accepted");
  // N-16: totals.kwh below zero is rejected (rows already reject kwh < 0). Only one priced row, with 0 kWh, so only totals.kwh differs.
  const zero = (totK) => {
    const b = clone(okb);
    b.months.forEach((r, k) => { if (r.total_eur !== null && k !== iOk) { r.status = "unknown"; r.reason = "missing snapshot"; r.wh = null; r.kwh = null; r.days_covered = null; r.energy_eur = null; r.power_eur = null; r.total_eur = null; } });
    const z = b.months[iOk]; z.wh = 0; z.kwh = 0; z.energy_eur = 0; z.total_eur = z.power_eur;
    const cnt = (s) => b.months.filter((x) => x.status === s).length;
    Object.assign(b.totals, { months_ok: cnt("ok"), months_partial: cnt("partial"), months_in_progress: cnt("in_progress"), months_pending: cnt("pending"), months_unknown: cnt("unknown"),
      months_priced: 1, months_unpriced: 11, kwh: totK, energy_eur: 0, power_eur: z.power_eur, total_eur: z.power_eur });
    return b;
  };
  ok(m.normalizeMonthsCost(zero(0)).ok === true, "N-16 control: one priced row of 0 kWh with totals.kwh 0 is accepted");
  ok(m.normalizeMonthsCost(zero(-0)).ok === true, "N-16 control: totals.kwh -0 is accepted");
  want(m.normalizeMonthsCost(zero(-1e-7)).error, m.E_BAD, "totals.kwh -1e-7 is rejected (it showed -0.0 kWh)");
  const c = m.buildMonthsCostCard(m.stepMonthsCost(null, { ok: true, body: (() => { const b = clone(base); b.months[iP].total_eur = 999; return b; })() }, CLOCK), 1000);
  want(c.stateKey + "|" + c.message, "error|" + m.E_BAD, "a bad body reaching the browser still renders no euro");
}

// MC9: pt-PT money text equals Intl.NumberFormat("pt-PT", EUR) (when the runtime has pt-PT data), tariff text.
async function rowMC9(root) {
  const m = await loadMod(root);
  const samples = [0, 1, 5, 99, 100, 5646, 99999, 123450, 999999, 1000000, 1234567, 99999999, 123456789];
  let fmt = null;
  try { fmt = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }); } catch { fmt = null; }
  const intlOk = fmt && fmt.resolvedOptions().locale.startsWith("pt");
  for (const c of samples) {
    const got = m.fmtEurCents(c);
    if (intlOk) want(got, fmt.format(c / 100), "Intl parity " + c);
    want(got, eur(c / 100), "reference " + c);
  }
  want(m.fmtEurCents(5646), "56,46" + NB + "\u20ac", "56,46 €");
  want(m.fmtEurCents(1234567), "12" + NB + "345,67" + NB + "\u20ac", "grouping from 5 digits");
  want(m.fmtEur(null), EM, "null -> em dash, not 0");
  want(m.fmtEur(0.001), EM, "3 decimals -> em dash");
  want(m.fmtRate(0.1638), "0,1638", "rate");
  want(m.fmtRate(0.2833), "0,2833", "rate day");
  console.log("  MC9 Intl pt-PT parity " + (intlOk ? "checked" : "SKIPPED (no pt-PT data in this runtime)"));
}

async function loadMagneto(root) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  let src = readText(root, "lib/magneto.ts");
  src = src.replace(/from "@\/lib\/([\w.-]+\.mjs)"/g, (_, f) => "from " + JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href));
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }, fileName: "magneto.ts" }).outputText;
  const tmp = path.join(root, "scripts", "_mc_magneto_" + crypto.randomBytes(4).toString("hex") + ".mjs");
  fs.writeFileSync(tmp, js);
  try { return await import(pathToFileURL(tmp).href); } finally { fs.rmSync(tmp, { force: true }); }
}

function fake(root) {
  const okBody = readFix(root, "ok");
  okBody.extra_secret_path = "/var/lib/magneto-api/x.db";
  const st = { mode: "ok", hits: [] };
  const server = http.createServer((req, res) => {
    st.hits.push({ method: req.method, url: req.url, auth: req.headers.authorization === "Bearer " + DUMMY });
    const send = (code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };
    if (req.method !== "GET" || req.url !== PATH_Q) return send(404, { detail: "Not Found" });
    if (req.headers.authorization !== "Bearer " + DUMMY) return send(401, { detail: "unauthorized" });
    if (st.mode === "ok") return send(200, okBody);
    if (st.mode === "wait") return send(503, { detail: "no energy snapshots yet" });
    if (st.mode === "tz") return send(503, { detail: "timezone unavailable" });
    if (st.mode === "503x") return send(503, { detail: "<script>x</script>" });
    if (st.mode === "500") return send(500, { detail: NAME + " is not configured" });
    if (st.mode === "garbage") return send(200, "{not json");
    if (st.mode === "reason" || st.mode === "reasonproto" || st.mode === "reasonok") {
      const b = readFix(root, "mixed");
      const i = b.months.findIndex((r) => r.status === "unknown");
      b.months[i].reason = st.mode === "reason" ? HOSTILE_REASON : st.mode === "reasonproto" ? "constructor" : "missing snapshot";
      return send(200, b);
    }
    if (st.mode === "badsum") { const b = clone(okBody); b.totals.total_eur = 1; return send(200, b); }
    return send(500, "{}");
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port, st }));
  });
}

// MC10: the REAL server fetcher (lib/magneto.ts, transpiled) against a 127.0.0.1 fake with a dummy token.
async function rowMC10(root) {
  const m = await loadMod(root);
  const f = await fake(root);
  const saved = { b: process.env.MAGNETO_API_BASE_URL, t: process.env.MAGNETO_API_TOKEN };
  try {
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + f.port;
    process.env.MAGNETO_API_TOKEN = DUMMY;
    ok(process.env.MAGNETO_API_BASE_URL.startsWith("http://127.0.0.1:"), "loopback only");
    const mag = await loadMagneto(root);
    ok(typeof mag.fetchMonthsCost === "function", "fetchMonthsCost missing");
    const r = await mag.fetchMonthsCost();
    ok(r.ok === true, "200 ok");
    ok(!("extra_secret_path" in r.body) && !("source" in r.body) && !("tz" in r.body), "proxy body holds the consumed keys only");
    ok(m.normalizeMonthsCost(r.body).ok === true, "proxy body renders");
    ok(!JSON.stringify(r).includes(DUMMY), "token not in the result");
    const modes = { wait: m.E_WAIT, tz: m.E_TZ, "503x": "months cost unavailable (HTTP 503)", "500": "months cost unavailable (HTTP 500)", garbage: m.E_BAD, badsum: m.E_BAD };
    for (const [mode, exp] of Object.entries(modes)) {
      f.st.mode = mode;
      const x = await mag.fetchMonthsCost();
      want(x.ok === false && x.error, exp, "mode " + mode);
    }
    // M-2: the raw reason text is replaced by the canonical text or null before it leaves the server.
    for (const mode of ["reason", "reasonproto", "reasonok"]) {
      f.st.mode = mode;
      const x = await mag.fetchMonthsCost();
      ok(x.ok === true, "mode " + mode + " is accepted");
      const wire = JSON.stringify(x);
      ok(!wire.includes("<img") && !wire.includes("/var/lib") && !wire.includes("onerror") && !wire.includes("constructor"), "mode " + mode + ": hostile reason text is not on the wire");
      const reasons = x.body.months.filter((r) => r.status === "unknown").map((r) => r.reason);
      ok(reasons.length > 0 && reasons.every((r) => r === null || r === "missing snapshot"), "mode " + mode + ": reasons are canonical or null: " + JSON.stringify(reasons));
      if (mode !== "reasonok") ok(x.body.months.filter((r) => r.status === "unknown").some((r) => r.reason === null), "mode " + mode + ": the hostile reason became null");
      ok(m.normalizeMonthsCost(x.body).ok === true, "mode " + mode + ": the picked body renders");
    }
    f.st.mode = "ok";
    process.env.MAGNETO_API_TOKEN = "dummy-v187-wrong";
    f.st.mode = "ok";
    want(JSON.stringify(await mag.fetchMonthsCost()), '{"ok":false,"code":401}', "401 code only");
    process.env.MAGNETO_API_TOKEN = "";
    want(JSON.stringify(await mag.fetchMonthsCost()), '{"ok":false,"code":0,"kind":"token_unset"}', "token unset");
    ok(f.st.hits.every((h) => h.method === "GET" && h.url === PATH_Q), "every request was GET " + PATH_Q);
    const closed = await new Promise((res) => { const s = http.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + closed;
    process.env.MAGNETO_API_TOKEN = DUMMY;
    const down = await mag.fetchMonthsCost();
    want(down.ok === false && down.error, m.E_UNREACH, "network error (closed loopback port)");
  } finally {
    if (saved.b === undefined) delete process.env.MAGNETO_API_BASE_URL; else process.env.MAGNETO_API_BASE_URL = saved.b;
    if (saved.t === undefined) delete process.env.MAGNETO_API_TOKEN; else process.env.MAGNETO_API_TOKEN = saved.t;
    await new Promise((res) => f.server.close(res));
  }
}

async function renderView(root, card) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const libUrl = (n) => pathToFileURL(path.join(root, "lib", n)).href;
  let src = readText(root, "app/months-cost-card.tsx").replace(/^"use client";\s*/, "");
  src = src.replace('from "@/lib/months-cost.mjs"', 'from "' + libUrl("months-cost.mjs") + '"').replace('from "@/lib/waiting.mjs"', 'from "' + libUrl("waiting.mjs") + '"');
  const js = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }, fileName: "months-cost-card.tsx" }).outputText;
  const tmp = path.join(root, "scripts", "_mc_ssr_" + crypto.randomBytes(4).toString("hex") + ".mjs");
  fs.writeFileSync(tmp, js);
  try {
    const mod = await import(pathToFileURL(tmp).href);
    return { html: renderToStaticMarkup(React.createElement(mod.MonthsCostCardView, { card })), loading: renderToStaticMarkup(React.createElement(mod.default)) };
  } finally { fs.rmSync(tmp, { force: true }); }
}

// MC11: the REAL card component rendered (react-dom/server) in every state: data-state, dashes, text-only output.
async function rowMC11(root) {
  const m = await loadMod(root);
  const at = (mono) => ({ mono, wall: CLOCK.wall + mono });
  const good = m.stepMonthsCost(null, { ok: true, body: m.pickMonthsCost(readFix(root, "pending")) }, at(1000));
  const states = {
    ok: m.buildMonthsCostCard(good, 1000),
    empty: show(m, readFix(root, "young")).card,
    kept: m.buildMonthsCostCard(m.stepMonthsCost(good, null, at(2000)), 2000),
    stale: m.buildMonthsCostCard(good, 1000 + m.STALE_MS + 1),
    waiting: m.buildMonthsCostCard(m.stepMonthsCost(null, m.mapMonthsCostHttp(503, "no energy snapshots yet"), at(1)), 1),
    error: m.buildMonthsCostCard(m.stepMonthsCost(null, m.mapMonthsCostHttp(503, "timezone unavailable"), at(1)), 1),
    unauth: m.buildMonthsCostCard(m.stepMonthsCost(null, m.mapMonthsCostHttp(401), at(1)), 1),
  };
  for (const [key, card] of Object.entries(states)) {
    const { html, loading } = await renderView(root, card);
    ok(html.includes('data-months-cost="1"') && html.includes('data-state="' + key + '"'), key + " data-state");
    ok(html.includes('<h2 id="months-cost-title"'), key + " title");
    ok(!/<script|<iframe|dangerously/i.test(html), key + " no raw html");
    ok(loading.includes('data-state="loading"'), "default export renders loading first");
    if (key === "ok") {
      ok(html.includes('data-status="pending"') && html.includes(">" + EM + "<"), "pending rows render a dash");
      ok(!/>0,00/.test(html), "no 0,00 cell");
    }
    if (key === "kept" || key === "stale") ok(html.includes('data-greyed="1"') && html.includes(">stale<"), key + " greyed + stale pill");
  }
}

// MC12: the controller: own 300 s chain, paused while hidden, card rebuilt on visible before the refetch lands, late replies dropped.
async function rowMC12(root) {
  const m = await loadMod(root);
  const body = { ok: true, body: m.pickMonthsCost(readFix(root, "ok")) };
  const timers = []; const cards = []; let mono = 1000; let hidden = false; const listeners = {};
  const doc = { get hidden() { return hidden; }, addEventListener: (e, f) => { listeners[e] = f; }, removeEventListener: (e) => { delete listeners[e]; } };
  let resolveSlow = null; let calls = 0;
  const ctrl = m.createMonthsCostController({
    fetchFn: async () => { calls++; if (calls === 3) return new Promise((r) => { resolveSlow = r; }); return body; },
    onCard: (c) => cards.push(c), doc,
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeoutFn: () => {},
    nowFn: () => ({ mono, wall: CLOCK.wall + mono }),
  });
  await ctrl.start();
  want(cards.length, 1, "first card on start");
  want(timers[timers.length - 1].ms, 300000, "own 300 s chain");
  mono += 300000; await timers[timers.length - 1].fn();
  want(calls, 2, "second poll after 300 s");
  hidden = true; listeners.visibilitychange();
  const nTimers = timers.length; mono += 2000000;
  hidden = false; listeners.visibilitychange();
  want(cards[cards.length - 1].stateKey, "stale", "visible: stale badge shown while the refetch is in flight (perceived latency)");
  want(calls, 3, "one refetch on visible");
  resolveSlow(body); await new Promise((r) => setTimeout(r, 0));
  want(cards[cards.length - 1].stateKey, "ok", "fresh after the refetch lands");
  ok(timers.length > nTimers, "chain rescheduled");
  ctrl.stop();
  ok(!listeners.visibilitychange, "stop removes the listener");
  const src = readText(root, "app/months-cost-card.tsx");
  ok(!/setInterval|magneto-refresh|process\.env/.test(src), "card: no 12 s tick, no env");
}

// MC13: wiring. Fixed upstream literal, GET-only proxy that reads nothing from the request, mount after the monthly kWh card.
async function rowMC13(root) {
  const mag = readText(root, "lib/magneto.ts");
  const route = readText(root, "app/api/months-cost/route.ts");
  readText(root, "months-cost-modules.d.ts");
  want(mag.split("export async function fetchMonthsCost(").length - 1, 1, "one fetcher");
  ok(mag.includes('const MONTHS_COST_PATH = "' + PATH_Q + '";'), "fixed upstream path");
  want(mag.split(UPSTREAM).length - 1, 2, "upstream path appears in the doc line and the literal only");
  const fn = mag.slice(mag.indexOf("export async function fetchMonthsCost("));
  ok(fn.includes("bearerFetch(MONTHS_COST_PATH)") && fn.includes("mapMonthsCostHttp(503, detail.detail)"), "fetcher shape");
  ok(!/res\.text\(|searchParams|request/.test(fn) && !/error:\s*(detail|String\(e|e\.message)/.test(fn), "no text forwarded");
  ok(/export async function GET\(\)/.test(route) && !/export async function (POST|PUT|PATCH|DELETE)\(/.test(route), "GET only");
  ok(!/request|searchParams|new URL|headers\(\)|cookies\(/.test(route.replace(/\/\*[\s\S]*?\*\//g, "")), "proxy reads nothing from the request");
  ok(route.includes('dynamic = "force-dynamic"') && route.includes("no-store"), "force-dynamic + no-store");
  const lib = readText(root, "lib/months-cost.mjs");
  ok(!/from\s+["'][^"']*magneto/.test(lib) && !lib.includes("process.env") && !lib.includes(UPSTREAM), "client lib: no server module, no env, no path");
  const page = readText(root, "app/page.tsx");
  want(page.split("<MonthsCostCard />").length - 1, 1, "one mount");
  ok(page.includes('import MonthsCostCard from "./months-cost-card"'), "import");
  const iM = page.indexOf("<MystiqueEnergyMonthsCard />"), iC = page.indexOf("<MonthsCostCard />"), iN = page.indexOf("<MidnightsCard />");
  const iS = page.indexOf('<MgGroup label="Sabretooth"');
  ok(iM >= 0 && iC > iM && iN > iC && iS > iN, "after the monthly kWh card, before midnights, in the Mystique group");
  ok(!/<MgGroup|<\/MgGroup>/.test(page.slice(iM, iC)), "no group boundary");
}

// MC14: CI steps and version.
async function rowMC14(root) {
  const ci = lines(readText(root, ".github/workflows/ci.yml")).map((l) => l.trim());
  const iPlain = ci.indexOf("- run: node scripts/check-months-cost.mjs");
  const iBuild = ci.indexOf("- run: npm run build");
  const iPost = ci.indexOf("- run: node scripts/check-months-cost.mjs --post-build");
  ok(iPlain >= 0 && iPlain < iBuild, "plain run before the build");
  ok(iPost > iBuild, "--post-build after the build");
  want(ci.filter((l) => l.includes("check-months-cost.mjs")).length, 2, "two steps");
  ok(ci.slice(iPost + 1, iPost + 4).some((l) => /^MAGNETO_API_TOKEN: dummy-[a-z0-9-]+$/.test(l)), "--post-build carries a dummy token");
  ok(ci.slice(iPost + 1, iPost + 4).some((l) => l === "MAGNETO_API_BASE_URL: http://127.0.0.1:8765"), "--post-build base is loopback");
  const pkg = JSON.parse(readText(root, "package.json"));
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(pkg.version, "0.23.0", "package.json");
  want(lock.version + "|" + lock.packages[""].version, "0.23.0|0.23.0", "lock");
  want(JSON.stringify(pkg.dependencies), '{"next":"^15.0.0","react":"^19.0.0","react-dom":"^19.0.0"}', "no new dependency");
  ok(fs.existsSync(path.join(root, "scripts/fake-magneto-api-v187.mjs")), "fake api present");
}

function walk(dir) {
  const out = []; if (!fs.existsSync(dir)) return out; const st = [dir];
  while (st.length) { const c = st.pop(); for (const e of fs.readdirSync(c, { withFileTypes: true })) { const p = path.join(c, e.name); if (e.isDirectory()) st.push(p); else if (e.isFile()) out.push(p); } }
  return out;
}
function scan(dir) {
  const r = { files: 0, withToken: 0, withLanIp: 0, withUpstreamPath: 0 };
  for (const f of walk(dir)) {
    const s = fs.readFileSync(f).toString("utf8"); r.files++;
    if (LEAK_TOKENS.some((t) => s.includes(t))) r.withToken++;
    if (s.includes(LAN_NEEDLE)) r.withLanIp++;
    if (s.includes(UPSTREAM)) r.withUpstreamPath++;
  }
  return r;
}
// MC15: --post-build: the browser bundle holds no dummy token, no LAN address, no upstream path; the server bundle no token.
async function rowMC15(root) {
  if (!POST_BUILD) { console.log("  MC15 leak-scan SKIPPED (plain run; --post-build scans .next)"); return; }
  const st = path.join(root, ".next", "static");
  ok(fs.existsSync(st) && fs.existsSync(path.join(root, ".next", "server")), "--post-build needs .next (run npm run build first)");
  const a = scan(st);
  console.log("  MC15 leak-scan RAN static: files=" + a.files + " withToken=" + a.withToken + " withLanIp=" + a.withLanIp + " withUpstreamPath=" + a.withUpstreamPath);
  ok(a.files > 0 && a.withToken === 0 && a.withLanIp === 0 && a.withUpstreamPath === 0, "static leak");
  const b = scan(path.join(root, ".next", "server"));
  console.log("  MC15 leak-scan RAN server: files=" + b.files + " withToken=" + b.withToken);
  ok(b.withToken === 0, "server bundle has a dummy token");
  ok(fs.existsSync(path.join(root, ".next", "server", "app", "api", "months-cost", "route.js")), "the build holds /api/months-cost");
}

const ROWS = { MC1: rowMC1, MC2: rowMC2, MC3: rowMC3, MC4: rowMC4, MC5: rowMC5, MC6: rowMC6, MC7: rowMC7, MC8: rowMC8, MC9: rowMC9, MC10: rowMC10, MC11: rowMC11, MC12: rowMC12, MC13: rowMC13, MC14: rowMC14, MC15: rowMC15 };
async function runRows(root, ids) {
  const failed = [], passed = [];
  for (const id of ids) {
    try { await ROWS[id](root); console.log(id + " PASS"); passed.push(id); }
    catch (e) { console.log(id + " FAIL " + ((e && e.message) ? e.message.split("\n")[0] : String(e)).split(DUMMY).join("[dummy]")); failed.push(id); }
  }
  return { failed, passed };
}
const rootArg = process.argv.find((a) => a.startsWith("--root="));
if (rootArg) {
  const dir = rootArg.slice("--root=".length);
  if (!path.isAbsolute(dir) || !fs.existsSync(path.join(dir, "package.json"))) { console.log("ROOT-LOAD STOP --root must be an absolute tree with package.json"); process.exit(1); }
  const { failed, passed } = await runRows(dir, BASE_ROWS);
  console.log("check-months-cost --root: " + failed.length + " FAIL, " + passed.length + " PASS of " + BASE_ROWS.length);
  process.exit(failed.length === BASE_ROWS.length ? 0 : 1);
}
const { failed, passed } = await runRows(rootHere, HEAD_ROWS);
console.log("check-months-cost: " + passed.length + "/" + HEAD_ROWS.length + " PASS");
process.exit(failed.length === 0 ? 0 : 1);
