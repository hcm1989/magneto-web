#!/usr/bin/env node
/**
 * CI (v1.65): Mystique monthly energy card. Pure checks, the scheduler, and the
 * 127.0.0.1 fake (dummy-v165-not-a-token only). `--p5a` builds a temp worktree of
 * HEAD and the fce392b baseline. No live Pi. No .env read.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "node:module";
let lexFn = null;
async function lex(src, opts) {
  if (!lexFn) {
    const mod = await import("./check-no-raw-html.mjs");
    lexFn = mod.lex;
  }
  return lexFn(src, opts);
}

let hookReady = null;
function ensureHook() {
  if (!hookReady) hookReady = registerTsHook();
  return hookReady;
}

async function registerTsHook() {
  const file = path.join(os.tmpdir(), `magneto-v165-hook-${process.pid}.mjs`);
  const source = `import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const root = ${JSON.stringify(root)};
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");
function candidate(abs) {
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return abs;
  for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
    const next = abs + ext;
    if (fs.existsSync(next) && fs.statSync(next).isFile()) return next;
  }
  return abs;
}
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const abs = candidate(path.join(root, specifier.slice(2)));
    return nextResolve(pathToFileURL(abs).href, context);
  }
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url.endsWith(".ts") || url.endsWith(".tsx")) {
    const filename = fileURLToPath(url);
    const text = fs.readFileSync(filename, "utf8");
    const jsx = url.endsWith(".tsx");
    const out = ts.transpileModule(text, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: jsx ? ts.JsxEmit.ReactJSX : ts.JsxEmit.Preserve,
      },
      fileName: filename,
    }).outputText;
    return { format: "module", source: out, shortCircuit: true };
  }
  return nextLoad(url, context);
}
`;
  fs.writeFileSync(file, source);
  const reg = register(pathToFileURL(file).href, { parentURL: import.meta.url });
  if (reg && typeof reg.then === "function") await reg;
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const lib = (p) => pathToFileURL(path.join(root, "lib", p)).href;
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const J = (x) => JSON.stringify(x);
const TOKEN = "dummy-v165-not-a-token";
const BASE = "fce392b91a2354cc4cc65bb3ea207f5d4d55542d";
const PROHIBITED = /process\.env\.MAGNETO|NEXT_PUBLIC/;
const BODY_DIR = path.join(root, "scripts/fixtures/energy-months-bodies");
const PINS = {
  ok: ["14c1afb53fd49805a56fe311790c6efc6529b7d2f5c5e6a8b64fd6bc07e5cdda", 4514],
  partial: ["306435aebfbaf1a3ffa81b134fd5f381a35efb27ef88e3525d11883af0b5c78e", 4521],
  missing: ["96185a11ffb1a9cf6e5c0a336b3956f1e54793cc8ca6218aef91daa9c2811027", 4399],
  decreased: ["ec8ae68822f76d2753a7850485c4ef4789d1a1fd50438f684334df663e8004dc", 4533],
  pending: ["df8db1651863b47e4382e3314616ea5c7813ff86210e5df2a43a129de5a5159d", 4291],
  "cur-missing": ["2969ba0751d14186868da284e7f4cd9c2df74b9d91ca9039d2ac79661d19d244", 4319],
  "first-after-snap": ["75d58e47c1eac921dca475ade49d006054a927f97a41cba730a969705bb57627", 4509],
  "whole-kwh": ["83ba9999769fbd1c067c1bd0e40fe4e53cd826697abf49a43611fbe7592fd9ab", 4514],
  "today-missing": ["5b1a388a7103d247d8992b56f3975873e12386016c8e508578d418d6913c5b57", 4514],
  dst: ["14c1afb53fd49805a56fe311790c6efc6529b7d2f5c5e6a8b64fd6bc07e5cdda", 4514],
  young: ["1deefb33db1b6b8ca6f12ebd7ae4bbdb1fb1094df42f155a15564771490861c5", 3136],
  len13: ["17f7346ec2e9a66d910f8edb6b73f3e48dca6eede44e03ae4fc5eda4324aff9e", 4855],
};

const named = (name, msg = "x") => { const e = new Error(msg); e.name = name; return e; };
const timeoutErr = () => (typeof DOMException === "function" ? new DOMException("The operation was aborted due to timeout", "TimeoutError") : named("TimeoutError"));
const abortErr = () => (typeof DOMException === "function" ? new DOMException("aborted", "AbortError") : named("AbortError"));
const netErr = () => new TypeError("fetch failed");
const jsonErr = () => new SyntaxError("Unexpected token '<'");
const tokenErr = () => new Error("MAGNETO_API_TOKEN is not set");

function missingModule(e) {
  return !!e && (e.code === "ERR_MODULE_NOT_FOUND" || (e.cause && e.cause.code === "ERR_MODULE_NOT_FOUND"));
}

async function test(id, body) {
  try {
    await body();
    console.log(`${id} PASS`);
    return true;
  } catch (e) {
    const blob = `${e && e.message} ${e && e.cause && e.cause.message}`;
    const why = missingModule(e) && /energy-months\.mjs/.test(blob) ? "module not found" : (e && e.message) || String(e);
    console.log(`${id} FAIL ${why}`);
    return false;
  }
}
const want = (got, exp, what) => { if (got !== exp) throw new Error(`${what}: got ${J(got)} want ${J(exp)}`); };
const ok = (c, what) => { if (!c) throw new Error(what || "not ok"); };

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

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
  if (r.status !== 0) throw new Error(`git rev-parse failed ${spawnWhy(r)}`);
  return String(r.stdout || "").trim();
}

/** A depth-1 CI checkout has the PR head only. The byte compare still needs the baseline blob. */
function ensureCommit(sha) {
  const have = spawnSync("git", ["cat-file", "-e", `${sha}^{commit}`], { cwd: root });
  if (have.status === 0) return;
  const fetch = spawnSync("git", ["fetch", "--depth=1", "origin", sha], { cwd: root, encoding: "utf8" });
  if (fetch.status !== 0) throw new Error(`cannot fetch ${sha}`);
}

function p5aStop(msg) {
  const err = new Error(msg);
  err.p5aStop = true;
  throw err;
}

function buildWorktree(dir, rev, onAdded) {
  fs.rmSync(dir, { recursive: true, force: true });
  const add = spawnSync("git", ["worktree", "add", "--detach", dir, rev], { cwd: root, encoding: "utf8" });
  if (add.status !== 0) p5aStop(`P5a STOP worktree ${rev}`);
  onAdded();
  if (fs.existsSync(path.join(dir, ".env")) || fs.existsSync(path.join(dir, ".env.local"))) {
    p5aStop("P5a STOP env file");
  }
  const head = gitHead(dir);
  return head;
}

/**
 * Windows: npm is npm.cmd. A bare "npm" without a shell is ENOENT on every Node version (an
 * explicit .cmd is EINVAL since CVE-2024-27980). win32 runs a fixed command string through
 * cmd.exe: no args array (no DEP0190), nothing interpolated. Other platforms keep the plain spawn.
 */
const NPM_WIN = { ci: "npm ci", build: "npm run build" };
function runNpm(step, dir, env) {
  if (process.platform === "win32") {
    if (fs.readdirSync(dir).some((n) => /^npm(\.|$)/i.test(n))) p5aStop("P5a STOP npm shim in worktree");
    return spawnSync(NPM_WIN[step], { cwd: dir, stdio: "inherit", env, shell: true });
  }
  return spawnSync("npm", step === "ci" ? ["ci"] : ["run", "build"], { cwd: dir, stdio: "inherit", env });
}

function spawnWhy(r) {
  return `error=${(r.error && r.error.code) || "none"} status=${r.status} signal=${r.signal}`;
}

function npmCiAndBuild(dir) {
  const ci = runNpm("ci", dir, process.env);
  if (ci.status !== 0) p5aStop(`P5a STOP npm ci ${spawnWhy(ci)}`);
  const build = runNpm("build", dir, {
    ...process.env,
    MAGNETO_API_BASE_URL: "http://127.0.0.1:8765",
    MAGNETO_API_TOKEN: TOKEN,
  });
  if (build.status !== 0) p5aStop(`P5a STOP build ${spawnWhy(build)}`);
}

async function p5a() {
  let cand = null;
  let base = null;
  let candAdded = false;
  let baseAdded = false;
  try {
    const head = gitHead(root);
    if (!/^[0-9a-f]{40}$/.test(head)) p5aStop("P5a STOP head");
    cand = path.join(os.tmpdir(), `magneto-v165-cand-${process.pid}`);
    const candHead = buildWorktree(cand, head, () => { candAdded = true; });
    if (candHead !== head) p5aStop("P5a STOP worktree head");
    npmCiAndBuild(cand);
    const staticFiles = walkFiles(path.join(cand, ".next", "static"));
    const serverFiles = walkFiles(path.join(cand, ".next", "server"));
    if (staticFiles.length === 0 || serverFiles.length === 0) p5aStop("P5a STOP empty file list");
    const staticScan = scanFiles(staticFiles, { token: true, prohibited: true });
    const serverScan = scanFiles(serverFiles, { token: true, prohibited: false });
    console.log(`P5a static root=${path.join(cand, ".next", "static")} files=${staticScan.files} head=${head} worktreeHead=${candHead} filesWithToken=${staticScan.tokenFiles} filesWithProhibited=${staticScan.prohibitedFiles}`);
    console.log(`P5a server root=${path.join(cand, ".next", "server")} files=${serverScan.files} head=${head} worktreeHead=${candHead} filesWithToken=${serverScan.tokenFiles}`);
    if (staticScan.tokenFiles !== 0 || serverScan.tokenFiles !== 0) p5aStop("P5a STOP token file");

    const pin = process.env.P5A_BASE || BASE;
    if (!/^[0-9a-f]{40}$/.test(pin)) p5aStop("P5a STOP base pin");
    const have = spawnSync("git", ["cat-file", "-e", `${pin}^{commit}`], { cwd: root });
    if (have.status !== 0) {
      const fetch = spawnSync("git", ["fetch", "--depth=1", "origin", pin], { cwd: root, stdio: "inherit" });
      if (fetch.status !== 0) p5aStop("P5a STOP cannot fetch base");
    }
    base = path.join(os.tmpdir(), `magneto-v165-base-${process.pid}`);
    const baseHead = buildWorktree(base, pin, () => { baseAdded = true; });
    if (baseHead !== pin) p5aStop("P5a STOP base head");
    npmCiAndBuild(base);
    const baseStatic = walkFiles(path.join(base, ".next", "static"));
    if (baseStatic.length === 0) p5aStop("P5a STOP empty baseline file list");
    const baseScan = scanFiles(baseStatic, { token: false, prohibited: true });
    console.log(`P5a baseline-static root=${path.join(base, ".next", "static")} files=${baseScan.files} head=${baseHead} filesWithProhibited=${baseScan.prohibitedFiles}`);
    if (staticScan.prohibitedFiles > baseScan.prohibitedFiles) p5aStop("P5a STOP new prohibited file");
    console.log(`P5a PASS staticTokenFiles=0 serverTokenFiles=0 prohibitedFiles=${staticScan.prohibitedFiles} baselineProhibitedFiles=${baseScan.prohibitedFiles} head=${head} worktreeHead=${candHead}`);
    return 0;
  } catch (e) {
    console.log(e && e.p5aStop ? e.message : `P5a STOP unexpected ${(e && (e.code || e.name)) || "error"}: ${String(e && e.message).split(TOKEN).join("<dummy>")}`);
    return 1;
  } finally {
    if (candAdded && cand) spawnSync("git", ["worktree", "remove", "--force", cand], { cwd: root });
    if (baseAdded && base) spawnSync("git", ["worktree", "remove", "--force", base], { cwd: root });
  }
}

if (process.argv.includes("--p5a")) {
  process.exit(await p5a());
}

let E = null;
let importErr = null;
try {
  E = await import(lib("energy-months.mjs"));
} catch (e) {
  importErr = e;
}
function needLib() {
  if (importErr) throw importErr;
  return E;
}

function bodyBytes(name) {
  return fs.readFileSync(path.join(BODY_DIR, `${name}.json`));
}
function bodyJson(name) {
  return JSON.parse(bodyBytes(name).toString("utf8"));
}

const RAW_RE = /error sending request|error decoding|expected value|reqwest|serde|https?:\/\/| fetch failed:| JSON:| connect timeout$/i;
const WEB_RAW_RE = /fetch failed|Failed to fetch|Unexpected token|is not valid JSON/;
const rawText = (s) => typeof s !== "string" || RAW_RE.test(s) || WEB_RAW_RE.test(s);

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

function harness() {
  const libE = needLib();
  const ck = clock();
  const calls = [];
  const views = [];
  const env = { hidden: false, onLine: true };
  let sched;
  sched = libE.createEnergyMonthsScheduler({
    hidden: () => env.hidden,
    onLine: () => env.onLine,
    now: () => ck.now(),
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
  return { sched, env, calls, views, ck, flush, fulfill, libE };
}

function okView() {
  const view = needLib().normalizeEnergyMonths(bodyJson("ok"), 12);
  if (!view.ok) throw new Error("ok fixture did not normalise");
  return view;
}

function lastData(views) {
  for (let i = views.length - 1; i >= 0; i--) if (views[i].kind === "data") return views[i];
  return null;
}

function stripComments(src) {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "'" || c === '"') {
      const q = c;
      let j = i + 1;
      while (j < src.length && src[j] !== q) {
        if (src[j] === "\\") j += 2;
        else j += 1;
      }
      out += src.slice(i, Math.min(src.length, j + 1));
      i = j + 1;
      continue;
    }
    if (c === "`") {
      out += c;
      i += 1;
      while (i < src.length) {
        if (src[i] === "\\") { out += src.slice(i, i + 2); i += 2; continue; }
        if (src[i] === "`") { out += "`"; i += 1; break; }
        out += src[i];
        i += 1;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") { out += " "; i += 1; }
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const j = src.indexOf("*/", i + 2);
      if (j < 0) throw new Error("unterminated comment");
      out += src.slice(i, j + 2).replace(/[^\n]/g, " ");
      i = j + 2;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

const results = [];

results.push(await test("N0 pinned bodies", async () => {
  ok(fs.existsSync(BODY_DIR), "fixture dir missing");
  const jsons = fs.readdirSync(BODY_DIR).filter((n) => n.endsWith(".json")).sort();
  const names = Object.keys(PINS).sort();
  want(J(jsons), J(names.map((n) => `${n}.json`)), "json names");
  for (const name of names) {
    const buf = bodyBytes(name);
    ok(!buf.includes(13), `${name} has CR`);
    want(buf.length, PINS[name][1], `${name} bytes`);
    want(sha256(buf), PINS[name][0], `${name} sha256`);
  }
  ok(bodyBytes("dst").equals(bodyBytes("ok")), "dst duplicates ok on purpose");
  const provPath = path.join(BODY_DIR, "PROVENANCE.tsv");
  const prov = fs.readFileSync(provPath, "utf8");
  ok(!prov.includes("\r"), "PROVENANCE has CR");
  const rows = prov.trim().split("\n").slice(1).map((line) => line.split("\t"));
  const got = rows.map((r) => r[0]).sort();
  want(J(got), J(names), "PROVENANCE names");
  for (const row of rows) {
    want(row[5], PINS[row[0]][0], `${row[0]} provenance sha`);
  }
  const dst = rows.find((r) => r[0] === "dst");
  ok(dst && /duplicate of ok\.json on purpose/i.test(dst[6] || ""), "PROVENANCE states the dst duplicate");
}));

results.push(await test("N1 ok labels", async () => {
  const libE = needLib();
  const view = libE.normalizeEnergyMonths(bodyJson("ok"), 12);
  ok(view.ok === true, "ok");
  want(view.months.length, 12, "12 rows");
  let prev = "";
  for (const row of view.months) {
    ok(prev < row.month, "oldest first");
    prev = row.month;
  }
  want(view.months[0].month, "2025-12", "first month");
  want(view.months[11].month, "2026-11", "current month");
  want(view.months[11].status, "in_progress", "current status");
  const lines = libE.energyMonthsLines(view);
  ok(lines && lines.bars.length === 12, "12 bars");
  for (const bar of lines.bars) {
    if (bar.kwhText != null) ok(/^\d+\.\d$/.test(bar.kwhText), `1 dp ${bar.kwhText}`);
  }
  ok(lines.bars[11].title.includes("8 of 30 days"), "8 of 30 days");
  ok(lines.bars[11].title.includes("62.2 kWh so far"), "62.2 so far");
}));

results.push(await test("N2 statuses", async () => {
  const libE = needLib();
  const numeric = new Set(["ok", "partial", "in_progress"]);
  function viewOf(name) {
    const view = libE.normalizeEnergyMonths(bodyJson(name), 12);
    ok(view.ok === true, `${name} normalises`);
    for (const row of view.months) {
      if (numeric.has(row.status)) ok(typeof row.kwh === "number" && Number.isFinite(row.kwh) && row.kwh >= 0, `${name} ${row.month} kwh`);
      else want(row.kwh, null, `${name} ${row.month} null kwh`);
    }
    return view;
  }
  const partial = viewOf("partial");
  const pLines = libE.energyMonthsLines(partial);
  for (const month of ["2026-09", "2026-10"]) {
    const bar = pLines.bars.find((b) => b.month === month);
    want(bar.status, "partial", month);
    ok(bar.title.includes("partial (late snapshot)"), month);
  }
  const missing = viewOf("missing");
  for (const month of ["2026-05", "2026-06"]) {
    const row = missing.months.find((m) => m.month === month);
    want(row.status, "unknown", month);
    want(row.reason, "missing snapshot", month);
    ok(libE.energyMonthsLines(missing).bars.find((b) => b.month === month).title.includes("unknown \u00b7 missing snapshot"), month);
  }
  const decreased = viewOf("decreased");
  const feb = decreased.months.find((m) => m.month === "2026-02");
  want(feb.status, "unknown", "feb");
  want(feb.reason, "counter decreased", "feb reason");
  ok(libE.energyMonthsLines(decreased).bars.find((b) => b.month === "2026-02").title.includes("unknown \u00b7 counter decreased"), "decreased title");
  const pending = viewOf("pending");
  const pTitle = "pending \u00b7 waiting for the 1 Nov reading";
  for (const month of ["2026-10", "2026-11"]) {
    want(pending.months.find((m) => m.month === month).status, "pending", month);
    want(libE.energyMonthsLines(pending).bars.find((b) => b.month === month).title, pTitle, month);
  }
  const cur = viewOf("cur-missing");
  want(cur.months[11].status, "unknown", "current unknown");
  want(cur.months[11].reason, "missing snapshot", "current reason");
  const first = viewOf("first-after-snap");
  const firstLine = libE.energyMonthsLines(first).bars[11];
  want(first.months[11].kwh, 0, "zero kwh");
  ok(firstLine.title.includes("0.0 kWh so far") && firstLine.title.includes("0 of 30 days"), "zero so far");
  want(firstLine.kwhText, "0.0", "zero label");
  const whole = viewOf("whole-kwh");
  const oct = libE.energyMonthsLines(whole).bars.find((b) => b.month === "2026-10");
  want(oct.kwhText, "253.0", "whole kwh label");
  want(whole.months.find((m) => m.month === "2026-10").kwh, 253, "raw 253");
  const today = viewOf("today-missing");
  want(today.months[11].kwh, 46.4, "46.4");
  want(today.months[11].days_covered, 6, "6 days");
  const todayLine = libE.energyMonthsLines(today).bars[11];
  ok(todayLine.title.includes("46.4 kWh so far") && todayLine.title.includes("6 of 30 days"), "today-missing text");
  const dst = bodyJson("dst");
  viewOf("dst");
  const mar = dst.months.find((m) => m.month === "2026-03");
  const octRaw = dst.months.find((m) => m.month === "2026-10");
  want(mar.days_in_month, 31, "March 31");
  want(octRaw.days_in_month, 31, "October 31");
  ok(mar.snap_end.t.endsWith("+01:00"), "March offset +01:00");
  ok(octRaw.snap_start.t.endsWith("+01:00") && octRaw.snap_end.t.endsWith("+00:00"), "October offsets");
  const young = viewOf("young");
  const unknowns = young.months.filter((m) => m.status === "unknown");
  want(unknowns.length, 11, "11 unknown");
  want(libE.energyMonthsLines(young).historyNote, "history starts 15 Oct 2026", "history note");
}));

results.push(await test("N3 schema", async () => {
  const libE = needLib();
  for (const v of [0, 2, "1", null]) {
    const raw = bodyJson("ok");
    raw.schema_version = v;
    raw.months[11].kwh = 424242.5;
    const view = libE.normalizeEnergyMonths(raw, 12);
    want(view.ok, false, `schema ${J(v)}`);
    want(view.error, libE.E_SCHEMA, `schema error ${J(v)}`);
    ok(!("months" in view) && !("kwh" in view), "schema error has no numbers");
    ok(!J(view).includes("424242.5"), "schema error drops numbers");
    want(libE.energyMonthsLines(view), null, "schema lines empty");
  }
}));

results.push(await test("N4 invariants", async () => {
  const libE = needLib();
  const len = libE.normalizeEnergyMonths(bodyJson("len13"), 12);
  want(len.ok, false, "len13");
  want(len.error, libE.E_BAD, "len13 bad payload");
  const base = bodyJson("ok");
  const badMonth = structuredClone(base);
  badMonth.months[0].month = "2026-1";
  want(libE.normalizeEnergyMonths(badMonth, 12).error, libE.E_BAD, "month shape");
  const order = structuredClone(base);
  const swap = order.months[0];
  order.months[0] = order.months[1];
  order.months[1] = swap;
  want(libE.normalizeEnergyMonths(order, 12).error, libE.E_BAD, "not ascending");
  const today = structuredClone(base);
  today.today = "2026-10-09";
  want(libE.normalizeEnergyMonths(today, 12).error, libE.E_BAD, "last month is not today");
  const status = structuredClone(base);
  status.months[0].status = "nope";
  want(libE.normalizeEnergyMonths(status, 12).error, libE.E_BAD, "status");
  const totals = structuredClone(base);
  totals.totals.months_ok = 0;
  want(libE.normalizeEnergyMonths(totals, 12).error, libE.E_BAD, "totals do not add up");
  const kwh = structuredClone(base);
  kwh.months[0].kwh = null;
  want(libE.normalizeEnergyMonths(kwh, 12).error, libE.E_BAD, "ok kwh null");
  const unk = structuredClone(bodyJson("missing"));
  unk.months.find((m) => m.status === "unknown").kwh = 1;
  want(libE.normalizeEnergyMonths(unk, 12).error, libE.E_BAD, "unknown kwh");
  const extra = structuredClone(base);
  extra.unused = { nope: 1 };
  extra.months[3].unused = true;
  const view = libE.normalizeEnergyMonths(extra, 12);
  ok(view.ok === true && !("unused" in view) && !("unused" in view.months[3]), "extra fields ignored");
}));

results.push(await test("N5 http map", async () => {
  const libE = needLib();
  const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
  const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";
  const WAITING = "no energy snapshots yet (FastAPI 503)";
  want(libE.mapEnergyMonthsHttp(503, "no energy snapshots yet").error, WAITING, "503 exact");
  want(libE.mapEnergyMonthsHttp(503, "timezone unavailable").error, "energy months unavailable (HTTP 503)", "503 other");
  want(libE.mapEnergyMonthsHttp(503, "no energy snapshots yet ").error, "energy months unavailable (HTTP 503)", "503 near-miss");
  want(libE.mapEnergyMonthsHttp(401).error, UNAUTH, "401");
  want(libE.mapEnergyMonthsHttp(404).error, "energy months unavailable (HTTP 404)", "404");
  want(libE.mapEnergyMonthsHttp(422).error, "energy months unavailable (HTTP 422)", "422");
  want(libE.mapEnergyMonthsHttp(500).error, "energy months unavailable (HTTP 500)", "500");
  ok(!/hint|deploy|v1\.64/i.test(libE.mapEnergyMonthsHttp(404).error), "404 is plain");
  ok(!Object.prototype.hasOwnProperty.call(libE.mapEnergyMonthsHttp(404), "stale"), "map has no stale");
  want(libE.catchEnergyMonths(timeoutErr(), false), libE.E_TIMEOUT, "timeout");
  want(libE.catchEnergyMonths(timeoutErr(), true), libE.E_TIMEOUT, "timeout wins");
  want(libE.catchEnergyMonths(abortErr(), false), libE.E_TIMEOUT, "abort");
  want(libE.catchEnergyMonths(tokenErr(), false), TOKEN_UNSET, "token unset");
  want(libE.catchEnergyMonths(tokenErr(), true), libE.E_BAD, "responded before token");
  want(libE.catchEnergyMonths(new Error(TOKEN_UNSET + " planted"), false), libE.E_UNREACH, "token equality");
  want(libE.catchEnergyMonths(jsonErr(), true), libE.E_BAD, "responded syntax");
  want(libE.catchEnergyMonths(new TypeError("Cannot read properties of undefined"), true), libE.E_BAD, "responded throw");
  want(libE.catchEnergyMonths(netErr(), false), libE.E_UNREACH, "unreachable");
  want(libE.catchEnergyMonths("x", false), libE.E_UNREACH, "non-Error");
  const planted = new Error(`error sending request for url (http://192.0.2.1:8000/x): Bearer ${TOKEN}`);
  const text = libE.catchEnergyMonths(planted, false);
  ok(!rawText(text) && !/192\.0\.2\.1|Bearer|dummy-v165/.test(text), "catch leaked");
}));

results.push(await test("N6 parseMonths", async () => {
  const libE = needLib();
  want(String(libE.MONTHS_RE), "/^(?:[1-9]|1[0-3])$/", "frozen regex");
  want(libE.parseMonths([]), 12, "missing");
  for (let n = 1; n <= 13; n++) want(libE.parseMonths([String(n)]), n, String(n));
  for (const bad of ["0", "14", "012", "01", "+12", "1.0", " 12", "12 ", "", "1e1", "٣"]) {
    want(libE.parseMonths([bad]), null, J(bad));
  }
  want(libE.parseMonths(["12", "12"]), null, "repeated");
  want(libE.parseMonths(["1", "2"]), null, "repeated pair");
  want(libE.parseMonths("12"), null, "not an array");
}));

results.push(await test("N7 formatting", async () => {
  const libE = needLib();
  const src = read("lib/energy-months.mjs");
  const lexed = await lex(src, { jsx: false });
  ok(!lexed.error, lexed.error || "lex");
  ok(!lexed.tokens.some((t) => t.t === "id" && t.v === "Date"), "labels do not use Date");
  want(libE.monthTick("2026-10"), "Oct", "October tick");
  want(libE.monthTick("2026-01"), "Jan 26", "January tick");
  want(libE.monthHeading("2026-10"), "Oct 2026", "October heading");
  want(libE.asOfClock("2026-11-09T12:00:00+00:00"), "12:00", "clock");
  want(libE.asOfClock("2026-11-09 12:00:00"), null, "malformed clock");
  const view = okView();
  const lines = libE.energyMonthsLines(view);
  ok(lines.footer.includes("12:00") && lines.footer.includes("11 ok") && lines.footer.includes("1 in progress"), "footer");
  const oct = lines.bars.find((b) => b.month === "2026-10");
  want(oct.aria, "Oct 2026, 246.7 kWh, ok", "aria");
  want(oct.title, "Oct 2026 \u00b7 246.7 kWh \u00b7 31 days", "ok title");
  const broken = structuredClone(view);
  broken.as_of = "not-a-timestamp";
  const badClock = libE.energyMonthsLines(broken);
  ok(badClock && badClock.bars.length === 12, "data still renders");
  ok(badClock.footer.includes("as of \u2014"), "as of dash");
  const none = libE.scaleHeights([null, null, null]);
  ok(none.flat === true, "all-null flat");
  const zeros = libE.scaleHeights([0, 0, 0]);
  ok(zeros.flat === true, "all-zero flat");
  const mixed = libE.scaleHeights([10, null, 0]);
  ok(mixed.flat === false && mixed.heights[0] === 100 && mixed.heights[1] === null && mixed.heights[2] === 0, "scale");
}));

results.push(await test("S1 300s chain", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  want(h.calls.length, 1, "first fetch");
  want(h.calls[0].url, "/api/energy-months?months=12", "url");
  h.fulfill(h.calls[0], okView());
  await h.flush();
  ok(h.sched.timer != null, "poll armed");
  h.ck.advance(299999);
  want(h.calls.length, 1, "not yet");
  h.ck.advance(1);
  await h.flush();
  want(h.calls.length, 2, "300 s fires once");
  ok(h.sched.live <= 1 && h.sched.maxLive <= 1, "no overlap");
  h.ck.advance(300000);
  want(h.calls.length, 2, "second poll waits for settle");
  h.fulfill(h.calls[1], okView());
  await h.flush();
  h.ck.advance(300000);
  await h.flush();
  want(h.calls.length, 3, "next cycle");
  ok(h.sched.maxLive <= 1, "still one pending");
}));

results.push(await test("S2 out of order", async () => {
  const h = harness();
  const fresh = okView();
  const old = okView();
  old.months = old.months.map((row, i) => (i === 11 ? { ...row, kwh: 1.1 } : row));
  h.sched.mount();
  await h.flush();
  h.sched.onHidden();
  ok(h.calls[0].aborted, "aborted");
  h.fulfill(h.calls[0], old);
  await h.flush();
  ok(h.views.every((v) => v.kind !== "data" || v.data.months[11].kwh !== 1.1), "old settle ignored");
  h.sched.onVisible();
  await h.flush();
  want(h.calls.length, 2, "resume");
  h.fulfill(h.calls[1], fresh);
  await h.flush();
  want(lastData(h.views).data.months[11].kwh, 62.2, "current applied");
}));

results.push(await test("S3 hide offline unmount", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  h.sched.onHidden();
  ok(h.calls[0].aborted, "hide aborts");
  h.fulfill(h.calls[0], okView());
  await h.flush();
  want(h.views[h.views.length - 1].kind, "refreshing", "hidden clears");
  h.sched.onVisible();
  await h.flush();
  want(h.calls.length, 2, "visible once");
  h.sched.onOffline();
  ok(h.calls[1].aborted, "offline aborts");
  h.calls[1].reject(abortErr());
  await h.flush();
  h.sched.onOnline();
  await h.flush();
  want(h.calls.length, 3, "online once");
  const u = harness();
  u.sched.mount();
  await u.flush();
  const before = u.views.length;
  u.sched.unmount();
  want(u.views.length, before, "unmount does not setState");
  u.calls[0].reject(abortErr());
  await u.flush();
  want(u.views.length, before, "settle after unmount");
  u.ck.advance(900000);
  want(u.calls.length, 1, "no fetch after unmount");
}));

results.push(await test("S4 no refetch loop", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  h.sched.requestLoad();
  h.sched.requestLoad();
  h.sched.requestLoad();
  await h.flush();
  want(h.calls.length, 1, "burst stays one");
  h.fulfill(h.calls[0], okView());
  await h.flush();
  want(h.calls.length, 2, "one successor");
  h.fulfill(h.calls[1], okView());
  await h.flush();
  want(h.calls.length, 2, "settle does not loop");
  ok(h.sched.timer != null, "timer only");
  h.ck.advance(299999);
  want(h.calls.length, 2, "timer not early");
}));

results.push(await test("S5 stale dim", async () => {
  const h = harness();
  h.sched.mount();
  await h.flush();
  h.fulfill(h.calls[0], okView());
  await h.flush();
  want(lastData(h.views).dim, false, "fresh");
  h.ck.advance(300000);
  await h.flush();
  want(h.calls.length, 2, "second poll");
  want(lastData(h.views).dim, false, "not dim at one poll");
  h.ck.advance(300000);
  const stale = h.views[h.views.length - 1];
  want(stale.kind, "data", "numbers stay");
  want(stale.dim, true, "dim after two polls");
  want(stale.staleNote, h.libE.STALE_NOTE, "monotonic note");
  h.fulfill(h.calls[1], okView());
  await h.flush();
  want(lastData(h.views).dim, false, "newer accept clears the dim");
}));

const FILE_MODES = ["ok", "partial", "missing", "decreased", "pending", "cur-missing", "young", "first-after-snap", "whole-kwh", "today-missing"];
const PHRASES = {
  ok: ["62.2 kWh so far", "8 of 30 days"],
  partial: ["partial (late snapshot)"],
  missing: ["unknown \u00b7 missing snapshot"],
  decreased: ["unknown \u00b7 counter decreased"],
  pending: ["pending \u00b7 waiting for the 1 Nov reading"],
  "cur-missing": ["unknown \u00b7 missing snapshot"],
  young: ["history starts 15 Oct 2026", "unknown \u00b7 missing snapshot"],
  "first-after-snap": ["0.0 kWh so far", "0 of 30 days"],
  "whole-kwh": ["253.0"],
  "today-missing": ["46.4 kWh so far", "6 of 30 days"],
  "503": ["no energy snapshots yet (FastAPI 503)"],
  "503tz": ["energy months unavailable (HTTP 503)"],
  "500": ["energy months unavailable (HTTP 500)"],
  "401": ["unauthorized (check MAGNETO_API_TOKEN)"],
  "422": ["energy months unavailable (HTTP 422)"],
  "404": ["energy months unavailable (HTTP 404)"],
  schema2: ["energy months: unsupported schema"],
  bad: ["energy months unavailable (bad payload)"],
  slow: ["energy months timeout"],
};

results.push(await test("F1 modes", async () => {
  needLib();
  const fakeMod = await import(pathToFileURL(path.join(root, "scripts/fake-magneto-api-v165.mjs")).href);
  const unknown = spawnSync(process.execPath, [path.join(root, "scripts/fake-magneto-api-v165.mjs")], {
    env: { ...process.env, FAKE_MODE: "nope" },
    encoding: "utf8",
  });
  want(unknown.status, 2, "unknown mode exits 2");
  let owned = null;
  try {
    owned = await fakeMod.listenFake("ok");
    const addr = owned.address();
    want(addr.address, "127.0.0.1", "loopback");
    want(addr.port, 8765, "port");
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:8765";
    process.env.MAGNETO_API_TOKEN = TOKEN;
    if (!String(process.env.MAGNETO_API_BASE_URL).startsWith("http://127.0.0.1:")) throw new Error("base is not loopback");
    await ensureHook();
    const { fetchMystiqueEnergyMonths } = await import(pathToFileURL(path.join(root, "lib/magneto.ts")).href);
    const ReactMod = await import("react");
    const React = ReactMod.default || ReactMod;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const CardMod = await import(pathToFileURL(path.join(root, "app/mystique-energy-months-card.tsx")).href);
    const { GET } = await import(pathToFileURL(path.join(root, "app/api/energy-months/route.ts")).href);
    const Card = CardMod.default;
    const headers = { Authorization: `Bearer ${TOKEN}` };
    for (const mode of fakeMod.MODES) {
      owned.setMode(mode);
      if (FILE_MODES.includes(mode)) {
        const res = await fetch("http://127.0.0.1:8765/telemetry/mystique/energy/months?months=12", { headers });
        want(res.status, 200, `${mode} status`);
        const buf = Buffer.from(await res.arrayBuffer());
        ok(buf.equals(bodyBytes(mode)), `${mode} bytes`);
      }
      const viaFetch = await fetchMystiqueEnergyMonths(12);
      const viaProxy = await GET(new Request("http://127.0.0.1:3000/api/energy-months?months=12"));
      const proxyBody = await viaProxy.json();
      want(J(proxyBody), J(viaFetch), `${mode} proxy`);
      const phrases = PHRASES[mode];
      const blob = J(viaFetch);
      for (const phrase of phrases) ok(blob.includes(phrase) || (viaFetch.ok && J(needLib().energyMonthsLines(viaFetch)).includes(phrase)), `${mode} ${phrase}`);
      if (mode === "404") want(viaFetch.error, "energy months unavailable (HTTP 404)", "plain 404");
      if (mode === "schema2") {
        want(viaFetch.error, needLib().E_SCHEMA, "schema2");
        ok(!blob.includes("424242"), "schema2 numbers");
      }
      if (mode === "slow") want(viaFetch.error, needLib().E_TIMEOUT, "slow timeout");
      ok(!Object.prototype.hasOwnProperty.call(viaFetch, "stale"), `${mode} no stale`);
      const html = renderToStaticMarkup(React.createElement(Card, {
        initialView: viaFetch.ok
          ? { kind: "data", data: viaFetch, dim: false, staleNote: null }
          : { kind: "error", error: viaFetch.error },
      }));
      for (const phrase of phrases) ok(html.includes(phrase), `${mode} html ${phrase}`);
      if (mode === "503") ok(html.includes("waiting") && html.includes("#6b7280"), "503 grey");
      if (mode === "503tz") ok(!html.includes("waiting") && html.includes("#f0a8a8"), "503tz red");
      if (!viaFetch.ok) ok(!html.includes("data-energy-months-bars"), `${mode} has no bars`);
    }
    owned.setMode("slow");
    const slow = await fetch("http://127.0.0.1:8765/telemetry/mystique/energy/months", {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    want(slow.status, 200, "slow status");
    ok(Buffer.from(await slow.arrayBuffer()).equals(bodyBytes("ok")), "slow bytes are ok.json");
  } finally {
    if (owned) await new Promise((resolve) => owned.close(resolve));
  }
}));

results.push(await test("F2 proxy 400 and fake guards", async () => {
  needLib();
  const fakeMod = await import(pathToFileURL(path.join(root, "scripts/fake-magneto-api-v165.mjs")).href);
  let refused = false;
  try {
    await fakeMod.listenFake("ok", 0, "0.0.0.0");
  } catch (e) {
    refused = /loopback/.test(e && e.message);
  }
  ok(refused, "non-loopback refused");
  let owned = null;
  try {
    owned = await fakeMod.listenFake("ok");
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:8765";
    process.env.MAGNETO_API_TOKEN = TOKEN;
    if (!String(process.env.MAGNETO_API_BASE_URL).startsWith("http://127.0.0.1:")) throw new Error("base is not loopback");
    await ensureHook();
    const { GET } = await import(pathToFileURL(path.join(root, "app/api/energy-months/route.ts")).href);
    const before = owned.hits;
    const queries = ["0", "14", "012", "01", "+12", "1.0", " 12", "12 ", "", "1e1", "٣"];
    for (const q of queries) {
      const url = `http://127.0.0.1:3000/api/energy-months?months=${encodeURIComponent(q)}`;
      const res = await GET(new Request(url));
      want(res.status, 400, `400 ${J(q)}`);
      const body = await res.json();
      want(body.error, "energy months unavailable (HTTP 400)", J(q));
      ok(res.headers.get("cache-control") === "no-store", "no-store");
    }
    const repeated = await GET(new Request("http://127.0.0.1:3000/api/energy-months?months=12&months=1"));
    want(repeated.status, 400, "repeated");
    want(owned.hits, before, "0 upstream requests");
    const headers = { Authorization: `Bearer ${TOKEN}` };
    const anon = await fetch("http://127.0.0.1:8765/telemetry/mystique/energy/months?months=12");
    want(anon.status, 401, "401 without token");
    want(anon.headers.get("www-authenticate"), "Bearer", "www-authenticate");
    const off = await fetch("http://127.0.0.1:8765/telemetry/mystique/energy/months?months=11", { headers });
    want(off.status, 422, "months 11");
    want(await off.text(), fakeMod.BODY_422, "fixed 422");
    const high = await fetch("http://127.0.0.1:8765/telemetry/mystique/energy/months?months=14", { headers });
    want(high.status, 422, "months 14");
    want(await high.text(), fakeMod.BODY_422, "422 still less_than_equal");
  } finally {
    if (owned) await new Promise((resolve) => owned.close(resolve));
  }
}));

results.push(await test("F3 token unset", async () => {
  needLib();
  const fakeMod = await import(pathToFileURL(path.join(root, "scripts/fake-magneto-api-v165.mjs")).href);
  let owned = null;
  const previous = process.env.MAGNETO_API_TOKEN;
  try {
    owned = await fakeMod.listenFake("ok");
    process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:8765";
    delete process.env.MAGNETO_API_TOKEN;
    if (!String(process.env.MAGNETO_API_BASE_URL).startsWith("http://127.0.0.1:")) throw new Error("base is not loopback");
    await ensureHook();
    const { fetchMystiqueEnergyMonths } = await import(pathToFileURL(path.join(root, "lib/magneto.ts")).href);
    const before = owned.hits;
    const res = await fetchMystiqueEnergyMonths(12);
    want(res.error, "MAGNETO_API_TOKEN is not set", "unset text");
    want(owned.hits, before, "0 requests");
  } finally {
    if (previous === undefined) delete process.env.MAGNETO_API_TOKEN;
    else process.env.MAGNETO_API_TOKEN = previous;
    if (owned) await new Promise((resolve) => owned.close(resolve));
  }
}));

results.push(await test("W1 wiring", async () => {
  const page = read("app/page.tsx");
  const card = read("app/mystique-energy-months-card.tsx");
  const route = read("app/api/energy-months/route.ts");
  const mag = read("lib/magneto.ts");
  const src = read("lib/energy-months.mjs");
  const ci = read(".github/workflows/ci.yml");
  ok(card.length > 0, "card missing");
  ok(route.length > 0, "proxy missing");
  ok(route.includes('export const dynamic = "force-dynamic"'), "force-dynamic");
  ok(route.includes("no-store") && route.includes('getAll("months")'), "no-store and getAll");
  ok(route.includes("^(?:[1-9]|1[0-3])$") && src.includes("^(?:[1-9]|1[0-3])$"), "frozen regex");
  const i400 = route.indexOf("status: 400");
  const iFetch = route.indexOf("fetchMystiqueEnergyMonths(");
  ok(i400 > 0 && iFetch > i400, "400 before the fetch");
  ok(!/setInterval|magneto-refresh/.test(card), "card has no 12 s tick");
  ok(!card.includes("process.env"), "card has no process.env");
  const iBill = page.indexOf("<BillCheckCard />");
  ok(iBill > 0 && /^<BillCheckCard \/>\n\s*<MystiqueEnergyMonthsCard \/>/.test(page.slice(iBill)), "mount line is directly after BillCheckCard");
  const iCard = page.indexOf("<MystiqueEnergyMonthsCard />");
  const iGroup = page.lastIndexOf('<MgGroup label="Mystique"', iCard);
  const iSabre = page.indexOf('<MgGroup label="Sabretooth"', iCard);
  ok(iGroup >= 0 && iSabre > iCard, "mount stays in the Mystique group");
  const iFn = mag.indexOf("export async function fetchMystiqueEnergyMonths");
  const jFn = mag.indexOf("\nexport ", iFn + 10);
  const fn = iFn < 0 ? "" : mag.slice(iFn, jFn < 0 ? mag.length : jFn);
  ok(fn.includes('"/telemetry/mystique/energy/months?months="'), "upstream path");
  ok(fn.includes("mapEnergyMonthsHttp") && fn.includes("catchEnergyMonths") && fn.includes("normalizeEnergyMonths"), "fetch uses the mappers");
  ok(!fn.includes(TOKEN) && !/return e\.message/.test(fn), "fetch has no token and no raw message");
  ok(!/\bstale\s*:/.test(fn), "fetch does not set stale");
  ok(/- run: node scripts\/check-power-stats\.mjs\n\s+- run: node scripts\/check-energy-months\.mjs\n/.test(ci), "CI runs the check");
  ok(ci.includes("node scripts/check-energy-months.mjs --p5a"), "CI runs --p5a");
  ok(ci.includes("MAGNETO_API_TOKEN: dummy-v162-not-a-token"), "v1.62 build token unchanged");
  ok(ci.includes(`P5A_BASE: ${BASE}`), "p5a base");
  const self = read("scripts/check-energy-months.mjs");
  const bareNpm = "spawnSync(" + '"npm"';
  want(self.split(bareNpm).length - 1, 1, "one plain npm spawn");
  const iRun = self.indexOf("function runNpm(");
  const iWin = self.indexOf('if (process.platform === "win32") {', iRun);
  const iBare = self.indexOf(bareNpm, iRun);
  ok(iRun > 0 && iWin > iRun && iBare > iWin, "plain npm spawn only after the win32 branch in runNpm");
  const selfLines = self.split(/\r?\n/);
  const lineIs = (s, what) => ok(selfLines.includes(s), what);
  lineIs('const NPM_WIN = { ci: "npm ci", build: "npm run build" };', "NPM_WIN literals exact");
  lineIs('    if (fs.readdirSync(dir).some((n) => /^npm(\\.|$)/i.test(n))) p5aStop("P5a STOP npm shim in worktree");', "npm shim guard exact");
  lineIs('    return spawnSync(NPM_WIN[step], { cwd: dir, stdio: "inherit", env, shell: true });', "win32 npm is a fixed string with shell, no args array");
  lineIs("  return " + bareNpm + ', step === "ci" ? ["ci"] : ["run", "build"], { cwd: dir, stdio: "inherit", env });', "plain npm spawn exact, no shell");
  ok(read("README.md").includes("/telemetry/mystique/energy/months"), "README row");
  ensureCommit(BASE);
  const shown = spawnSync("git", ["show", `${BASE}:next.config.ts`], { cwd: root });
  const localCfg = fs.readFileSync(path.join(root, "next.config.ts"));
  ok(shown.status === 0 && Buffer.compare(shown.stdout, localCfg) === 0, "next.config.ts byte-equal to fce392b");
}));

results.push(await test("W2 no kWh sum and no euro", async () => {
  const libSrc = read("lib/energy-months.mjs");
  const cardSrc = read("app/mystique-energy-months-card.tsx");
  ok(libSrc.length > 0 && cardSrc.length > 0, "sources missing");
  const froms = (src) => [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
  want(J(froms(libSrc)), J(["./errtext.mjs"]), "lib imports");
  const cardFroms = froms(cardSrc).sort();
  want(J(cardFroms), J(["@/lib/energy-months-labels.mjs", "@/lib/energy-months.mjs", "@/lib/waiting.mjs", "react"]), "card imports");
  for (const spec of [...froms(libSrc), ...froms(cardSrc)]) {
    ok(!/eurh|energy-cost|billcard|magneto/.test(spec), `import ${spec}`);
  }
  const money = /€|\bEUR\b|eurh|eur_per|price/i;
  for (const [name, src, jsx] of [["lib", libSrc, false], ["card", cardSrc, true]]) {
    const stripped = stripComments(src);
    ok(!money.test(stripped), `${name} money text`);
    ok(!stripped.includes(".reduce("), `${name} reduce`);
    for (const line of stripped.split("\n")) {
      if (line.includes("+=") && /kwh/i.test(line)) throw new Error(`${name} kWh +=`);
    }
    const lexed = await lex(src, { jsx });
    ok(!lexed.error, lexed.error || "lex");
    for (const tok of lexed.tokens) {
      if (tok.t === "id" && (tok.v === "sum" || tok.v === "total")) throw new Error(`${name} identifier ${tok.v}`);
    }
  }
  needLib();
  await ensureHook();
  const ReactMod = await import("react");
  const React = ReactMod.default || ReactMod;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const CardMod = await import(pathToFileURL(path.join(root, "app/mystique-energy-months-card.tsx")).href);
  const Card = CardMod.default;
  const markupBan = /€|\bEUR\b|eurh/i;
  for (const name of Object.keys(PINS)) {
    const raw = bodyJson(name);
    const view = E.normalizeEnergyMonths(raw, 12);
    const html = renderToStaticMarkup(React.createElement(Card, {
      initialView: view.ok
        ? { kind: "data", data: view, dim: false, staleNote: null }
        : { kind: "error", error: view.error },
    }));
    ok(!markupBan.test(html), `${name} markup euro`);
    ok(!/\btotal\b/i.test(html), `${name} markup total`);
    let acc = 0;
    let saw = false;
    const own = new Set();
    for (const row of raw.months) {
      if (typeof row.kwh === "number" && Number.isFinite(row.kwh)) {
        acc = acc + row.kwh;
        saw = true;
        own.add(row.kwh.toFixed(1));
      }
    }
    if (saw) {
      const label = acc.toFixed(1);
      if (!own.has(label)) ok(!html.includes(label), `${name} shows ${label}`);
    }
  }
}));

results.push(await test("W3 version", async () => {
  const pkg = JSON.parse(read("package.json") || "{}");
  want(pkg.version, "0.23.0", "package.json");
  const lock = JSON.parse(read("package-lock.json") || "{}");
  want(lock.version, "0.23.0", "lock root");
  want(lock.packages && lock.packages[""] && lock.packages[""].version, "0.23.0", "lock packages");
  const digest = sha256(fs.readFileSync(path.join(root, "package-lock.json")));
  const relays = read("scripts/check-relays.mjs");
  const recent = read("scripts/check-nearlimit-recent.mjs");
  ok(relays.includes(`sha("package-lock.json") === "${digest}"`), "relays pin");
  ok(recent.includes(`eq(sha(read("package-lock.json")), "${digest}"`), "nearlimit pin");
}));

results.push(await test("L1 module", async () => {
  const mod = await import(pathToFileURL(path.join(root, "lib/energy-months-labels.mjs")).href);
  const src = read("lib/energy-months-labels.mjs");
  ok(src.length > 0 && !/\bimport\b/.test(src), "labels module imports");
  for (const name of ["GAP_PX", "SLOTS", "CLEAR_PX", "VALUE_FONT_PX", "TICK_FONT_PX", "TICK_TRACK_EM", "STAGGER_OFFSET_EM", "labelPx", "slotPx", "labelPlan"]) {
    ok(Object.prototype.hasOwnProperty.call(mod, name), `export ${name}`);
  }
  const lexed = await lex(src, { jsx: false });
  ok(!lexed.error, lexed.error || "lex");
  for (const tok of lexed.tokens) {
    if (tok.t === "id" && (tok.v === "sum" || tok.v === "total" || tok.v === "Date" || tok.v === "document" || tok.v === "window")) {
      throw new Error(`identifier ${tok.v}`);
    }
  }
}));

results.push(await test("L2 slot", async () => {
  const L = await import(pathToFileURL(path.join(root, "lib/energy-months-labels.mjs")).href);
  const close = (got, exp, what) => { if (!(typeof got === "number" && Math.abs(got - exp) <= 1e-4)) throw new Error(`${what}: got ${got} want ${exp}`); };
  close(L.slotPx(231.4), 15.6167, "231.4");
  close(L.slotPx(332.1), 24.0083, "332.1");
  want(L.slotPx(44), null, "44");
  want(L.slotPx(NaN), null, "NaN");
  want(L.slotPx(null), null, "null");
}));

results.push(await test("L3 estimator", async () => {
  const L = await import(pathToFileURL(path.join(root, "lib/energy-months-labels.mjs")).href);
  const close = (got, exp, what) => { if (Math.abs(got - exp) > 1e-9) throw new Error(`${what}: got ${got} want ${exp}`); };
  close(L.labelPx("242.1", 9.92, 0), 26.784, "242.1");
  close(L.labelPx("Jan 26", 9.6, 0.04), 39.744, "Jan 26");
  close(L.labelPx("Dec", 9.6, 0.04), 24.192, "Dec");
}));

results.push(await test("L4 thresholds", async () => {
  const L = await import(pathToFileURL(path.join(root, "lib/energy-months-labels.mjs")).href);
  const libE = needLib();
  const view = libE.normalizeEnergyMonths(bodyJson("ok"), 12);
  const lines = libE.energyMonthsLines(view);
  const marks = lines.bars.map((b) => b.mark);
  const months = lines.bars.map((b) => b.month);
  const flips = [
    [341.408, "values", "stagger", "row"],
    [168.704, "values", "hidden", "stagger"],
    [403.616, "ticks", "odd", "all"],
    [199.808, "ticks", "quarter", "odd"],
    [131.872, "ticks", "hidden", "quarter"],
  ];
  for (const [edge, field, below, above] of flips) {
    want(L.labelPlan(edge - 0.01, marks, months)[field], below, `${field} below ${edge}`);
    want(L.labelPlan(edge + 0.01, marks, months)[field], above, `${field} above ${edge}`);
  }
}));

results.push(await test("L5 widths", async () => {
  const L = await import(pathToFileURL(path.join(root, "lib/energy-months-labels.mjs")).href);
  const libE = needLib();
  function colsFor(v) {
    if (v >= 1920) return 6;
    if (v >= 1440) return 4;
    if (v >= 1024) return 3;
    if (v >= 640) return 2;
    return 1;
  }
  function listWidth(v, scrollbar) {
    const c = Math.min(v - scrollbar - 40, 1760);
    const g = c - 30.8;
    const n = colsFor(v);
    return (g - 16 * (n - 1)) / n - 45.2;
  }
  function shownIndexes(flags) {
    const indexes = [];
    for (let i = 0; i < flags.length; i++) if (flags[i]) indexes.push(i);
    return indexes;
  }
  function pairsFit(widths, indexes, pitch) {
    for (let k = 1; k < indexes.length; k++) {
      const i = indexes[k - 1];
      const j = indexes[k];
      const need = (widths[i] + widths[j]) / 2 + L.CLEAR_PX;
      if (need > (j - i) * pitch + 1e-6) return false;
    }
    return true;
  }
  const matrix = [
    ["ok", 639, 0, "row/all", 523],
    ["ok", 639, 17, "row/all", 506],
    ["ok", 640, 0, "stagger/odd", 231.4],
    ["ok", 640, 17, "stagger/odd", 222.9],
    ["ok", 1366, 0, "row/odd", 375.87],
    ["ok", 1366, 17, "row/odd", 370.2],
    ["ok", 1628, 0, "stagger/odd", 332.1],
    ["ok", 1628, 17, "stagger/odd", 327.85],
    ["ok", 1666, 0, "row/odd", 341.6],
    ["ok", 1666, 17, "stagger/odd", 337.35],
    ["ok", 1920, 0, "stagger/odd", 229.67],
    ["ok", 1920, 17, "stagger/odd", 229.67],
    ["young", 640, 0, "row/odd", 231.4],
    ["young", 640, 17, "row/odd", 222.9],
    ["young", 1628, 0, "row/odd", 332.1],
    ["young", 1628, 17, "row/odd", 327.85],
    ["whole-kwh", 640, 0, "stagger/odd", 231.4],
    ["whole-kwh", 640, 17, "stagger/odd", 222.9],
    ["whole-kwh", 1628, 0, "stagger/odd", 332.1],
    ["whole-kwh", 1628, 17, "stagger/odd", 327.85],
  ];
  function bodyPlan(name) {
    const view = libE.normalizeEnergyMonths(bodyJson(name), 12);
    const lines = libE.energyMonthsLines(view);
    return { marks: lines.bars.map((b) => b.mark), months: lines.bars.map((b) => b.month) };
  }
  for (const [name, viewport, scrollbar, key, listed] of matrix) {
    const width = listWidth(viewport, scrollbar);
    if (Math.abs(width - listed) > 0.011) throw new Error(`${name} ${viewport} S${scrollbar} list ${width} want ${listed}`);
    const body = bodyPlan(name);
    const plan = L.labelPlan(width, body.marks, body.months);
    want(plan.key, key, `${name} ${viewport} S${scrollbar}`);
  }
  const widths = [639, 640, 1366, 1628, 1666, 1920];
  for (const name of Object.keys(PINS)) {
    if (name === "len13") continue;
    const body = bodyPlan(name);
    const jan = body.months.findIndex((m) => m.endsWith("-01"));
    for (const viewport of widths) {
      for (const scrollbar of [0, 17]) {
        const width = listWidth(viewport, scrollbar);
        const plan = L.labelPlan(width, body.marks, body.months);
        ok(/^(row|stagger|hidden)\/(all|odd|quarter|hidden)$/.test(plan.key), plan.key);
        const pitch = plan.slot + L.GAP_PX;
        const valueWidths = body.marks.map((mark) => L.labelPx(mark, L.VALUE_FONT_PX, 0));
        const tickWidths = body.months.map((month) => L.labelPx(month.endsWith("-01") ? `Jan ${month.slice(2, 4)}` : ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(month.slice(5, 7))], L.TICK_FONT_PX, L.TICK_TRACK_EM));
        if (plan.values === "row") ok(pairsFit(valueWidths, valueWidths.map((_, i) => i), pitch), `${name} row ${viewport}`);
        if (plan.values === "stagger") {
          ok(pairsFit(valueWidths, shownIndexes(plan.valueRow.map((row) => row === 0)), pitch), `${name} stagger 0`);
          ok(pairsFit(valueWidths, shownIndexes(plan.valueRow.map((row) => row === 1)), pitch), `${name} stagger 1`);
        }
        if (plan.ticks !== "hidden") {
          ok(plan.tickShown[jan] === true, `${name} january ${viewport} S${scrollbar}`);
          ok(pairsFit(tickWidths, shownIndexes(plan.tickShown), pitch), `${name} ticks ${viewport}`);
        }
      }
    }
  }
}));

results.push(await test("L6 markup unchanged", async () => {
  needLib();
  await ensureHook();
  const ReactMod = await import("react");
  const React = ReactMod.default || ReactMod;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const CardMod = await import(pathToFileURL(path.join(root, "app/mystique-energy-months-card.tsx")).href);
  const Card = CardMod.default;
  const cardSrc = read("app/mystique-energy-months-card.tsx");
  ok(!/innerHTML|dangerouslySetInnerHTML/.test(cardSrc), "card html sink");
  for (const name of Object.keys(PINS)) {
    const view = E.normalizeEnergyMonths(bodyJson(name), 12);
    const html = renderToStaticMarkup(React.createElement(Card, {
      initialView: view.ok
        ? { kind: "data", data: view, dim: false, staleNote: null }
        : { kind: "error", error: view.error },
    }));
    if (!view.ok) {
      ok(!html.includes('role="listitem"'), `${name} error has no bars`);
      continue;
    }
    const lines = E.energyMonthsLines(view);
    want((html.match(/role="listitem"/g) || []).length, 12, `${name} listitems`);
    ok(html.includes(lines.footer), `${name} footer`);
    if (name === "ok") ok(html.includes("11 ok \u00b7 1 in progress \u00b7 as of 12:00"), "ok footer");
    for (const bar of lines.bars) {
      ok(html.includes(bar.title), `${name} title ${bar.month}`);
      ok(html.includes(bar.aria), `${name} aria ${bar.month}`);
      const h = bar.heightPct == null ? 0 : Math.max(0, Math.min(100, bar.heightPct));
      const token = bar.slot === "unknown" || bar.slot === "pending" ? "height:28px" : `height:${h}%`;
      ok(html.includes(token), `${name} ${bar.month} ${token}`);
    }
    if (name === "ok") {
      const nov = lines.bars[11];
      want(nov.title, "Nov 2026 \u00b7 62.2 kWh so far \u00b7 8 of 30 days", "ok nov title");
      want(nov.aria, "Nov 2026, 62.2 kWh, in progress", "ok nov aria");
    }
  }
}));

results.push(await test("L7 card wiring", async () => {
  const L = await import(pathToFileURL(path.join(root, "lib/energy-months-labels.mjs")).href);
  const cardSrc = read("app/mystique-energy-months-card.tsx");
  const hits = [];
  for (let from = 0; (from = cardSrc.indexOf("ResizeObserver", from)) >= 0; from += 1) hits.push(from);
  want(hits.length, 2, "ResizeObserver mentions");
  const effectStart = cardSrc.lastIndexOf("useEffect", hits[0]);
  const effectEnd = cardSrc.indexOf("disconnect()", hits[0]);
  ok(effectStart >= 0 && effectEnd > hits[1], "observer effect");
  ok(hits.every((i) => i > effectStart && i < effectEnd), "ResizeObserver only inside useEffect");
  ok(cardSrc.includes('typeof ResizeObserver === "undefined"'), "observer guard");
  ok(cardSrc.includes('whiteSpace: "nowrap"'), "nowrap");
  const numAt = cardSrc.indexOf("const numS");
  const tickAt = cardSrc.indexOf("const tickS");
  const numBlock = cardSrc.slice(numAt, tickAt);
  const tickBlock = cardSrc.slice(tickAt, cardSrc.indexOf("const footS"));
  ok(numBlock.includes('whiteSpace: "nowrap"') && numBlock.includes('fontSize: "0.62rem"') && numBlock.includes("lineHeight: 1.2"), "numS");
  ok(tickBlock.includes('whiteSpace: "nowrap"') && tickBlock.includes('fontSize: "0.6rem"'), "tickS");
  ok(cardSrc.includes("gap: 4") && cardSrc.includes("height: 148"), "list geometry");
  ok(cardSrc.includes('paddingTop: "1.5em"') && cardSrc.includes('height: "2.7em"') && cardSrc.includes("calc(148px + 0.93rem)"), "stagger literals");
  ok(!cardSrc.includes("0.744rem") && !cardSrc.includes('"2.4em"') && !cardSrc.includes('paddingTop: "1.2em"'), "old stagger literals absent");
  want(L.STAGGER_OFFSET_EM, 1.5, "offset");
  want((cardSrc.match(/title=\{bar\.title\}/g) || []).length, 1, "title once");
  want((cardSrc.match(/aria-label=\{bar\.aria\}/g) || []).length, 1, "aria once");
}));

results.push(await test("L8 frozen blobs", async () => {
  function blob(rel) {
    const r = spawnSync("git", ["hash-object", rel], { cwd: root, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`hash-object ${rel}`);
    return String(r.stdout || "").trim();
  }
  want(blob("lib/energy-months.mjs"), "3613130692e33c50c8064c71e2b07908304a18a5", "energy-months blob");
  want(blob("energy-months-modules.d.ts"), "669db0ec34ec34249bd7480ec5204b9ad3e39868", "d.ts blob");
  want(blob("scripts/fake-magneto-api-v165.mjs"), "8097f87422215a64899e184793e2ac4f03948482", "fake blob");
  want(blob("scripts/fixtures/energy-months-bodies/PROVENANCE.tsv"), "c60fc04d48c147e8d5bff71d6b623359cdb6aea1", "provenance blob");
}));

results.push(await test("L9 data-plan", async () => {
  const cardSrc = read("app/mystique-energy-months-card.tsx");
  want((cardSrc.match(/data-plan=\{plan\.key\}/g) || []).length, 1, "data-plan source");
  ok(/data-energy-months-bars="1"[^>]*data-plan=\{plan\.key\}/.test(cardSrc), "data-plan on the bars list");
  ok(!cardSrc.includes("data-energy-months-labels"), "old attribute absent from source");
  needLib();
  await ensureHook();
  const ReactMod = await import("react");
  const React = ReactMod.default || ReactMod;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const CardMod = await import(pathToFileURL(path.join(root, "app/mystique-energy-months-card.tsx")).href);
  const Card = CardMod.default;
  for (const name of Object.keys(PINS)) {
    const view = E.normalizeEnergyMonths(bodyJson(name), 12);
    const html = renderToStaticMarkup(React.createElement(Card, {
      initialView: view.ok
        ? { kind: "data", data: view, dim: false, staleNote: null }
        : { kind: "error", error: view.error },
    }));
    ok(!html.includes("data-energy-months-labels"), `${name} old attribute`);
    if (!view.ok) {
      ok(!html.includes("data-plan="), `${name} error has no data-plan`);
      continue;
    }
    want((html.match(/data-plan="stagger\/odd"/g) || []).length, 1, `${name} ssr plan`);
    ok(/data-energy-months-bars="1"[^>]*data-plan="stagger\/odd"/.test(html), `${name} plan on the list`);
    want((html.match(/data-energy-months-value="1"/g) || []).length, 12, `${name} values`);
    want((html.match(/data-energy-months-tick="1"/g) || []).length, 12, `${name} ticks`);
    const plan = (html.match(/data-plan="([^"]*)"/) || [])[1];
    ok(/^(row|stagger|hidden)\/(all|odd|quarter|hidden)$/.test(plan || ""), `${name} key ${plan}`);
  }
}));

if (results.length !== 28) {
  console.log("check-energy-months: expected 28 rows, got " + results.length);
  process.exit(1);
}

const failed = results.filter((r) => !r).length;
console.log(`check-energy-months: ${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
