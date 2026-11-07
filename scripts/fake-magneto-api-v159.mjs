#!/usr/bin/env node
/**
 * v1.59 Windows-proof stub (NOT in CI): a fake magneto-api for
 * GET /telemetry/mystique/power/continuity.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v159-not-a-token`
 * (anything else, or mode 401, → 401). Never logs headers: one line per request
 * with the mode and the path.
 * Mode from env FAKE_MODE: ok | truncated | stale_tail | schema2 | 401 | 404 | 400 | 500 | 503 | 504 | badjson | slow
 * (slow waits 8 s, longer than the web's 5 s timeout). 503 is the empty-history detail.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
const DUMMY = "dummy-v159-not-a-token";
const MODES = ["ok", "truncated", "stale_tail", "schema2", "401", "404", "400", "500", "503", "504", "badjson", "slow"];
const mode = process.env.FAKE_MODE || "ok";
if (!MODES.includes(mode)) {
  console.log(`fake-magneto-api-v159: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
  process.exit(2);
}

const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "continuity-bodies");
const readFx = (name) => fs.readFileSync(path.join(fx, name + ".json"), "utf8");
const PATHNAME = "/telemetry/mystique/power/continuity";

function send(res, status, text) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(text);
}

function windowOk(reqUrl) {
  try {
    const raw = new URL(reqUrl, "http://127.0.0.1").searchParams.get("window_s");
    if (raw == null) return true;
    if (!/^[0-9]+$/.test(raw)) return false;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 60 && n <= 3600;
  } catch {
    return false;
  }
}

const server = http.createServer((req, res) => {
  const raw = req.url || "/";
  const p = raw.split("?")[0];
  console.log(`mode=${mode} ${req.method} ${p}`);
  if (req.method !== "GET" || p !== PATHNAME) return send(res, 404, '{"detail":"Not Found"}');
  if (req.headers.authorization !== "Bearer " + DUMMY || mode === "401") return send(res, 401, '{"detail":"unauthorized"}');
  if (mode === "404") return send(res, 404, '{"detail":"Not Found"}');
  if (mode === "400") return send(res, 400, '{"detail":"bad window_s"}');
  if (mode === "500") return send(res, 500, '{"detail":"internal error"}');
  if (mode === "503") return send(res, 503, '{"detail":"no power_w history yet"}');
  if (mode === "504") return send(res, 504, '{"detail":"gateway timeout"}');
  if (mode === "badjson") return send(res, 200, "{not json");
  if (!windowOk(raw)) return send(res, 422, '{"detail":"window_s out of range"}');
  const name = mode === "truncated" ? "truncated" : mode === "stale_tail" ? "stale_tail" : mode === "schema2" ? "schema2" : "ok";
  const text = readFx(name);
  if (mode === "slow") {
    setTimeout(() => send(res, 200, text), 8000);
    return;
  }
  return send(res, 200, text);
});

server.listen(PORT, HOST, () => {
  console.log(`fake-magneto-api-v159: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
});
