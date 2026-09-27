# magneto-web

QE CyberHome **Next.js** client — browser → Magneto FastAPI only.

Architecture: [`asteroid-m@ceabf2b`](https://github.com/hcm1989/asteroid-m/blob/ceabf2b/contracts/architecture.md) · magneto-api **v0.26** @ [`4528c85`](https://github.com/hcm1989/magneto-api/commit/4528c85) · Mystique freeze [`08b1675`](https://github.com/hcm1989/asteroid-m/commit/08b1675) + energy_wh scale amend [`d54092c`](https://github.com/hcm1989/asteroid-m/commit/d54092c) · Apocalypse freeze [`6eed42b`](https://github.com/hcm1989/asteroid-m/commit/6eed42b) · web **v0.27** (pattern v0.17 `4435b72` / v0.20 `25f0508` / v0.24 `a6f755d`).

## What it shows

| UI | Source |
| --- | --- |
| Health | `GET /health` |
| Mystique watts | `GET /telemetry/mystique/power` |
| Mystique voltage | `GET /telemetry/mystique/voltage` → `voltage_v`, shown `toFixed(2)` V |
| Mystique current | `GET /telemetry/mystique/current` → `current_a`, shown `toFixed(3)` A |
| Mystique frequency | `GET /telemetry/mystique/frequency` → `frequency_hz`, shown `toFixed(2)` Hz |
| Mystique energy | `GET /telemetry/mystique/energy` → `energy_kwh` (API: `round(energy_wh / 1000, 3)`), shown `toFixed(3)` kWh |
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

## Ready-when (v0.27)

Browser **Mystique voltage / current / frequency / energy** cards (grouped right after Mystique power) match the Pi curls (Helder, Windows):

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
for p in voltage current frequency energy; do
  curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
    http://192.168.68.109:8000/telemetry/mystique/$p; echo; done
```

- Each card equals its curl (readings refresh ~10 s — allow one update). Energy card shows `energy_kwh` with 3 decimals.
- Wrong token: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, health stays `ok`; restore it.
- API stopped: Helder runs `sudo systemctl stop magneto-api` on the Pi → every card shows the fetch error; `sudo systemctl start magneto-api` → refresh.
- Regression: the nine existing cards (health, Mystique power, Sabretooth status + DHT, Sentinel door / manual / auto / cmd_230v, Apocalypse status) still match their Pi curls.

| Case | Voltage | Current | Frequency | Energy |
| --- | --- | --- | --- | --- |
| 200 | `230.15 V` (`toFixed(2)`) | `1.234 A` (`toFixed(3)`) | `50.01 Hz` (`toFixed(2)`) | `6120.800 kWh` (`toFixed(3)` of `energy_kwh`) |
| 503 | `no voltage_v yet (FastAPI 503)` | `no current_a yet (FastAPI 503)` | `no frequency_hz yet (FastAPI 503)` | `no energy_wh yet (FastAPI 503)` |
| other HTTP | `mystique voltage HTTP <n>` | `mystique current HTTP <n>` | `mystique frequency HTTP <n>` | `mystique energy HTTP <n>` |
| invalid payload (not a finite number; energy needs both fields) | `invalid mystique voltage payload` | `invalid mystique current payload` | `invalid mystique frequency payload` | `invalid mystique energy payload` |
| unreachable | error message (Node: `fetch failed`), fallback `mystique voltage fetch failed` | … `mystique current fetch failed` | … `mystique frequency fetch failed` | … `mystique energy fetch failed` |

All four: 401 → `unauthorized (check MAGNETO_API_TOKEN)`; token missing → `MAGNETO_API_TOKEN is not set`. Errors in red (`#f0a8a8`); one failing card never breaks the others.

## Out of scope (v0.27)

magneto-api / desktop / HA / firmware changes, new MQTT topics, writes, bot install on Windows. Mystique power card unchanged (raw value). Kept as-is: no fetch timeout, no `server-only` guard. The energy card only displays the API's `energy_kwh`; any source-scale issue is fixed outside magneto-web.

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
