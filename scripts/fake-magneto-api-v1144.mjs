#!/usr/bin/env node
/**
 * v1.144 fake magneto-api for GET /loadshed/dryrun/trigger.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v1144-not-a-token`
 * (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the method and the path. Query strings are echoed in the log line only.
 * Mode from env FAKE_MODE (default 01_idle_dryrun_boot). An unknown mode exits 2.
 * Bodies are the verbatim TestClient output of magneto-api eacce6b5 (merged v1.143). Not in CI.
 * Records every request (method, path, query, authorization match) in server.seen.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v1144-not-a-token";
export const FIXTURES = [
  "01_dryrun_off",
  "02_cold_boot_no_run",
  "03_warn_run_in_progress",
  "04_hold_reached_raised",
  "05_clear_run_in_progress",
  "06_flap_cap_full",
  "07_slot_freeing_unpruned_expired",
  "08_sample_gap_broken",
  "09_unauthorized_missing_header",
  "10_unauthorized_invalid_token",
];
export const ENGINE_MODE = {
  no_table_live: "no_table_before_tick", no_table_after_tick: "no_table_after_tick",
  bad_table: "bad_table_before_tick", bad_table_after_tick: "bad_table_after_tick",
  link_down_before_tick: "link_down_before_tick", link_down_after_tick: "link_down_after_tick",
  power_stale_before_tick: "power_stale_before_tick", power_stale_after_tick: "power_stale_after_tick",
};
export const MODES = FIXTURES.concat(["no_table_live", "no_table_after_tick", "bad_mode", "bad_table", "bad_table_after_tick", "link_down_before_tick", "link_down_after_tick", "power_stale_before_tick", "power_stale_after_tick", "slow", "401", "403", "404", "500", "502", "503", "badjson", "badshape"]);
const PATHNAME = "/loadshed/dryrun/trigger";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/loadshed-dryrun-trigger-bodies");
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
  if (FIXTURES.includes(mode)) return readFix(mode);
  if (ENGINE_MODE[mode]) return fs.readFileSync(path.join(root, "scripts/fixtures/loadshed-dryrun-trigger-engine/" + ENGINE_MODE[mode] + ".json"));
  if (mode === "bad_mode") {
    const b = JSON.parse(readFix("01_dryrun_off").toString("utf8"));
    b.config_error = "bad_mode";
    return Buffer.from(JSON.stringify(b));
  }
  if (mode === "badjson") return Buffer.from("{");
  if (mode === "badshape") {
    const b = JSON.parse(readFix("03_warn_run_in_progress").toString("utf8"));
    b.extra = 1;
    return Buffer.from(JSON.stringify(b));
  }
  if (BODIES[mode]) return Buffer.from(BODIES[mode]);
  return readFix("03_warn_run_in_progress");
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
  const seen = [];
  const server = http.createServer((req, res) => {
    req.on("error", () => {});
    res.on("error", () => {});
    hits += 1;
    const requestMode = current;
    const raw = req.url || "/";
    const at = raw.indexOf("?");
    const p = at < 0 ? raw : raw.slice(0, at);
    const q = at < 0 ? "" : raw.slice(at + 1);
    seen.push({ method: req.method, path: p, query: q, authOk: req.headers.authorization === "Bearer " + DUMMY });
    console.log("mode=" + requestMode + " " + req.method + " " + p + (q ? "?" + q : ""));
    if (requestMode === "slow") { setTimeout(() => { try { send(res, 200, readFix("03_warn_run_in_progress")); } catch {} }, 8000); return; }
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
  Object.defineProperty(server, "seen", { get() { return seen; } });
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
  const mode = process.env.FAKE_MODE || "03_warn_run_in_progress";
  if (!MODES.includes(mode)) {
    console.log("fake-magneto-api-v1144: unknown FAKE_MODE (use one of: " + MODES.join(", ") + ")");
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log("fake-magneto-api-v1144: mode=" + mode + " on http://" + HOST + ":" + PORT + " (dummy token only)");
  }).catch((e) => {
    console.log("fake-magneto-api-v1144: " + (e && e.message ? e.message : "listen failed"));
    process.exit(1);
  });
}
