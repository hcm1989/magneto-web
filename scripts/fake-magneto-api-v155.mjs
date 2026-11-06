#!/usr/bin/env node
/**
 * v1.55 Windows-proof stub (NOT in CI): a fake magneto-api for GET /telemetry/mystique/energy/cost.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v155-not-a-token` (anything else, or
 * mode 401, → 401). Never logs headers: one line per request with the mode and the path.
 * Mode from env FAKE_MODE: ok | partial | missing | schema2 | 401 | 404 | 500 | 503 | 504 | badjson | slow
 * (slow waits 8 s, longer than the web's 5 s timeout).
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
const DUMMY = "dummy-v155-not-a-token";
const MODES = ["ok", "partial", "missing", "schema2", "401", "404", "500", "503", "504", "badjson", "slow"];
const mode = process.env.FAKE_MODE || "ok";
if (!MODES.includes(mode)) {
  console.log(`fake-magneto-api-v155: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
  process.exit(2);
}

const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "energy-cost-bodies");
const readFx = (name) => fs.readFileSync(path.join(fx, name + ".json"), "utf8");
const COST = "/telemetry/mystique/energy/cost";

function send(res, status, text) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(text);
}

function okBody(reqUrl) {
  let days = "7";
  try {
    days = new URL(reqUrl, "http://127.0.0.1").searchParams.get("days") || "7";
  } catch {
    days = "7";
  }
  return readFx(days === "31" ? "happy-31" : "happy-7");
}

const server = http.createServer((req, res) => {
  const raw = req.url || "/";
  const p = raw.split("?")[0];
  console.log(`mode=${mode} ${req.method} ${p}`);
  if (req.method !== "GET" || p !== COST) return send(res, 404, '{"detail":"Not Found"}');
  if (req.headers.authorization !== "Bearer " + DUMMY || mode === "401") return send(res, 401, '{"detail":"unauthorized"}');
  if (mode === "404") return send(res, 404, '{"detail":"Not Found"}');
  if (mode === "500") return send(res, 500, '{"detail":"internal error"}');
  if (mode === "503") return send(res, 503, '{"detail":"no energy days yet"}');
  if (mode === "504") return send(res, 504, '{"detail":"energy_wh stale: link"}');
  if (mode === "badjson") return send(res, 200, "{not json");
  if (mode === "partial") return send(res, 200, readFx("partial"));
  if (mode === "missing") return send(res, 200, readFx("missing"));
  let text = okBody(raw);
  if (mode === "schema2") {
    const o = JSON.parse(text);
    o.schema_version = 2;
    text = JSON.stringify(o);
  }
  if (mode === "slow") {
    setTimeout(() => send(res, 200, text), 8000);
    return;
  }
  return send(res, 200, text);
});

server.listen(PORT, HOST, () => {
  console.log(`fake-magneto-api-v155: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
});
