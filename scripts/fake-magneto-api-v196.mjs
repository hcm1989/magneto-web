#!/usr/bin/env node
/**
 * v1.96 fake magneto-api for GET /telemetry/mystique/energy/weeks?weeks=N (screenshots and local dev only; not in CI).
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token "dummy-v196-not-a-token" (anything else, or mode 401,
 * is a 401). Never logs headers: one line per request with the mode, the method and the path.
 * weeks must be canonical 1..57 or the answer is the FastAPI-shaped 422. Every other path is 404.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 * Bodies are the verbatim route output of magneto-api 6c966c91 (scripts/fixtures/energy-weeks-bodies/PROVENANCE.tsv).
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
const DUMMY = "dummy-v196-not-a-token";
const MODES = ["ok", "full", "partial", "pending", "decreased", "stale", "vacuous", "w53", "dst-oct", "dst-mar", "zero",
  "401", "old", "wait", "tz", "500", "badshape", "slow"];
const PATHNAME = "/telemetry/mystique/energy/weeks";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/energy-weeks-bodies");
const readFix = (n) => JSON.parse(fs.readFileSync(path.join(FIX, n + ".json"), "utf8"));
const BY_WEEKS = { 8: "ok-8", 13: "ok-13", 26: "young-26", 57: "young-57-first-1012", 1: "weeks-1" };
const SINGLE = { partial: "partial-late-monday", pending: "pending-monday", decreased: "decreased", stale: "stale",
  vacuous: "vacuous-all-unknown", w53: "w53-year-edge", "dst-oct": "dst-oct", "dst-mar": "dst-mar", zero: "zero-kwh" };

const mode = process.env.FAKE_MODE || "ok";
if (!MODES.includes(mode)) {
  console.log("unknown FAKE_MODE " + JSON.stringify(mode) + "; modes: " + MODES.join(" "));
  process.exit(2);
}

function bodyFor(n) {
  if (mode === "full") return n === 57 ? readFix("full-57") : readFix(BY_WEEKS[n] || "ok-8");
  if (SINGLE[mode]) {
    const b = readFix(SINGLE[mode]);
    return b.weeks_requested === n ? b : null;
  }
  return BY_WEEKS[n] ? readFix(BY_WEEKS[n]) : null;
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://" + HOST);
  console.log("mode=" + mode + " " + req.method + " " + u.pathname);
  const send = (code, payload, extra) => {
    res.writeHead(code, { "Content-Type": "application/json", ...(extra || {}) });
    res.end(typeof payload === "string" ? payload : JSON.stringify(payload));
  };
  if (u.pathname !== PATHNAME || mode === "old") return send(404, { detail: "Not Found" });
  if (req.method !== "GET") return send(405, { detail: "Method Not Allowed" });
  if (mode === "401" || req.headers.authorization !== "Bearer " + DUMMY) return send(401, { detail: "Invalid token" }, { "www-authenticate": "Bearer" });
  const raw = u.searchParams.get("weeks");
  const n = raw == null ? 8 : /^(?:[1-9]|[1-4][0-9]|5[0-7])$/.test(raw) ? Number(raw) : null;
  if (n == null) return send(422, { detail: [{ type: "int_parsing", loc: ["query", "weeks"], msg: "fake: canonical 1..57 only" }] });
  if (mode === "wait") return send(503, { detail: "no energy snapshots yet" });
  if (mode === "tz") return send(503, { detail: "timezone unavailable" });
  if (mode === "500") return send(500, { detail: "MAGNETO_API_TOKEN is not configured" });
  const b = bodyFor(n);
  if (mode === "badshape" && b) { delete b.totals; return send(200, b); }
  if (!b) return send(503, { detail: "fake: no fixture for weeks=" + n + " in mode " + mode });
  if (mode === "slow") return setTimeout(() => send(200, b), 3000);
  return send(200, b);
});
server.listen(PORT, HOST, () => console.log("fake magneto-api v196 on http://" + HOST + ":" + PORT + " mode=" + mode));
