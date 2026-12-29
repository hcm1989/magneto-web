#!/usr/bin/env node
/**
 * v1.138 fake magneto-api for GET /loadshed/dryrun/active.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v1138-not-a-token`
 * (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the method and the path. Query strings are echoed in the log line only.
 * Mode from env FAKE_MODE (default 01_idle_dryrun_boot). An unknown mode exits 2.
 * Bodies are the verbatim TestClient output of magneto-api c1515b57. Not in CI.
 * LOADSHED_ACTIVE_NO_TABLE_REFERENCE is the single source of the 385-byte no_table body.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v1138-not-a-token";
export const LOADSHED_ACTIVE_NO_TABLE_REFERENCE = Buffer.from(
  '{"schema_version":1,"mode":"dryrun","config_error":null,"table_n":0,"gate":"no_table","held_reason":"no_table","dryrun":true,"as_of":1792000000.0,"active_n":0,"settle_s":15.0,"restore_cooldown_s":120.0,"clear_hold_s":60.0,"max_gap_s":6.0,"last_shed_age_s":null,"last_restore_age_s":null,"next_restore_k":null,"restore_blockers":[],"restore_ready":false,"min_on_blocked":[],"active":[]}',
);
export const FIXTURES = [
  "01_idle_dryrun_boot",
  "02_mode_off_empty",
  "03_single_active_raised",
  "04_multiple_active_raised",
  "05_priority_min_on_skip",
  "06_restore_cooldown_blocked",
  "07_min_off_blocked",
  "08_gate_held_frozen_non_mutating",
  "09_unauthorized_missing_header",
  "10_unauthorized_invalid_token",
];
export const MODES = FIXTURES.concat(["no_table", "401", "403", "404", "500", "502", "503", "badjson", "badshape"]);
const PATHNAME = "/loadshed/dryrun/active";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/loadshed-dryrun-active-bodies");
const BODIES = {
  401: '{"detail":"Missing or invalid Authorization header"}',
  403: '{"detail":"Forbidden"}',
  404: '{"detail":"Not Found"}',
  500: '{"detail":"MAGNETO_API_TOKEN is not configured"}',
  502: "Bad Gateway",
  503: '{"detail":"waiting"}',
};

function readFix(name) {
  return fs.readFileSync(path.join(FIX, name + ".json"));
}

function statusFor(mode) {
  if (mode === "09_unauthorized_missing_header" || mode === "10_unauthorized_invalid_token" || mode === "401") return 401;
  if (mode === "403") return 403;
  if (mode === "404") return 404;
  if (mode === "500") return 500;
  if (mode === "502") return 502;
  if (mode === "503") return 503;
  return 200;
}

export function bodyFor(mode) {
  if (mode === "no_table") return LOADSHED_ACTIVE_NO_TABLE_REFERENCE;
  if (FIXTURES.includes(mode)) return readFix(mode);
  if (mode === "badjson") return Buffer.from("{");
  if (mode === "badshape") {
    const b = JSON.parse(readFix("01_idle_dryrun_boot").toString("utf8"));
    b.extra = 1;
    return Buffer.from(JSON.stringify(b));
  }
  if (BODIES[mode]) return Buffer.from(BODIES[mode]);
  return readFix("01_idle_dryrun_boot");
}

function send(res, status, body, extra) {
  res.writeHead(status, { "Content-Type": "application/json", ...(extra || {}) });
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
    const at = raw.indexOf("?");
    const p = at < 0 ? raw : raw.slice(0, at);
    const q = at < 0 ? "" : raw.slice(at + 1);
    console.log("mode=" + requestMode + " " + req.method + " " + p + (q ? "?" + q : ""));
    if (req.method !== "GET" || p !== PATHNAME || requestMode === "404") return send(res, 404, BODIES[404]);
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401" || requestMode === "09_unauthorized_missing_header") {
      return send(res, 401, requestMode === "10_unauthorized_invalid_token" ? readFix("10_unauthorized_invalid_token") : BODIES[401], { "WWW-Authenticate": "Bearer" });
    }
    if (requestMode === "10_unauthorized_invalid_token") return send(res, 401, readFix("10_unauthorized_invalid_token"));
    return send(res, statusFor(requestMode), bodyFor(requestMode));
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
  const mode = process.env.FAKE_MODE || "01_idle_dryrun_boot";
  if (!MODES.includes(mode)) {
    console.log("fake-magneto-api-v1138: unknown FAKE_MODE (use one of: " + MODES.join(", ") + ")");
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log("fake-magneto-api-v1138: mode=" + mode + " on http://" + HOST + ":" + PORT + " (dummy token only)");
  }).catch((e) => {
    console.log("fake-magneto-api-v1138: " + (e && e.message ? e.message : "listen failed"));
    process.exit(1);
  });
}
