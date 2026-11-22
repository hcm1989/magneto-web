#!/usr/bin/env node
/**
 * CI (v1.74): Mystique continuity session stats. Rows S1-S9.
 * --base is fail-on-main against CONT_SES_BASE (2ee61c14). A load problem prints
 * BASE-LOAD STOP and exits 1. It never prints BASE-FAIL OK.
 * No live host. No token. Git is spawned with an argument array and shell: false.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "node:module";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOT = " \u00b7 ";
const BASE_PINS = {
  "lib/continuity.mjs": "a468c60960ba80aa107ed001cbc16a53eab7473bb71da1feead38ae777ffbd21",
  "lib/errtext.mjs": "008ee4932ae1a2b6f883db6bf87a2d2a096e4f6a3466a7bd2b7a10bc636d2fc0",
};
const ROUTE_SHA = "acb2da0b11a46a13dedf10f38127688b308caef7a000a9a6e470182fac8446e7";
const OK_TEXT = "3 ended" + DOT + "min 41.2 s" + DOT + "median 10m 17s" + DOT + "max 30m 34s" + DOT + "last 10m 17s";
const ONE_TEXT = "1 ended" + DOT + "min 59.9 s" + DOT + "median 59.9 s" + DOT + "max 59.9 s" + DOT + "last 59.9 s";
const LEGACY_TEXT = "2 ended" + DOT + "min 2m 01s" + DOT + "median 6m 59s" + DOT + "max 7m 01s" + DOT + "last 6m 57s";
const FOOT_OPEN_1 = "2026-11-06T15:41:00+00:00" + DOT + "12" + DOT + "open 1";
const VAL_COLOR = "color:#e5e7eb";
const C_RED = "#f0a8a8";
const WAITING_GREY = "#6b7280";

const FMT_ROWS = [
  [0, "0 s"],
  [0.5, "0.5 s"],
  [41, "41 s"],
  [41.2, "41.2 s"],
  [59.9, "59.9 s"],
  [60, "1m 00s"],
  [61.3, "1m 01s"],
  [121, "2m 01s"],
  [617, "10m 17s"],
  [1834.6, "30m 34s"],
  [3599.9, "59m 59s"],
  [3600, "60m 00s"],
];

const LEGACY_DISPLAY = {
  ok: {
    coverage: "3600 / 3600 s" + DOT + "complete yes",
    disconnects: "2" + DOT + "100 s" + DOT + "receive holes",
    n1: "A link blip under the 15 s grace can still count as a disconnect (API N1).",
    apiSide: "1" + DOT + "20 s" + DOT + "API-side \u2014 not Mystique\u2019s fault",
    source: "magneto-api live receive of power_w",
    footer: "2026-11-06T15:41:00+00:00" + DOT + "12" + DOT + "open 1",
    sumNote: null,
    truncated: false,
    complete: true,
  },
  stale_tail: {
    coverage: "3600 / 3600 s" + DOT + "complete yes",
    disconnects: "2" + DOT + "40 s" + DOT + "receive holes",
    n1: "A link blip under the 15 s grace can still count as a disconnect (API N1).",
    apiSide: "1" + DOT + "20 s" + DOT + "API-side \u2014 not Mystique\u2019s fault",
    source: "magneto-api live receive of power_w",
    footer: "2026-11-06T15:41:00+00:00" + DOT + "12" + DOT + "open 0",
    sumNote: null,
    truncated: false,
    complete: true,
  },
  truncated: {
    coverage: "1800 / 3600 s" + DOT + "complete no" + DOT + "truncated" + DOT + "coverage_start 2026-11-06T15:11:00+00:00",
    disconnects: "1" + DOT + "80 s" + DOT + "receive holes",
    n1: "A link blip under the 15 s grace can still count as a disconnect (API N1).",
    apiSide: "1" + DOT + "20 s" + DOT + "API-side \u2014 not Mystique\u2019s fault",
    source: "magneto-api live receive of power_w",
    footer: "2026-11-06T15:41:00+00:00" + DOT + "12" + DOT + "open 1",
    sumNote: null,
    truncated: true,
    complete: false,
  },
};

class LoadStop extends Error {}

const J = (x) => JSON.stringify(x);
const want = (got, exp, what) => { if (got !== exp) throw new Error(`${what}: got ${J(got)} want ${J(exp)}`); };
const ok = (c, what) => { if (!c) throw new Error(what); };

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}
function sesBody(name) {
  return readJson(path.join("scripts", "fixtures", "continuity-sessions-bodies", name + ".json"));
}
function legacyBody(name) {
  return readJson(path.join("scripts", "fixtures", "continuity-bodies", name + ".json"));
}
function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function requireExport(mod, name) {
  const v = mod[name];
  const isFn = name === "fmtSessionS" || name === "normalizeSessions";
  if (isFn ? typeof v !== "function" : v === undefined) {
    throw new Error("new export missing: " + name);
  }
}

function rowS1(mod) {
  requireExport(mod, "SES_LABEL");
  requireExport(mod, "SES_NONE");
  requireExport(mod, "SES_BAD");
  requireExport(mod, "SES_NOTE");
  requireExport(mod, "fmtSessionS");
  requireExport(mod, "normalizeSessions");
  want(mod.SES_LABEL, "Sessions", "SES_LABEL");
  want(mod.SES_NONE, "none ended in this window", "SES_NONE");
  want(mod.SES_BAD, "session stats unavailable (bad payload)", "SES_BAD");
  want(mod.SES_NOTE, "Ended = closed by a receive disconnect inside this window; the open session (footer) and a run cut by an API-side gap or a stale tail are not counted.", "SES_NOTE");
}

function rowS2(mod) {
  requireExport(mod, "fmtSessionS");
  const seen = [];
  for (const [seconds, text] of FMT_ROWS) {
    const got = mod.fmtSessionS(seconds);
    want(got, text, "fmtSessionS(" + seconds + ")");
    seen.push(got);
  }
  for (const text of seen) {
    ok(!text.includes("<") && !text.includes(">") && !text.includes("e+") && !text.includes("e-") && !text.includes("NaN"), "fmtSessionS banned text: " + text);
  }
}

function shown(mod, body) {
  const view = mod.normalizeContinuity(body);
  const display = view && view.ok === true ? mod.continuityDisplay(view) : null;
  return { view, display };
}

function rowS3(mod) {
  requireExport(mod, "normalizeSessions");
  const { view, display } = shown(mod, sesBody("ok"));
  ok(view && view.ok === true, "ok fixture view");
  const wantSes = { state: "ok", complete: 3, min_s: 41.2, median_s: 617, max_s: 1834.6, last_s: 617 };
  want(JSON.stringify(view.sessions), JSON.stringify(wantSes), "sessions view");
  ok(display, "ok display");
  want(display.sessions, OK_TEXT, "ok sessions text");
  want(display.sessionsState, "ok", "sessionsState");
  ok(display.footer.endsWith("open 1"), "footer open 1");
}

function rowS4(mod) {
  requireExport(mod, "normalizeSessions");
  const zero = shown(mod, sesBody("zero"));
  ok(zero.view && zero.view.ok === true && zero.display, "zero view");
  want(zero.view.sessions.state, "none", "zero state");
  want(zero.display.sessions, mod.SES_NONE, "zero text");
  want(zero.display.sessionsState, "none", "zero sessionsState");
  ok(zero.display.footer.endsWith("open 1"), "zero footer open 1");
  const one = shown(mod, sesBody("one"));
  ok(one.display, "one display");
  want(one.display.sessions, ONE_TEXT, "one text");
  const stale = shown(mod, sesBody("stale"));
  ok(stale.display, "stale display");
  want(stale.display.sessions, OK_TEXT, "stale text");
  ok(stale.display.footer.endsWith("open 0"), "stale footer open 0");
}

function rowS5(mod) {
  requireExport(mod, "normalizeSessions");
  const happy = shown(mod, sesBody("ok"));
  ok(happy.display, "ok lines");
  const expectBad = (body, label) => {
    const { view, display } = shown(mod, body);
    ok(view && view.ok === true, label + " view.ok");
    ok(display, label + " display");
    want(display.sessionsState, "bad", label + " state");
    want(display.sessions, mod.SES_BAD, label + " text");
    want(display.sessionsNote, null, label + " note");
    want(display.coverage, happy.display.coverage, label + " coverage");
    want(display.disconnects, happy.display.disconnects, label + " disconnects");
    want(display.apiSide, happy.display.apiSide, label + " apiSide");
  };
  for (const name of ["nullmix", "missing", "order"]) expectBad(sesBody(name), name);
  const base = sesBody("ok");
  for (const complete of [2.5, -1, "3"]) {
    const b = clone(base);
    b.window.sessions.complete = complete;
    expectBad(b, "complete " + J(complete));
  }
  for (const last of [-1, "617", 1e-7, 617.05]) {
    const b = clone(base);
    b.window.sessions.last_s = last;
    expectBad(b, "last_s " + J(last));
  }
  const over = clone(base);
  over.window.sessions.max_s = 3600.2;
  expectBad(over, "max_s above covered_s");
  const zeroNum = clone(base);
  zeroNum.window.sessions = { complete: 0, open: 1, last_s: 5, min_s: null, median_s: null, max_s: null };
  expectBad(zeroNum, "complete 0 with last_s 5");
  const deleted = clone(base);
  delete deleted.window.sessions.complete;
  expectBad(deleted, "complete deleted");
}

function rowS6(mod) {
  for (const name of ["ok", "stale_tail", "truncated"]) {
    const { view, display } = shown(mod, legacyBody(name));
    ok(view && view.ok === true && display, name + " legacy view");
    const exp = LEGACY_DISPLAY[name];
    for (const key of Object.keys(exp)) want(display[key], exp[key], name + " " + key);
  }
  const schema = mod.normalizeContinuity(legacyBody("schema2"));
  want(schema.ok, false, "schema2 ok");
  want(schema.error, mod.E_SCHEMA, "schema2 error");
  ok(!("sessions" in schema), "schema2 has no sessions key");
}

function sessionsValueSpan(html) {
  const m = String(html).match(/<span\b[^>]*data-continuity-sessions="1"[^>]*>[\s\S]*?<\/span>/);
  if (!m) throw new Error("sessions value span missing");
  return m[0];
}

function sessionsRow(html) {
  const at = String(html).indexOf('data-continuity-sessions="1"');
  if (at < 0) throw new Error("sessions value span missing");
  const start = String(html).lastIndexOf("<div", at);
  const end = String(html).indexOf("</div>", at);
  if (start < 0 || end < 0) throw new Error("sessions row missing");
  return String(html).slice(start, end + "</div>".length);
}

/**
 * R-3: the waiting grey (#6b7280) is also the key span colour, so the red and
 * waiting-grey checks stay on the Sessions value span only, never the whole row.
 */
function assertValueColors(html, state) {
  const span = sessionsValueSpan(html);
  ok(span.includes(VAL_COLOR), "sessions value span carries " + VAL_COLOR + ": " + span.slice(0, 240));
  ok(!span.includes(C_RED), "sessions value span has C_RED");
  ok(!span.includes(WAITING_GREY), "sessions value span has the waiting grey");
  ok(span.includes('data-continuity-sessions-state="' + state + '"'), "sessions state " + state);
  const row = sessionsRow(html);
  ok(!row.includes('class="waiting"'), "sessions row has class waiting");
}

function orderOf(html) {
  const marks = [
    'data-continuity-coverage="1"',
    'data-continuity-disconnects="1"',
    'data-continuity-api-side="1"',
    'data-continuity-sessions="1"',
    'data-continuity-source="1"',
    'data-continuity-footer="1"',
  ];
  let pos = -1;
  for (const mark of marks) {
    const at = html.indexOf(mark);
    if (at < 0 || at <= pos) throw new Error("card order: " + mark);
    pos = at;
  }
}

async function renderOf(result) {
  const ReactMod = await import("react");
  const React = ReactMod.default || ReactMod;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const CardMod = await import(pathToFileURL(path.join(root, "app/mystique-continuity-card.tsx")).href);
  const Card = CardMod.default;
  return renderToStaticMarkup(React.createElement(Card, { initialResult: result }));
}

async function rowS7(mod) {
  const reg = register("./continuity-ts-hook.mjs", { parentURL: import.meta.url });
  if (reg && typeof reg.then === "function") await reg;
  const okView = mod.normalizeContinuity(sesBody("ok"));
  const okHtml = await renderOf(okView);
  ok(okHtml.includes('data-continuity-sessions="1"'), "ok sessions element");
  ok(okHtml.includes(OK_TEXT), "ok sessions text");
  ok(okHtml.includes('data-continuity-sessions-state="ok"'), "ok state");
  orderOf(okHtml);

  const zeroHtml = await renderOf(mod.normalizeContinuity(sesBody("zero")));
  ok(zeroHtml.includes(mod.SES_NONE), "zero text");
  ok(!zeroHtml.includes("data-continuity-error"), "zero has no error element");
  assertValueColors(zeroHtml, "none");

  const badHtml = await renderOf(mod.normalizeContinuity(sesBody("nullmix")));
  ok(badHtml.includes(mod.SES_BAD), "nullmix text");
  ok(!badHtml.includes("data-continuity-error"), "nullmix has no error element");
  assertValueColors(badHtml, "bad");

  const errors = [
    { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" },
    { ok: false, error: mod.E_BAD },
    { ok: false, error: mod.E_TIMEOUT },
    { ok: false, error: "no power_w history yet (FastAPI 503)" },
  ];
  for (const result of errors) {
    const html = await renderOf(result);
    ok(!html.includes("data-continuity-sessions"), "error result has a sessions row: " + result.error);
  }

  const legacyHtml = await renderOf(mod.normalizeContinuity(legacyBody("ok")));
  ok(legacyHtml.includes(LEGACY_TEXT), "legacy sessions text");
  if (legacyHtml.includes("121") || legacyHtml.includes("3660")) {
    throw new Error("check-continuity-card.mjs:116 (B2: 121 must not appear)");
  }
}

function rowS8() {
  const buf = fs.readFileSync(path.join(root, "app/api/continuity/route.ts"));
  const got = crypto.createHash("sha256").update(buf).digest("hex");
  want(got, ROUTE_SHA, "route.ts sha256");
}

function rowS9() {
  const ci = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
  ok(/- run: node scripts\/check-integrity-card\.mjs\n\s+- run: node scripts\/check-continuity-sessions\.mjs\n/.test(ci), "check-continuity-sessions.mjs comes right after check-integrity-card.mjs");
  ok(ci.includes("node scripts/check-continuity-sessions.mjs --base"), "--base step");
  ok(ci.includes("CONT_SES_BASE: 2ee61c140701e5ec561b71028bd6e14e3d25563d"), "CONT_SES_BASE pin");
  ok(/- run: node scripts\/check-energy-cost\.mjs\n\s+- run: node scripts\/check-continuity-card\.mjs\n/.test(ci), "check-continuity-card.mjs:238 order");
  ok(/- run: node scripts\/check-continuity-card\.mjs\n\s+- run: node scripts\/check-power-stats\.mjs\n/.test(ci), "check-power-stats.mjs:779 order");
}

function git(args) {
  return spawnSync("git", [
    "-c", "core.autocrlf=false",
    "-c", "core.eol=lf",
    "-c", "core.fsmonitor=false",
    "--no-optional-locks",
    "-C", root,
    ...args,
  ], { shell: false, encoding: "buffer" });
}

function gitExit(r) {
  return typeof r.status === "number" ? r.status : 1;
}

async function runBase() {
  const base = process.env.CONT_SES_BASE ?? "";
  if (!/^[0-9a-f]{40}$/.test(base)) {
    console.log("BASE-LOAD STOP CONT_SES_BASE is not 40 lowercase hex");
    return 1;
  }
  const base8 = base.slice(0, 8);
  let dir = null;
  try {
    const have = git(["cat-file", "-e", base + "^{commit}"]);
    if (gitExit(have) !== 0) {
      if (process.env.CONT_SES_NO_FETCH === "1") {
        throw new LoadStop("base " + base8 + " absent and CONT_SES_NO_FETCH=1 (no fetch)");
      }
      const fetched = git(["fetch", "--depth=1", "--no-tags", "origin", base]);
      if (gitExit(fetched) !== 0) throw new LoadStop("git fetch " + base8 + " exit " + gitExit(fetched));
      const again = git(["cat-file", "-e", base + "^{commit}"]);
      if (gitExit(again) !== 0) throw new LoadStop("base " + base8 + " absent after fetch");
    }
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "cont-ses-base-"));
    fs.mkdirSync(path.join(dir, "lib"), { recursive: true });
    for (const rel of Object.keys(BASE_PINS)) {
      const shownGit = git(["show", base + ":" + rel]);
      if (gitExit(shownGit) !== 0) throw new LoadStop("git show " + base8 + ":" + rel + " exit " + gitExit(shownGit));
      const buf = shownGit.stdout;
      if (!buf || buf.length === 0) throw new LoadStop(rel + " empty at " + base8);
      const got = crypto.createHash("sha256").update(buf).digest("hex");
      const pin = BASE_PINS[rel];
      if (got !== pin) throw new LoadStop(rel + " sha256 " + got.slice(0, 8) + " != pinned " + pin.slice(0, 8));
      fs.writeFileSync(path.join(dir, rel), buf);
    }
    console.log(
      "BASE-PIN OK lib/continuity.mjs " + BASE_PINS["lib/continuity.mjs"].slice(0, 8) +
      " lib/errtext.mjs " + BASE_PINS["lib/errtext.mjs"].slice(0, 8),
    );
    let mod;
    try {
      mod = await import(pathToFileURL(path.join(dir, "lib", "continuity.mjs")).href);
    } catch (e) {
      throw new LoadStop("import lib/continuity.mjs: " + (e && e.name ? e.name : "Error"));
    }
    try {
      if (typeof mod.normalizeContinuity !== "function" || typeof mod.continuityDisplay !== "function") {
        throw new Error("normalizeContinuity or continuityDisplay is not a function");
      }
      const view = mod.normalizeContinuity(legacyBody("ok"));
      if (!view || view.ok !== true) throw new Error("ok fixture is not ok");
      const display = mod.continuityDisplay(view);
      if (!display || display.footer !== FOOT_OPEN_1) throw new Error("footer");
    } catch (e) {
      throw new LoadStop("S0 base sanity failed (" + ((e && e.message) || "error") + ")");
    }
    console.log("BASE-SANITY PASS S0 normalizeContinuity ok and footer open 1");
    const rows = [
      ["S1", () => rowS1(mod)],
      ["S2", () => rowS2(mod)],
      ["S3", () => rowS3(mod)],
      ["S4", () => rowS4(mod)],
      ["S5", () => rowS5(mod)],
    ];
    let counted = 0;
    for (const [id, fn] of rows) {
      try {
        fn();
        console.log(id + " PASS");
      } catch (e) {
        const why = (e && e.message) || String(e);
        console.log(id + " FAIL " + why);
        if (/^new export missing: \S+$/.test(why)) counted += 1;
      }
    }
    if (counted !== 5) {
      throw new LoadStop("only " + counted + "/5 rows fail for a missing export on " + base8 + " (vacuous or wrong base)");
    }
    console.log("BASE-FAIL OK 5/5 rows fail on " + base8 + " (new exports missing)");
    return 0;
  } catch (e) {
    const why = e instanceof LoadStop ? e.message : ((e && e.name) || "Error");
    console.log("BASE-LOAD STOP " + why);
    return 1;
  } finally {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function test(id, fn) {
  try {
    await fn();
    console.log(id + " PASS");
    return true;
  } catch (e) {
    const why = (e && e.message) || String(e);
    console.log(id + " FAIL " + why);
    return false;
  }
}

if (process.argv.includes("--base")) {
  const code = await runBase();
  process.exit(code);
}

const mod = await import(pathToFileURL(path.join(root, "lib", "continuity.mjs")).href);
const results = [];
results.push(await test("S1", async () => rowS1(mod)));
results.push(await test("S2", async () => rowS2(mod)));
results.push(await test("S3", async () => rowS3(mod)));
results.push(await test("S4", async () => rowS4(mod)));
results.push(await test("S5", async () => rowS5(mod)));
results.push(await test("S6", async () => rowS6(mod)));
results.push(await test("S7", async () => rowS7(mod)));
results.push(await test("S8", async () => rowS8()));
results.push(await test("S9", async () => rowS9()));
const passed = results.filter(Boolean).length;
console.log("check-continuity-sessions: " + passed + "/9 PASS");
process.exit(passed === 9 ? 0 : 1);
