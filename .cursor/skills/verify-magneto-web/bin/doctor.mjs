#!/usr/bin/env node
/** Read-only. Exit 0 only when this run's Next is serving the cockpit from a loopback API. */
import fs from "node:fs";
import http from "node:http";

const dir = process.env.VERIFY_DIR || "/tmp/verify-magneto-web";
const base = process.env.MAGNETO_API_BASE_URL || "";
const web = process.env.VERIFY_WEB_URL || "http://127.0.0.1:3456";

function fail(msg) {
  console.error(`doctor FAIL ${msg}`);
  process.exit(1);
}

let host = "";
try {
  host = new URL(base).hostname;
} catch {
  fail(`MAGNETO_API_BASE_URL is not a URL: ${base || "(empty)"}`);
}
if (host !== "127.0.0.1" && host !== "localhost") {
  fail(`API host ${host} is not loopback. Refusing the Pi and any other host.`);
}
if (base.includes("192.168.68.109")) fail("API URL points at the Pi");

for (const name of ["stub.pid", "next.pid"]) {
  const file = `${dir}/${name}`;
  if (!fs.existsSync(file)) fail(`missing ${file}`);
  const pid = Number(fs.readFileSync(file, "utf8").trim());
  try {
    process.kill(pid, 0);
  } catch {
    fail(`${name} ${pid} is not running`);
  }
}

const html = await new Promise((resolve, reject) => {
  http
    .get(web, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    })
    .on("error", reject);
});

if (!html.includes("Magneto — v1.22")) fail(`cockpit title missing at ${web}`);
if (!html.includes('id="cockpit-cards"')) fail("cockpit cards missing");
console.log(`doctor ok ${web} api ${base}`);
