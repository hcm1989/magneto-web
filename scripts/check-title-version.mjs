#!/usr/bin/env node
/**
 * CI: page title, h1 and subtitle equal package.json version.
 * Built-ins only. Optional --root=<absolute directory>.
 */
import fs from "node:fs";
import path from "node:path";

const selfPath = path.resolve(process.argv[1]);
const here = path.dirname(selfPath);
const MARK = "Magneto \u2014 v";

function resolveRoot(argv) {
  let root = path.resolve(here, "..");
  for (const arg of argv) {
    if (!arg.startsWith("--root=")) continue;
    const value = arg.slice("--root=".length);
    if (!path.isAbsolute(value)) return null;
    root = value;
  }
  return root;
}

function readText(root, rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function countOf(src, needle) {
  let count = 0;
  let from = 0;
  while (from <= src.length) {
    const at = src.indexOf(needle, from);
    if (at < 0) return count;
    count += 1;
    from = at + needle.length;
  }
  return count;
}

function metadataValues(src) {
  const re = /export const metadata: Metadata = \{ title: "([^"]*)" \};/g;
  const values = [];
  for (const match of src.matchAll(re)) values.push(match[1]);
  return values;
}

function predMeta(src, version) {
  const values = metadataValues(src);
  return values.length === 1 && values[0] === MARK + version;
}

function h1Texts(src) {
  const re = /<h1\b[^>]*>([\s\S]*?)<\/h1>/g;
  const texts = [];
  for (const match of src.matchAll(re)) texts.push(match[1].trim());
  return texts;
}

function predH1(src, version) {
  const texts = h1Texts(src);
  return countOf(src, "<h1") === 1 && texts.length === 1 && texts[0] === MARK + version;
}

function subtitleMatches(src) {
  const re = /web v[0-9][^)]*\)/g;
  return [...src.matchAll(re)].map((match) => match[0]);
}

function predSub(src, version) {
  const matches = subtitleMatches(src);
  return matches.length === 1 && matches[0] === "web v" + version + ")";
}

function predLayout(src) {
  return countOf(src, 'title: "Magneto",') === 1;
}

function versionToken(after, version) {
  if (!after.startsWith(version)) return false;
  const next = after.charAt(version.length);
  return next === "" || !/[0-9.]/.test(next);
}

function predStale(src, version) {
  let from = 0;
  while (from <= src.length) {
    const at = src.indexOf(MARK, from);
    if (at < 0) break;
    if (!versionToken(src.slice(at + MARK.length), version)) return false;
    from = at + MARK.length;
  }
  if (src.includes('title: "' + MARK + "1.")) return false;
  return true;
}

function predLock(lock, version) {
  const pkg = lock && lock.packages && lock.packages[""];
  return !!lock && lock.version === version && !!pkg && pkg.version === version;
}

function predSelf(version) {
  const goodTitle = 'export const metadata: Metadata = { title: "' + MARK + version + '" };';
  const goodH1 = "<h1>" + MARK + version + "</h1>";
  const goodSub = "web v" + version + ")";
  const canon = goodTitle + "\n" + goodH1 + "\n" + goodSub;
  if (!predMeta(canon, version) || !predH1(canon, version) || !predSub(canon, version)) return false;
  const badTitle = 'export const metadata: Metadata = { title: "' + MARK + "0.13.0" + '" };\n' + goodH1 + "\n" + goodSub;
  const badH1 = goodTitle + "\n<h1>" + MARK + "1.59</h1>\n" + goodSub;
  const badSub = goodTitle + "\n" + goodH1 + "\nweb v1.59)";
  if (predMeta(badTitle, version)) return false;
  if (predH1(badH1, version)) return false;
  if (predSub(badSub, version)) return false;
  return true;
}

function predCi(src) {
  return countOf(src, "node scripts/check-title-version.mjs") === 1;
}

function hygienePatterns() {
  const escDot = "\\.";
  const raw = [
    "MAGNETO_" + "API_" + "TOKEN=",
    "Bear" + "er ",
    "dummy-" + "v[0-9]+-not-a-token",
    "process" + escDot + "env",
    "NEXT_" + "PUBLIC",
    "192" + escDot + "168" + escDot,
    escDot + "env",
  ];
  return raw.map((item) => new RegExp(item));
}

function titleLines(page) {
  const picked = [];
  for (const line of page.split("\n")) {
    if (line.includes('export const metadata: Metadata = { title: "')) picked.push(line);
    else if (line.includes(MARK)) picked.push(line);
    else if (/web v[0-9]/.test(line)) picked.push(line);
  }
  return picked;
}

function predHygiene(page, selfSrc) {
  const picked = titleLines(page);
  if (picked.length !== 3) return false;
  const blob = picked.join("\n") + "\n" + selfSrc;
  for (const re of hygienePatterns()) {
    re.lastIndex = 0;
    if (re.test(blob)) return false;
  }
  return true;
}

function report(id, name, ok) {
  console.log(id + " " + name + " " + (ok ? "PASS" : "FAIL"));
  return ok ? 1 : 0;
}

function failAll() {
  const names = [
    ["T1", "semver"],
    ["T2", "metadata-title"],
    ["T3", "h1"],
    ["T4", "subtitle"],
    ["T5", "layout"],
    ["T6", "no-stale-title"],
    ["T7", "lock"],
    ["T8", "self-test"],
    ["T9", "ci"],
    ["T10", "hygiene"],
  ];
  for (const [id, name] of names) report(id, name, false);
  console.log("check-title-version: 0/10 PASS");
  process.exit(1);
}

function main() {
  const root = resolveRoot(process.argv.slice(2));
  if (root === null) failAll();

  let version = null;
  try {
    const pkg = JSON.parse(readText(root, "package.json"));
    if (typeof pkg.version === "string") version = pkg.version;
  } catch {
    version = null;
  }

  let page = null;
  try {
    page = readText(root, "app/page.tsx");
  } catch {
    page = null;
  }

  let layout = null;
  try {
    layout = readText(root, "app/layout.tsx");
  } catch {
    layout = null;
  }

  let lock = null;
  try {
    lock = JSON.parse(readText(root, "package-lock.json"));
  } catch {
    lock = null;
  }

  let ci = null;
  try {
    ci = readText(root, ".github/workflows/ci.yml");
  } catch {
    ci = null;
  }

  let selfSrc = null;
  try {
    selfSrc = fs.readFileSync(selfPath, "utf8");
  } catch {
    selfSrc = null;
  }

  const semver = typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version);
  let passed = 0;
  passed += report("T1", "semver", semver);
  passed += report("T2", "metadata-title", semver && page !== null && predMeta(page, version));
  passed += report("T3", "h1", semver && page !== null && predH1(page, version));
  passed += report("T4", "subtitle", semver && page !== null && predSub(page, version));
  passed += report("T5", "layout", layout !== null && predLayout(layout));
  passed += report("T6", "no-stale-title", semver && page !== null && predStale(page, version));
  passed += report("T7", "lock", semver && predLock(lock, version));
  passed += report("T8", "self-test", semver && predSelf(version));
  passed += report("T9", "ci", ci !== null && predCi(ci));
  passed += report("T10", "hygiene", page !== null && selfSrc !== null && predHygiene(page, selfSrc));
  console.log("check-title-version: " + passed + "/10 PASS");
  process.exit(passed === 10 ? 0 : 1);
}

main();
