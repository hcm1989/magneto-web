#!/usr/bin/env node
/**
 * One owner for the cockpit title. Fails when a second file spells "Magneto — vN" or "web vN",
 * and when those literals disagree. Edit lib/web-version.mjs.
 *
 *   node scripts/check-web-version.mjs [root]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, ".."));
const OWNER = "lib/web-version.mjs";
const TITLE = /Magneto — v(\d+\.\d+(?:\.\d+)?)/g;
const CITE = /web v(\d+\.\d+(?:\.\d+)?)/g;

function walk(dir, acc) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name.startsWith(".tmp")) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else if (/\.(mjs|cjs|ts|tsx|js|jsx)$/.test(ent.name)) acc.push(p);
  }
}

const files = [];
for (const dir of ["app", "lib", "scripts"]) walk(path.join(root, dir), files);

const hits = [];
for (const file of files) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, "utf8");
  for (const rx of [TITLE, CITE]) {
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(text))) hits.push({ rel, version: m[1] });
  }
}

const versions = [...new Set(hits.map((h) => h.version))].sort();
const outside = hits.filter((h) => h.rel !== OWNER);
let fail = false;

if (versions.length > 1) {
  fail = true;
  console.error(`FAIL title literals disagree: ${versions.join(", ")}`);
  const by = new Map();
  for (const h of hits) {
    if (!by.has(h.rel)) by.set(h.rel, new Set());
    by.get(h.rel).add(h.version);
  }
  for (const [rel, set] of by) console.error(`  ${rel}: ${[...set].sort().join(", ")}`);
}

if (outside.length) {
  fail = true;
  const fileset = [...new Set(outside.map((h) => h.rel))];
  console.error(`FAIL ${outside.length} title literals outside ${OWNER}. Set WEB_VERSION there instead.`);
  for (const rel of fileset) console.error(`  ${rel}`);
}

const ownerPath = path.join(root, OWNER);
if (!fs.existsSync(ownerPath)) {
  fail = true;
  console.error(`FAIL missing ${OWNER}`);
} else if (!/export const WEB_VERSION = "\d+\.\d+(?:\.\d+)?";/.test(fs.readFileSync(ownerPath, "utf8"))) {
  fail = true;
  console.error(`FAIL ${OWNER} must export WEB_VERSION as one string`);
}

const pagePath = path.join(root, "app/page.tsx");
if (fs.existsSync(pagePath)) {
  const page = fs.readFileSync(pagePath, "utf8");
  const usesOwner =
    page.includes('from "@/lib/web-version.mjs"') &&
    page.includes("PAGE_TITLE") &&
    page.includes("VERSION_CITE");
  if (!usesOwner) {
    fail = true;
    console.error("FAIL app/page.tsx must render PAGE_TITLE and VERSION_CITE from lib/web-version.mjs");
  }
}

if (fail) process.exit(1);
const owned = fs.readFileSync(ownerPath, "utf8").match(/export const WEB_VERSION = "([^"]+)";/);
console.log(`check-web-version: ${OWNER} owns ${owned[1]}`);
