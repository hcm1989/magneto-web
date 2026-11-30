#!/usr/bin/env node
/**
 * v1.81 fake magneto-api for GET /state/persist.
 * Copy of scripts/fake-magneto-api-v177.mjs with the v1.81 dummy token and modes.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v181-not-a-token`
 * (anything else, or mode 401, → 401). Never logs headers: one line per request
 * with the mode and the path. Anything other than /state/persist is 404.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 * Not in CI.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v181-not-a-token";
export const MODES = [
  "ok", "fresh", "disabled", "failed", "recovered", "hostile",
  "badkind", "missing", "401", "404", "500", "503", "slow", "badjson",
];
const PATHNAME = "/state/persist";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/state-persist-bodies");
const BODY_401 = '{"detail":"Invalid token"}';
const BODY_404 = '{"detail":"Not Found"}';
const BODY_500 = '{"detail":"error"}';
const BODY_503 = '{"detail":"unavailable"}';

function readFix(name) {
  return JSON.parse(fs.readFileSync(path.join(FIX, name + ".json"), "utf8"));
}

/** Mode ok is the verbatim after_ok body with the bigger display counts from the prove table. */
function okBody() {
  const b = readFix("ok");
  b.writes_ok = 1234;
  b.writes_failed = 0;
  b.bytes_last = 12300;
  b.bytes_total = 4100000;
  b.last_write_age_s = 42;
  return b;
}

/** Mode recovered keeps the verbatim body and shows the cumulative count 3. */
function recoveredBody() {
  const b = readFix("recovered");
  b.writes_failed = 3;
  return b;
}

function badKindBody() {
  const b = readFix("ok");
  b.writes_ok = "1";
  return b;
}

function missingBody() {
  const b = readFix("ok");
  delete b.last_error_t;
  return b;
}

export function bodyFor(mode) {
  if (mode === "ok") return okBody();
  if (mode === "fresh") return readFix("fresh");
  if (mode === "disabled") return readFix("disabled");
  if (mode === "failed") return readFix("failed");
  if (mode === "recovered") return recoveredBody();
  if (mode === "hostile") return readFix("hostile");
  if (mode === "badkind") return badKindBody();
  if (mode === "missing") return missingBody();
  return null;
}

function send(res, status, body, extra) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...(extra || {}),
  };
  res.writeHead(status, headers);
  res.end(body);
}

function refuse(host) {
  if (host !== "127.0.0.1") {
    const err = new Error("fake host must be loopback");
    err.code = "BAD_HOST";
    throw err;
  }
}

export function createFake(mode) {
  refuse(HOST);
  if (!MODES.includes(mode)) {
    const err = new Error("unknown FAKE_MODE");
    err.code = "BAD_MODE";
    throw err;
  }
  let current = mode;
  let hits = 0;
  const server = http.createServer((req, res) => {
    req.on("error", () => {});
    res.on("error", () => {});
    hits += 1;
    const requestMode = current;
    const raw = req.url || "/";
    const p = raw.split("?")[0];
    console.log(`mode=${requestMode} ${req.method} ${p}`);
    if (req.method !== "GET" || p !== PATHNAME || requestMode === "404") {
      return send(res, 404, BODY_404);
    }
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") {
      return send(res, 401, BODY_401, { "WWW-Authenticate": "Bearer" });
    }
    if (requestMode === "500") return send(res, 500, BODY_500);
    if (requestMode === "503") return send(res, 503, BODY_503);
    if (requestMode === "badjson") return send(res, 200, "{");
    const json = bodyFor(requestMode);
    if (!json) return send(res, 404, BODY_404);
    if (requestMode === "slow") {
      setTimeout(() => send(res, 200, JSON.stringify(json)), 6000);
      return;
    }
    return send(res, 200, JSON.stringify(json));
  });
  server.setMode = (next) => {
    if (!MODES.includes(next)) {
      const err = new Error("unknown FAKE_MODE");
      err.code = "BAD_MODE";
      throw err;
    }
    current = next;
  };
  Object.defineProperty(server, "hits", { get() { return hits; } });
  return server;
}

export function listenFake(mode, port = PORT, host = HOST) {
  refuse(host);
  const server = createFake(mode);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      if (!addr || typeof addr === "string" || addr.address !== HOST) {
        server.close();
        reject(new Error("fake did not bind 127.0.0.1"));
        return;
      }
      resolve(server);
    });
  });
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invoked) {
  const mode = process.env.FAKE_MODE || "ok";
  if (!MODES.includes(mode)) {
    console.log(`fake-magneto-api-v181: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log(`fake-magneto-api-v181: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
  }).catch((e) => {
    console.log(`fake-magneto-api-v181: ${e && e.message ? e.message : "listen failed"}`);
    process.exit(1);
  });
}
