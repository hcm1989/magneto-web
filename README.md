# magneto-web

QE CyberHome **Next.js** client — browser → Magneto FastAPI only.

Architecture: [`asteroid-m@ceabf2b`](https://github.com/hcm1989/asteroid-m/blob/ceabf2b/contracts/architecture.md) · magneto-api **v0.23** @ [`de48dbe`](https://github.com/hcm1989/magneto-api/commit/de48dbe) · freeze [`6eed42b`](https://github.com/hcm1989/asteroid-m/commit/6eed42b) (Apocalypse status) · web **v0.24** (pattern v0.17 `4435b72` / v0.20 `25f0508`).

## What it shows

| UI | Source |
| --- | --- |
| Health | `GET /health` |
| Mystique watts | `GET /telemetry/mystique/power` |
| Sabretooth status | `GET /telemetry/sabretooth/status` |
| Sabretooth DHT | `GET /telemetry/sabretooth/dht` |
| Sentinel door | `GET /telemetry/sabretooth/sentinel/door` → `door` OPEN\|CLOSED |
| Sentinel manual | `GET /telemetry/sabretooth/sentinel/manual` → `manual` ON\|OFF |
| Sentinel auto | `GET /telemetry/sabretooth/sentinel/auto` → `auto` ON\|OFF |
| Sentinel cmd_230v | `GET /telemetry/sabretooth/sentinel/cmd-230v` → `cmd_230v` ON\|OFF |
| Apocalypse status | `GET /telemetry/apocalypse/status` → `status` online\|offline |

Server Components only (`lib/magneto.ts`). Token never reaches the browser (`MAGNETO_API_TOKEN` — never `NEXT_PUBLIC_*`).

## Env

`.env.local` (gitignored):

```
MAGNETO_API_BASE_URL=http://192.168.68.109:8000
MAGNETO_API_TOKEN=same-as-pi
```

## Run locally (Helder — Windows)

```bash
npm install
npm run dev   # http://localhost:3000
```

Bots do **not** install on Windows, deploy to Vercel, or the Pi. Helder merges and runs `npm run dev` himself.

## Ready-when (v0.24)

Browser **Apocalypse status** card matches the Pi curl (Helder, Windows):

```bash
git pull && npm install && npm run dev        # open http://localhost:3000
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/apocalypse/status   # card must match
```

| Case | Card shows |
| --- | --- |
| 200 online | `online` (green) |
| 200 offline (incl. LWT ~90 s after Jetson power loss) | `offline` (red) |
| 503 | `no apocalypse status yet (FastAPI 503)` |
| 401 | `unauthorized (check MAGNETO_API_TOKEN)` |
| other HTTP | `apocalypse status HTTP <n>` |
| bad payload | `invalid apocalypse status payload` |
| token missing | `MAGNETO_API_TOKEN is not set` |
| API unreachable | fetch error message (Node: `fetch failed`) |

- Optional, non-blocking: on the Jetson `sudo systemctl stop apocalypse-status` (or pull power, wait ~90 s for LWT) → refresh → `offline`, matching curl; start it again → `online`.
- Error state: wrong `MAGNETO_API_TOKEN` in `.env.local` + restart `npm run dev` → bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, health stays `ok`; restore it. Or `sudo systemctl stop magneto-api` on the Pi → every card shows the fetch error; start it again.
- Regression: health, Mystique watts, Sabretooth status + DHT, and the four Sentinel cards still match their Pi curls.
- 503 is only visible in the brief window after an API restart before the retained value arrives; not a practical manual check (same code path as Sabretooth status).

## Out of scope (v0.24)

Tauri/desktop, magneto-api changes, new MQTT topics, writes, OpenClaw / Frigate / Ollama, bot apply / install on Windows. Kept as-is (non-blocking): no fetch timeout, no `server-only` import guard.

## Ready-when (v0.20)

Browser Sentinel cards match Pi curls:

```bash
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/door
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/manual
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/auto
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/cmd-230v
```

Existing cards still ok — health, Mystique watts, Sabretooth status + DHT match prior Pi curls.

## Out of scope (v0.20)

Other 20 Sentinel leaves, new magneto-api routes, MQTT in the client, Tauri/desktop, HA, firmware, bot deploy / Windows install.
