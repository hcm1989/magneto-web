#!/usr/bin/env node
/**
 * CI (v1.62): Mystique power-stats card. Pure checks, the §4.3 scheduler, and the
 * 127.0.0.1 fake (dummy-v162-not-a-token only). `--p5a` is the dummy-token leak scan.
 * No live Pi. No .env read.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "node:module";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const lib = (p) => pathToFileURL(path.join(root, "lib", p)).href;
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const J = (x) => JSON.stringify(x);
const TOKEN = "dummy-v162-not-a-token";
const PIN = "8e495f6f7a490c9e0cf2c606ee8a14ae11b8766b";
const PROHIBITED = /process\.env\.MAGNETO|NEXT_PUBLIC/;

const named = (name, msg = "x") => { const e = new Error(msg); e.name = name; return e; };
const timeoutErr = () => (typeof DOMException === "function" ? new DOMException("The operation was aborted due to timeout", "TimeoutError") : named("TimeoutError"));
const abortErr = () => (typeof DOMException === "function" ? new DOMException("aborted", "AbortError") : named("AbortError"));
const netErr = () => new TypeError("fetch failed");
const jsonErr = () => new SyntaxError("Unexpected token '<'");
const tokenErr = () => new Error("MAGNETO_API_TOKEN is not set");

async function test(id, body) {
  try {
    await body();
    console.log(`${id} PASS`);
    return true;
  } catch (e) {
    const why = e && e.code === "ERR_MODULE_NOT_FOUND" ? "module not found" : (e && e.message) || String(e);
    console.log(`${id} FAIL ${why}`);
    return false;
  }
}
const want = (got, exp, what) => { if (got !== exp) throw new Error(`${what}: got ${J(got)} want ${J(exp)}`); };
const ok = (c, what) => { if (!c) throw new Error(what); };

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    const st = fs.lstatSync(d);
    if (st.isSymbolicLink()) throw new Error("reparse point");
    for (const name of fs.readdirSync(d)) {
      const p = path.join(d, name);
      const c = fs.lstatSync(p);
      if (c.isSymbolicLink()) throw new Error("reparse point");
      if (c.isDirectory()) stack.push(p);
      else if (c.isFile()) out.push(p);
    }
  }
  return out;
}

function scanFiles(files, { token, prohibited }) {
  const needle = Buffer.from(TOKEN);
  let tokenHits = 0;
  let prohibitedHits = 0;
  for (const f of files) {
    const buf = fs.readFileSync(f);
    if (token && buf.includes(needle)) tokenHits += 1;
    if (prohibited && PROHIBITED.test(buf.toString("utf8"))) prohibitedHits += 1;
  }
  return { files: files.length, tokenFiles: tokenHits, prohibitedFiles: prohibitedHits };
}

function gitHead(cwd) {
  const r = spawnSync("git", ["rev-parse", "HEAD"], { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error("git rev-parse failed");
  return String(r.stdout || "").trim();
}

function p5aStop(msg) {
  const err = new Error(msg);
  err.p5aStop = true;
  throw err;
}

async function p5a() {
  let wt = null;
  let added = false;
  try {
    if (fs.existsSync(path.join(root, ".env")) || fs.existsSync(path.join(root, ".env.local"))) {
      p5aStop("P5a STOP env file in candidate");
    }
    const head = gitHead(root);
    if (!/^[0-9a-f]{40}$/.test(head)) p5aStop("P5a STOP head");
    const staticRoot = path.join(root, ".next", "static");
    const serverRoot = path.join(root, ".next", "server");
    const staticFiles = walkFiles(staticRoot);
    const serverFiles = walkFiles(serverRoot);
    if (staticFiles.length === 0 || serverFiles.length === 0) p5aStop("P5a STOP empty file list");
    const staticScan = scanFiles(staticFiles, { token: true, prohibited: true });
    const serverScan = scanFiles(serverFiles, { token: true, prohibited: false });
    console.log(`P5a static root=${staticRoot} files=${staticScan.files} head=${head} filesWithToken=${staticScan.tokenFiles} filesWithProhibited=${staticScan.prohibitedFiles}`);
    console.log(`P5a server root=${serverRoot} files=${serverScan.files} head=${head} filesWithToken=${serverScan.tokenFiles}`);
    if (staticScan.tokenFiles !== 0 || serverScan.tokenFiles !== 0) p5aStop("P5a STOP token file");

    const pin = process.env.P5A_BASE || PIN;
    const have = spawnSync("git", ["cat-file", "-e", `${pin}^{commit}`], { cwd: root });
    if (have.status !== 0) {
      const fetch = spawnSync("git", ["fetch", "--depth=1", "origin", pin], { cwd: root, stdio: "inherit" });
      if (fetch.status !== 0) p5aStop("P5a STOP cannot fetch base");
    }
    wt = path.join(os.tmpdir(), `magneto-v162-base-${process.pid}`);
    fs.rmSync(wt, { recursive: true, force: true });
    const add = spawnSync("git", ["worktree", "add", "--detach", wt, pin], { cwd: root, encoding: "utf8" });
    if (add.status !== 0) p5aStop("P5a STOP worktree");
    added = true;
    if (fs.existsSync(path.join(wt, ".env")) || fs.existsSync(path.join(wt, ".env.local"))) {
      p5aStop("P5a STOP env file in base worktree");
    }
    const baseHead = gitHead(wt);
    if (baseHead !== pin) p5aStop("P5a STOP base head");
    const ci = spawnSync("npm", ["ci"], { cwd: wt, stdio: "inherit" });
    if (ci.status !== 0) p5aStop("P5a STOP base npm ci");
    const build = spawnSync("npm", ["run", "build"], {
      cwd: wt,
      stdio: "inherit",
      env: {
        ...process.env,
        MAGNETO_API_BASE_URL: "http://127.0.0.1:8765",
        MAGNETO_API_TOKEN: TOKEN,
      },
    });
    if (build.status !== 0) p5aStop("P5a STOP base build");
    const baseStatic = walkFiles(path.join(wt, ".next", "static"));
    if (baseStatic.length === 0) p5aStop("P5a STOP empty baseline file list");
    const baseScan = scanFiles(baseStatic, { token: false, prohibited: true });
    console.log(`P5a baseline-static root=${path.join(wt, ".next", "static")} files=${baseScan.files} head=${baseHead} filesWithProhibited=${baseScan.prohibitedFiles}`);
    if (staticScan.prohibitedFiles > baseScan.prohibitedFiles) p5aStop("P5a STOP new prohibited file");
    console.log(`P5a PASS staticTokenFiles=0 serverTokenFiles=0 prohibitedFiles=${staticScan.prohibitedFiles} baselineProhibitedFiles=${baseScan.prohibitedFiles} head=${head}`);
    return 0;
  } catch (e) {
    console.log(e && e.p5aStop ? e.message : "P5a STOP");
    return 1;
  } finally {
    if (added && wt) spawnSync("git", ["worktree", "remove", "--force", wt], { cwd: root });
  }
}

if (process.argv.includes("--p5a")) {
  process.exit(await p5a());
}

const E = await import(lib("power-stats.mjs"));
const fakeMod = await import(pathToFileURL(path.join(root, "scripts/fake-magneto-api-v162.mjs")).href);
const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";
const WAITING = "no power_w history yet (FastAPI 503)";

function tagged(windowS, watts) {
  const raw = fakeMod.powerStatsBody("ok", windowS);
  raw.last.w = watts;
  const view = E.normalizePowerStats(raw, windowS);
  if (!view.ok) throw new Error("tagged body did not normalise");
  return view;
}

function clock() {
  let t = 0;
  let seq = 1;
  const items = [];
  return {
    now: () => t,
    setTimeout(fn, ms) {
      const h = { id: seq++, fn, due: t + ms, cleared: false };
      items.push(h);
      return h;
    },
    clearTimeout(h) {
      if (h) h.cleared = true;
    },
    advance(ms) {
      const target = t + ms;
      for (;;) {
        const due = items.filter((h) => !h.cleared && h.due <= target).sort((a, b) => a.due - b.due || a.id - b.id);
        if (!due.length) break;
        const h = due[0];
        t = h.due;
        h.cleared = true;
        h.fn();
      }
      t = target;
    },
  };
}

function harness(over = {}) {
  const ck = clock();
  const calls = [];
  const views = [];
  const env = { hidden: false, onLine: true, windowS: 3600, ...over };
  let sched;
  sched = E.createPowerStatsScheduler({
    hidden: () => env.hidden,
    onLine: () => env.onLine,
    now: () => ck.now(),
    getWindow: () => env.windowS,
    setWindow: (n) => { env.windowS = n; },
    setView: (v) => { views.push(v); },
    fetch: (url, init) => {
      if (!sched || sched.fetchVia !== "tryStart") throw new Error("fetch outside tryStart");
      if (sched.fetchFrom !== "requestLoad" && sched.fetchFrom !== "settle") throw new Error(`tryStart from ${sched.fetchFrom}`);
      let resolve;
      let reject;
      const p = new Promise((res, rej) => { resolve = res; reject = rej; });
      const rec = { url, signal: init.signal, resolve, reject, aborted: false };
      if (init.signal) init.signal.addEventListener("abort", () => { rec.aborted = true; });
      calls.push(rec);
      if (sched.live > 1) throw new Error(`pending overflow live=${sched.live}`);
      return p;
    },
    setTimeout: ck.setTimeout,
    clearTimeout: ck.clearTimeout,
  });
  async function flush() {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  }
  function fulfill(rec, body) {
    rec.resolve({ ok: true, status: 200, json: async () => body });
  }
  return { sched, env, calls, views, ck, flush, fulfill };
}

function lastData(views) {
  for (let i = views.length - 1; i >= 0; i--) if (views[i].kind === "data") return views[i];
  return null;
}

const results = [];

results.push(await test("N1 happy", async () => {
  const raw = fakeMod.powerStatsBody("ok", 3600);
  const apiKeys = ["api_mqtt", "as_of", "as_of_t", "coverage", "last", "persistence", "samples", "schema_version", "source", "topic", "w", "window_s"];
  want(J(Object.keys(raw).sort()), J(apiKeys), "body keys");
  want(J(Object.keys(raw.coverage).sort()), J(["first_t", "largest_gap_s", "last_t", "span_s"]), "coverage keys");
  want(J(Object.keys(raw.w).sort()), J(["max", "max_t", "mean", "median", "min", "min_t", "p95"]), "w keys");
  want(J(Object.keys(raw.last).sort()), J(["age_s", "live", "t", "w"]), "last keys");
  want(J(Object.keys(raw.api_mqtt).sort()), J(["down_for_s", "link"]), "api_mqtt keys");
  want(J(Object.keys(raw.persistence).sort()), J(["restored_samples_included", "ring_persist_capable"]), "persistence keys");
  want(raw.source, fakeMod.SOURCE, "source constant");
  want(raw.topic, fakeMod.TOPIC, "topic constant");
  want(raw.persistence.restored_samples_included, true, "restored is true");
  raw.unused = { nope: 1 };
  const view = E.normalizePowerStats(raw, 3600);
  ok(view.ok === true, "happy");
  want(view.schema_version, 1, "schema");
  want(view.samples, 4, "samples");
  want(view.window_s, 3600, "window");
  want(view.last.live, true, "live");
  want(view.persistence.restored_samples_included, true, "restored");
  ok(!("unused" in view) && !("extra_ignored" in view), "extra fields dropped");
  const lines = E.powerStatsLines(view);
  ok(lines && lines.caption === E.CAPTION, "caption");
  ok(lines.topic === E.TOPIC_FRESH, "fresh topic");
  want(view.source, fakeMod.SOURCE, "normalised source");
  want(view.topic, fakeMod.TOPIC, "normalised topic");
  ok(lines.footer.includes(fakeMod.SOURCE), "source footer");
  ok(!lines.link, "up link has no LINK row");
  ok(lines.coverage.includes("4 samples") && lines.coverage.includes("largest gap"), "coverage");
}));

results.push(await test("N2 missing wrong type nulls", async () => {
  want(E.normalizePowerStats(null, 3600).error, E.E_BAD, "null body");
  want(E.normalizePowerStats(undefined, 3600).error, E.E_BAD, "missing body");
  want(E.normalizePowerStats([], 3600).error, E.E_BAD, "array");
  const raw = fakeMod.powerStatsBody("ok", 3600);
  delete raw.coverage;
  want(E.normalizePowerStats(raw, 3600).error, E.E_BAD, "missing coverage");
  const typed = fakeMod.powerStatsBody("ok", 3600);
  typed.samples = "4";
  want(E.normalizePowerStats(typed, 3600).error, E.E_BAD, "samples string");
  const live = fakeMod.powerStatsBody("ok", 3600);
  live.last.live = "true";
  want(E.normalizePowerStats(live, 3600).error, E.E_BAD, "live string");
  const gap = fakeMod.powerStatsBody("ok", 3600);
  gap.coverage.largest_gap_s = null;
  want(E.normalizePowerStats(gap, 3600).error, E.E_BAD, "null gap when n>1");
  const inf = fakeMod.powerStatsBody("ok", 3600);
  inf.w.mean = Infinity;
  want(E.normalizePowerStats(inf, 3600).error, E.E_BAD, "non-finite mean");
  const nan = fakeMod.powerStatsBody("ok", 3600);
  nan.as_of_t = NaN;
  want(E.normalizePowerStats(nan, 3600).error, E.E_BAD, "NaN as_of_t");
}));

results.push(await test("N3 schema", async () => {
  for (const v of [0, 2, "1", null]) {
    const raw = fakeMod.powerStatsBody("schema2", 3600);
    raw.schema_version = v;
    raw.w.mean = 424242.5;
    const view = E.normalizePowerStats(raw, 3600);
    want(view.ok, false, `schema ${J(v)} not ok`);
    want(view.error, E.E_SCHEMA, `schema ${J(v)}`);
    ok(!("w" in view) && !("samples" in view), "schema error has no numbers object");
    ok(!J(view).includes("424242.5"), "schema error JSON has no watts");
    want(E.powerStatsLines(view), null, "schema display empty");
  }
}));

results.push(await test("N4 invariants and window", async () => {
  const hi = fakeMod.powerStatsBody("ok", 3600);
  hi.w.min = 3000;
  want(E.normalizePowerStats(hi, 3600).error, E.E_BAD, "min above median");
  const p95 = fakeMod.powerStatsBody("ok", 3600);
  p95.w.p95 = 99999;
  want(E.normalizePowerStats(p95, 3600).error, E.E_BAD, "p95 above max");
  const mean = fakeMod.powerStatsBody("ok", 3600);
  mean.w.mean = -1;
  want(E.normalizePowerStats(mean, 3600).error, E.E_BAD, "mean below min");
  const span = fakeMod.powerStatsBody("ok", 3600);
  span.coverage.first_t = span.coverage.last_t + 1;
  want(E.normalizePowerStats(span, 3600).error, E.E_BAD, "first_t after last_t");
  const mismatch = fakeMod.powerStatsBody("ok", 3600);
  want(E.normalizePowerStats(mismatch, 900).error, E.E_BAD, "window mismatch");
  const lo = fakeMod.powerStatsBody("ok", 59);
  lo.window_s = 59;
  want(E.normalizePowerStats(lo, 59).error, E.E_BAD, "window 59");
  const up = fakeMod.powerStatsBody("ok", 3600);
  up.api_mqtt = { link: "up", down_for_s: 3 };
  want(E.normalizePowerStats(up, 3600).error, E.E_BAD, "up with down_for_s");
  const down = fakeMod.powerStatsBody("down", 3600);
  down.api_mqtt = { link: "down", down_for_s: null };
  want(E.normalizePowerStats(down, 3600).error, E.E_BAD, "down with null down_for_s");
  const link = fakeMod.powerStatsBody("ok", 3600);
  link.api_mqtt = { link: "sideways", down_for_s: null };
  want(E.normalizePowerStats(link, 3600).error, E.E_BAD, "bad link");
}));

results.push(await test("N5 restored singleton link", async () => {
  const live = E.normalizePowerStats(fakeMod.powerStatsBody("restored-live", 900), 900);
  ok(live.ok && live.last.live === true && live.persistence.restored_samples_included === true, "restored live");
  want(E.powerStatsLines(live).topic, E.TOPIC_FRESH, "live topic");
  const dead = E.normalizePowerStats(fakeMod.powerStatsBody("restored-notlive", 900), 900);
  ok(dead.ok && dead.last.live === false && dead.persistence.restored_samples_included === true, "restored not live");
  want(E.powerStatsLines(dead).topic, E.TOPIC_STALE, "not-live topic");
  ok(E.powerStatsLines(live).caption === E.powerStatsLines(dead).caption, "caption does not depend on live");
  const one = E.normalizePowerStats(fakeMod.powerStatsBody("single", 3600), 3600);
  ok(one.ok && one.samples === 1 && one.coverage.largest_gap_s === null, "singleton");
  ok(E.powerStatsLines(one).coverage.includes("largest gap \u2014 s"), "singleton dash");
  const gapNum = fakeMod.powerStatsBody("single", 3600);
  gapNum.coverage.largest_gap_s = 0;
  want(E.normalizePowerStats(gapNum, 3600).error, E.E_BAD, "singleton with a gap");
  const down = E.normalizePowerStats(fakeMod.powerStatsBody("down", 3600), 3600);
  ok(down.ok && down.api_mqtt.link === "down" && down.api_mqtt.down_for_s === 12.5, "link down");
  const lines = E.powerStatsLines(down);
  ok(lines.link && lines.link.includes("API\u21c4MQTT down") && lines.link.includes("API-side"), "link row");
  ok(lines.topic === E.TOPIC_STALE, "down is not the topic row");
}));

results.push(await test("N6 map catch parse", async () => {
  want(E.mapPowerStatsHttp(401).error, UNAUTH, "401");
  want(E.mapPowerStatsHttp(422).error, "power stats unavailable (HTTP 422)", "422");
  want(E.mapPowerStatsHttp(500).error, "power stats unavailable (HTTP 500)", "500");
  want(E.mapPowerStatsHttp(503, "no power_w history yet").error, WAITING, "503 exact");
  want(E.mapPowerStatsHttp(503, "something else").error, "power stats unavailable (HTTP 503)", "503 other");
  want(E.mapPowerStatsHttp(503, "no power_w history yet ").error, "power stats unavailable (HTTP 503)", "503 near-miss");
  ok(!Object.prototype.hasOwnProperty.call(E.mapPowerStatsHttp(504), "stale"), "504 map has no stale");
  ok(!Object.prototype.hasOwnProperty.call(E.mapPowerStatsHttp(503, "no power_w history yet"), "stale"), "503 map has no stale");
  want(E.catchPowerStats(timeoutErr(), false), E.E_TIMEOUT, "timeout");
  want(E.catchPowerStats(timeoutErr(), true), E.E_TIMEOUT, "timeout wins over responded");
  want(E.catchPowerStats(abortErr(), false), E.E_TIMEOUT, "abort is the timeout class");
  want(E.catchPowerStats(new TypeError("Cannot read properties of undefined"), true), E.E_BAD, "responded TypeError");
  want(E.catchPowerStats(jsonErr(), true), E.E_BAD, "responded SyntaxError");
  want(E.catchPowerStats(tokenErr(), true), E.E_BAD, "responded before TOKEN_UNSET");
  want(E.catchPowerStats(tokenErr(), false), TOKEN_UNSET, "TOKEN_UNSET");
  want(E.catchPowerStats(new Error(TOKEN_UNSET + " planted"), false), E.E_UNREACH, "TOKEN_UNSET is equality");
  want(E.catchPowerStats(netErr(), false), E.E_UNREACH, "unreachable");
  want(E.catchPowerStats("x", false), E.E_UNREACH, "non-Error");
  want(E.catchPowerStats(jsonErr(), false), E.E_UNREACH, "SyntaxError without a response");
  const planted = new Error(`error sending request for url (http://192.0.2.1:8000/x): Bearer ${TOKEN}`);
  const t = E.catchPowerStats(planted, false);
  ok(!/192\.0\.2\.1|Bearer|dummy-v162/.test(t), "catch leaked");
  want(E.parseWindowS([]), 3600, "missing");
  want(E.parseWindowS(["3600"]), 3600, "3600");
  want(E.parseWindowS(["900"]), 900, "900");
  want(E.parseWindowS(["60"]), 60, "60");
  want(E.parseWindowS(["59"]), null, "59");
  want(E.parseWindowS(["3601"]), null, "3601");
  want(E.parseWindowS(["60.5"]), null, "non-integer");
  want(E.parseWindowS(["abc"]), null, "text");
  want(E.parseWindowS(["7", "3600"]), null, "repeated");
  want(E.parseWindowS("3600"), null, "not an array");
  want(E.POWER_STATS_POLL_MS, 30000, "poll 30 s");
  want(E.POWER_STATS_FRESH_MS, 60000, "fresh 60 s");
}));

results.push(await test("N7 formats and rail", async () => {
  want(E.formatWatts(12.34), "12.3", "watts");
  want(E.formatWatts(-1.26), "\u22121.3", "negative watts");
  want(E.formatWatts(0), "0.0", "zero watts");
  want(E.formatWatts(Infinity), null, "non-finite watts");
  const huge = E.formatWatts(1e21);
  ok(huge && huge.length > 4 && !huge.includes("999"), "no clipping");
  want(E.formatSeconds(12.34), "12.3 s", "seconds 1 dp");
  want(E.formatSeconds(60), "1m 0s", "60");
  want(E.formatSeconds(90.5), "1m 30.5s", "90.5");
  want(E.formatSeconds(125), "2m 5s", "125");
  const epoch = 1762603200;
  const shown = E.formatLocalTime(epoch);
  ok(/^\d{2}:\d{2}:\d{2}$/.test(shown), "HH:MM:SS");
  const d = new Date(epoch * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  want(shown, `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`, "local clock");
  const railOk = (min, max, xs) => {
    const r = E.railPositions(min, max, xs);
    if (r.kind === "omit") return;
    ok(r.positions.length > 0, "rail has a tick");
    for (const p of r.positions) ok(Number.isFinite(p) && p >= 0 && p <= 100, `pos ${p}`);
  };
  railOk(-Number.MAX_VALUE, Number.MAX_VALUE, [-Number.MAX_VALUE, 0, Number.MAX_VALUE]);
  const opp = E.railPositions(-Number.MAX_VALUE, Number.MAX_VALUE, [0]);
  want(opp.kind, "ticks", "opposite signs scale");
  want(opp.positions[0], 50, "zero sits in the middle of ±MAX");
  const same = E.railPositions(Number.MAX_VALUE, Number.MAX_VALUE, [Number.MAX_VALUE]);
  want(same.kind, "center", "same-sign MAX is one tick");
  want(E.railPositions(-Number.MAX_VALUE, -Number.MAX_VALUE).kind, "center", "both negative MAX");
  want(E.railPositions(5, 5).kind, "center", "equal min max");
  want(E.railPositions(0, 0).kind, "center", "zero");
  want(E.railPositions(0, 0).positions[0], 50, "centred");
  railOk(Number.MIN_VALUE, Number.MIN_VALUE);
  railOk(-Number.MIN_VALUE, Number.MIN_VALUE, [-Number.MIN_VALUE, 0, Number.MIN_VALUE]);
  railOk(0, Number.MIN_VALUE, [0, Number.MIN_VALUE]);
  railOk(-1e-320, 1e-320, [-1e-320, 0, 1e-320]);
  want(E.railPositions(0, 1, [Infinity]).kind, "omit", "non-finite position omits");
  const lines = E.powerStatsLines(E.normalizePowerStats(fakeMod.powerStatsBody("extreme", 3600), 3600));
  ok(lines && lines.range.includes("\u2212") && lines.latest, "extreme text still shown");
}));

results.push(await test("S1 rapid toggles and delayed abort", async () => {
  const h = harness({ windowS: 900 });
  h.sched.mount();
  await h.flush();
  want(h.calls.length, 1, "first fetch");
  ok(h.calls[0].url.endsWith("window_s=900"), "url 900");
  h.sched.changeWindow(3600);
  h.sched.changeWindow(900);
  want(h.calls.length, 1, "successor waits for the old finally");
  ok(h.calls[0].aborted, "abort fired");
  ok(h.sched.pending != null, "pending stays with the aborted request");
  ok(h.sched.maxLive <= 1 && h.sched.live <= 1, "one pending during the burst");
  h.fulfill(h.calls[0], tagged(900, 111));
  await h.flush();
  want(h.calls.length, 2, "successor starts after finally");
  ok(h.calls[1].url.endsWith("window_s=900"), "successor is the latest window");
  ok(!lastData(h.views) || lastData(h.views).data.last.w !== 111, "old success discarded");
  ok(h.views.every((v) => v.kind !== "data" || v.data.last.w !== 111), "111 never applied");
  h.fulfill(h.calls[1], tagged(900, 222));
  await h.flush();
  want(lastData(h.views).data.last.w, 222, "current gen applied");
  ok(h.sched.maxLive <= 1, "pending never exceeded 1");
}));

results.push(await test("S2 out-of-order success and error", async () => {
  const h = harness({ windowS: 900 });
  h.sched.mount();
  await h.flush();
  h.sched.changeWindow(3600);
  want(h.calls.length, 1, "3600 waits");
  h.fulfill(h.calls[0], tagged(900, 111));
  await h.flush();
  want(h.calls.length, 2, "3600 starts after the 900 finally");
  ok(h.calls[1].url.endsWith("window_s=3600"), "second url");
  ok(h.views.every((v) => v.kind !== "data"), "success of the old gen not applied");
  h.sched.changeWindow(900);
  want(h.calls.length, 2, "900 waits for the 3600 finally");
  h.fulfill(h.calls[1], { ok: false, error: "power stats unavailable (HTTP 500)" });
  await h.flush();
  want(h.calls.length, 3, "successor after the error finally");
  ok(h.calls[2].url.endsWith("window_s=900"), "third url");
  ok(h.views.every((v) => v.kind !== "error"), "obsolete error not applied");
  ok(h.sched.timer == null, "obsolete settle armed no timer");
  h.fulfill(h.calls[2], tagged(900, 333));
  await h.flush();
  want(lastData(h.views).data.last.w, 333, "only the current gen");
  ok(h.sched.maxLive <= 1, "one pending");
}));

results.push(await test("S3 hide offline unmount gates", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  h.fulfill(h.calls[0], tagged(3600, 10));
  await h.flush();
  ok(lastData(h.views), "have numbers");
  h.sched.requestLoad();
  await h.flush();
  want(h.calls.length, 2, "second demand");
  h.sched.onHidden();
  ok(h.calls[1].aborted, "hide aborts");
  h.fulfill(h.calls[1], tagged(3600, 77));
  await h.flush();
  ok(h.views.every((v) => v.kind !== "data" || v.data.last.w !== 77), "hidden result discarded");
  want(h.views[h.views.length - 1].kind, "refreshing", "refreshing after hide");
  h.sched.onVisible();
  await h.flush();
  want(h.calls.length, 3, "show fetches once");
  want(h.views[h.views.length - 1].kind, "refreshing", "refreshing on show");
  h.sched.onOffline();
  ok(h.calls[2].aborted, "offline aborts");
  h.calls[2].reject(abortErr());
  await h.flush();
  want(h.views[h.views.length - 1].kind, "refreshing", "offline clears numbers");
  ok(h.views.every((v) => v.kind !== "error"), "aborted settle is obsolete");

  const u = harness();
  u.sched.mount();
  await u.flush();
  const before = u.views.length;
  u.sched.unmount();
  want(u.views.length, before, "unmount does not setState");
  ok(u.sched.timer == null, "timer cleared");
  u.calls[0].reject(abortErr());
  await u.flush();
  want(u.views.length, before, "settle after unmount does not setState");
  u.ck.advance(120000);
  want(u.calls.length, 1, "no fetch after unmount");
}));

results.push(await test("S4 wanted coalescing and eligibility", async () => {
  const h = harness({ hidden: true, onLine: true });
  h.sched.mount();
  h.sched.requestLoad();
  h.sched.requestLoad();
  h.sched.requestLoad();
  await h.flush();
  want(h.calls.length, 0, "ineligible requestLoad fetches 0");
  ok(h.sched.wanted, "demands coalesce onto wanted");
  h.env.hidden = false;
  h.sched.onVisible();
  await h.flush();
  want(h.calls.length, 1, "eligibility starts exactly one fetch");
  h.sched.requestLoad();
  h.sched.requestLoad();
  await h.flush();
  want(h.calls.length, 1, "in-flight requestLoad does not start another");
  ok(h.sched.wanted, "latest demand kept");
  h.fulfill(h.calls[0], tagged(3600, 5));
  await h.flush();
  want(h.calls.length, 2, "wanted drains as one successor");
  ok(h.sched.maxLive <= 1, "one pending");
}));

results.push(await test("S5 cross-state gate", async () => {
  const h = harness({ hidden: true, onLine: false });
  h.sched.mount();
  h.env.onLine = true;
  h.sched.onOnline();
  want(h.calls.length, 0, "online while hidden");
  h.env.onLine = false;
  h.env.hidden = false;
  h.sched.onVisible();
  want(h.calls.length, 0, "visible while offline");
  h.env.hidden = false;
  h.env.onLine = true;
  ok(h.sched.pending == null, "idle");
  h.sched.onOnline();
  await h.flush();
  want(h.calls.length, 1, "full eligibility fetches exactly once");
  ok(h.sched.fetchFrom === "requestLoad" || h.calls.length === 1, "reached via requestLoad");
}));

results.push(await test("S6 no refetch loop and two poll cycles", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  h.fulfill(h.calls[0], tagged(3600, 1));
  await h.flush();
  want(h.calls.length, 1, "settle with wanted false fetches 0");
  ok(h.sched.timer != null, "current settle armed the poll");
  h.ck.advance(29999);
  want(h.calls.length, 1, "poll has not fired");
  h.ck.advance(1);
  await h.flush();
  want(h.calls.length, 2, "30 s timer fires one fetch");
  ok(h.sched.timer == null, "handle consumed on fire");
  h.ck.advance(30000);
  want(h.calls.length, 2, "no second poll before this settle");
  h.fulfill(h.calls[1], tagged(3600, 2));
  await h.flush();
  ok(h.sched.timer != null, "current settle re-armed");
  h.ck.advance(30000);
  await h.flush();
  want(h.calls.length, 3, "two successive poll cycles add exactly 2 fetches");
}));

results.push(await test("S7 obsolete settle and 60 s warning", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  h.sched.onHidden();
  h.fulfill(h.calls[0], tagged(3600, 9));
  await h.flush();
  ok(h.sched.timer == null, "obsolete settle arms no timer");
  ok(h.views.every((v) => v.kind !== "data"), "obsolete settle applies no data");
  h.ck.advance(60000);
  want(h.calls.length, 1, "no timer, no fetch");

  const w = harness();
  w.sched.mount();
  await w.flush();
  w.fulfill(w.calls[0], tagged(3600, 4));
  await w.flush();
  ok(lastData(w.views) && lastData(w.views).dim === false, "fresh snapshot is not dim");
  w.ck.advance(30000);
  await w.flush();
  want(w.calls.length, 2, "poll started");
  w.ck.advance(30000);
  const stale = w.views[w.views.length - 1];
  want(stale.kind, "data", "numbers stay");
  want(stale.dim, true, "numbers dim");
  want(stale.staleNote, E.STALE_NOTE, "monotonic note");
  w.fulfill(w.calls[1], tagged(3600, 8));
  await w.flush();
  want(lastData(w.views).dim, false, "newer accept clears the note");
  want(lastData(w.views).staleNote, null, "note cleared");
}));

results.push(await test("S8 fetch spy", async () => {
  const h = harness();
  h.sched.mount();
  h.sched.onHidden();
  h.sched.onVisible();
  h.sched.onOffline();
  h.sched.onOnline();
  h.sched.requestLoad();
  await h.flush();
  ok(h.calls.length >= 1, "at least the mount fetch");
  ok(h.sched.maxLive <= 1, "spy saw at most one live fetch");
  const card = read("app/mystique-power-stats-card.tsx");
  const fetches = card.match(/fetch\(/g) || [];
  want(fetches.length, 1, "card has a single fetch, the scheduler callback");
  ok(card.includes("useRef(0)") && card.includes("onGen"), "gen counter is a useRef");
  ok(card.includes('addEventListener("visibilitychange"') && card.includes('addEventListener("online"') && card.includes('addEventListener("offline"'), "listeners");
  ok(card.includes("sched.unmount()"), "unmount cleanup");
}));

results.push(await test("F1 fake API and server fetch", async () => {
  const unknown = spawnSync(process.execPath, [path.join(root, "scripts/fake-magneto-api-v162.mjs")], {
    env: { ...process.env, FAKE_MODE: "nope" },
    encoding: "utf8",
  });
  want(unknown.status, 2, "unknown mode exits 2");
  ok(!/Bearer /.test(unknown.stdout || ""), "unknown mode does not print a token");

  const server = await fakeMod.listenFake("ok");
  try {
    const addr = server.address();
    want(addr.address, "127.0.0.1", "loopback");
    want(addr.port, 8765, "port");
    const headers = { Authorization: `Bearer ${TOKEN}` };
    const good = await fetch("http://127.0.0.1:8765/telemetry/mystique/power/stats?window_s=900", { headers });
    want(good.status, 200, "ok status");
    const body = await good.json();
    want(body.window_s, 900, "echo window");
    want(E.normalizePowerStats(body, 900).ok, true, "ok body normalises");
    const anon = await fetch("http://127.0.0.1:8765/telemetry/mystique/power/stats");
    want(anon.status, 401, "missing token is 401");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  const reg = register("./continuity-ts-hook.mjs", { parentURL: import.meta.url });
  if (reg && typeof reg.then === "function") await reg;
  process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:8765";
  process.env.MAGNETO_API_TOKEN = TOKEN;
  if (!String(process.env.MAGNETO_API_BASE_URL).startsWith("http://127.0.0.1:")) throw new Error("base is not loopback");
  const { fetchMystiquePowerStats } = await import(pathToFileURL(path.join(root, "lib/magneto.ts")).href);
  const ReactMod = await import("react");
  const React = ReactMod.default || ReactMod;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const CardMod = await import(pathToFileURL(path.join(root, "app/mystique-power-stats-card.tsx")).href);
  const Card = CardMod.default;

  const modes = ["ok", "restored-live", "restored-notlive", "single", "down", "503", "401", "422", "schema2", "bad", "extreme"];
  // Failure text only. Categories are fixed labels; res.error itself is never printed.
  function f1ErrorCategory(error) {
    if (error === E.E_TIMEOUT) return "timeout";
    if (error === E.E_BAD) return "bad-payload";
    if (error === E.E_UNREACH) return "unreachable";
    if (error === E.E_SCHEMA) return "schema";
    if (error === TOKEN_UNSET) return "token-unset";
    if (error === UNAUTH) return "unauth";
    if (error === WAITING) return "waiting-503";
    if (typeof error === "string") {
      const m = /^power stats unavailable \(HTTP ([1-5][0-9]{2})\)$/.exec(error);
      if (m) {
        const n = Number(m[1]);
        if (Number.isInteger(n) && n >= 100 && n <= 599 && String(n) === m[1]) return "http-" + String(n);
      }
    }
    return "unknown";
  }
  for (const mode of modes) {
    const srv = await fakeMod.listenFake(mode);
    try {
      const res = await fetchMystiquePowerStats(3600);
      if (mode === "503") {
        want(res.ok, false, "503");
        want(res.error, WAITING, "503 text");
        ok(!Object.prototype.hasOwnProperty.call(res, "stale"), "503 no stale");
      } else if (mode === "401") {
        want(res.error, UNAUTH, "401");
      } else if (mode === "422") {
        want(res.error, "power stats unavailable (HTTP 422)", "422");
      } else if (mode === "schema2") {
        want(res.error, E.E_SCHEMA, "schema2");
        ok(!J(res).includes("424242.5"), "schema2 numbers dropped");
      } else if (mode === "bad") {
        want(res.error, E.E_BAD, "bad");
      } else {
        ok(res.ok === true, `${mode} ok ${f1ErrorCategory(res && res.error)}`);
        if (mode === "restored-live") want(res.last.live, true, "live");
        if (mode === "restored-notlive") want(res.last.live, false, "not live");
        if (mode === "single") want(res.coverage.largest_gap_s, null, "single gap");
        if (mode === "down") want(res.api_mqtt.link, "down", "down");
      }
      const html = renderToStaticMarkup(React.createElement(Card, {
        initialView: res.ok ? { kind: "data", data: res, dim: false, staleNote: null } : { kind: "error", error: res.error },
      }));
      ok(html.includes(E.CAPTION), `${mode} caption`);
      if (res.ok) {
        ok(html.includes("data-power-stats-latest"), `${mode} numbers`);
        if (mode === "down") ok(html.includes("data-power-stats-link"), "link row rendered");
        if (mode === "restored-notlive") ok(html.includes(E.TOPIC_STALE), "not-live topic rendered");
        if (mode === "restored-live") ok(html.includes(E.TOPIC_FRESH), "live topic rendered");
      } else {
        ok(!html.includes("data-power-stats-latest"), `${mode} has no numbers`);
        ok(html.includes(res.error), `${mode} error text`);
        if (mode === "503") ok(html.includes('class="waiting"') && html.includes("#6b7280"), "503 grey");
      }
    } finally {
      await new Promise((resolve) => srv.close(resolve));
    }
  }
}));

results.push(await test("W1 wiring", async () => {
  const page = read("app/page.tsx");
  const card = read("app/mystique-power-stats-card.tsx");
  const route = read("app/api/power-stats/route.ts");
  const mag = read("lib/magneto.ts");
  const src = read("lib/power-stats.mjs");
  const ci = read(".github/workflows/ci.yml");
  ok(JSON.parse(read("package.json") || "{}").version === "0.13.0", "package 0.13.0");
  for (const [name, text] of [["card", card], ["route", route], ["lib", src]]) {
    ok(text.length > 0, `${name} missing`);
    ok(!/innerHTML|dangerouslySetInnerHTML/.test(text), `${name} has an HTML sink`);
    ok(!text.includes(TOKEN), `${name} has the dummy token`);
    ok(!/return e\.message/.test(text), `${name} returns e.message`);
  }
  ok(!/@\/lib\/magneto/.test(card), "client card does not import magneto");
  ok(card.includes("POWER_STATS_POLL_MS") === false, "card uses the scheduler's period, not a second timer constant");
  ok(!/setInterval|magneto-refresh/.test(card), "card does not use the 12 s tick");
  const iFn = mag.indexOf("export async function fetchMystiquePowerStats");
  const jFn = mag.indexOf("\nexport ", iFn + 10);
  const fn = iFn < 0 ? "" : mag.slice(iFn, jFn < 0 ? mag.length : jFn);
  ok(fn.includes("/telemetry/mystique/power/stats?window_s="), "upstream path");
  ok(fn.includes("mapPowerStatsHttp") && fn.includes("catchPowerStats") && fn.includes("normalizePowerStats"), "fetch uses the mappers");
  ok(!fn.includes(TOKEN) && !/return e\.message/.test(fn), "fetch has no token and no raw message");
  ok(!/\bstale\s*:/.test(fn), "fetch does not set stale");
  const i400 = route.indexOf("status: 400");
  const iFetch = route.indexOf("fetchMystiquePowerStats(");
  ok(i400 > 0 && iFetch > i400, "proxy 400 returns before Magneto");
  ok(route.includes('getAll("window_s")') && route.includes('httpText("power stats", 400)') && route.includes("no-store"), "400 body and no-store");
  const iCont = page.indexOf("<MystiqueContinuityCard />");
  const iCard = page.indexOf("<MystiquePowerStatsCard />");
  const iVolt = page.indexOf("<h2 style={label}>Mystique voltage</h2>");
  ok(iCont > 0 && /^<MystiqueContinuityCard \/>\r?\n\s*<MystiquePowerStatsCard \/>/.test(page.slice(iCont)), "mount line is the next line after continuity");
  ok(iVolt > iCard, "card stays before voltage");
  ok(page.indexOf('<MgGroup label="Mystique"') < iCard && page.indexOf('<MgGroup label="Sabretooth"') > iCard, "card stays in the Mystique group");
  ok(/- run: node scripts\/check-continuity-card\.mjs\n\s+- run: node scripts\/check-power-stats\.mjs\n/.test(ci), "CI runs the check after continuity");
  ok(ci.includes("node scripts/check-power-stats.mjs --p5a"), "CI runs the dummy-token leak scan");
  ok(ci.includes("MAGNETO_API_TOKEN: dummy-v162-not-a-token"), "CI build uses the dummy token");
  ok(read("README.md").includes("/telemetry/mystique/power/stats"), "README row");
}));

const failed = results.filter((r) => !r).length;
console.log(`check-power-stats: ${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
