#!/usr/bin/env node
/**
 * v1.68 fake magneto-api for GET /telemetry/sabretooth/link-health.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v168-not-a-token`
 * (anything else, or mode 401, → 401). Never logs headers: one line per request
 * with the mode and the path. Recorded 200 bodies (ok, building, boot, truncated)
 * are the fixture files, byte for byte. Synthetic modes edit online-complete once
 * each. Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v168-not-a-token";
export const MODES = ["ok", "building", "boot", "truncated", "absent", "negative", "sum", "401", "404"];
const FILE_OF = {
  ok: "online-complete",
  building: "online-building",
  boot: "boot-never-seen-down",
  truncated: "truncated",
};
const PATHNAME = "/telemetry/sabretooth/link-health";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BODY_DIR = path.join(root, "scripts/fixtures/link-health-bodies");
const KEYS4 = ["online_s", "offline_s", "unknown_s", "api_link_down_s"];
const BODY_401 = '{"detail":"Invalid token"}';
const BODY_404 = '{"detail":"Not Found"}';

export function recordedBytes(name) {
  return fs.readFileSync(path.join(BODY_DIR, `${name}.json`));
}

function jsonEdit(buf, fn) {
  const data = JSON.parse(buf.toString("utf8"));
  fn(data);
  return Buffer.from(JSON.stringify(data));
}

/** One fixed edit of the online-complete bytes. Recorded modes are not edited. */
export function syntheticBytes(mode, base) {
  if (mode === "absent") {
    return jsonEdit(base, (b) => {
      for (const w of ["1h", "24h"]) for (const k of KEYS4) delete b.windows[w][k];
      delete b.windows["24h"].sessions.last_s;
      delete b.windows["24h"].sessions.min_s;
    });
  }
  if (mode === "negative") return jsonEdit(base, (b) => { b.windows["1h"].offline_s = -1; });
  if (mode === "sum") return jsonEdit(base, (b) => { b.windows["1h"].online_s = 3481; });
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
  const recorded = Object.fromEntries(Object.entries(FILE_OF).map(([k, name]) => [k, recordedBytes(name)]));
  const base = recorded.ok;
  const synthetic = {
    absent: syntheticBytes("absent", base),
    negative: syntheticBytes("negative", base),
    sum: syntheticBytes("sum", base),
  };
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
    if (recorded[requestMode]) return send(res, 200, recorded[requestMode]);
    if (synthetic[requestMode]) return send(res, 200, synthetic[requestMode]);
    return send(res, 404, BODY_404);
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
    console.log(`fake-magneto-api-v168: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log(`fake-magneto-api-v168: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
  }).catch((e) => {
    console.log(`fake-magneto-api-v168: ${e && e.message ? e.message : "listen failed"}`);
    process.exit(1);
  });
}
