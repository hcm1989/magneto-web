# magneto-web

QE CyberHome **Next.js hello** (v0.12) — browser → Magneto FastAPI only.

Architecture: [`asteroid-m@ceabf2b`](https://github.com/hcm1989/asteroid-m/blob/ceabf2b/contracts/architecture.md) · FastAPI closed at [`magneto-api@1358c73`](https://github.com/hcm1989/magneto-api/commit/1358c73). Clients never talk to MQTT, HA, or ESPs.

## What it shows

One page (`app/page.tsx`, Server Component):

| Source | Display |
| --- | --- |
| `GET {MAGNETO_API_BASE_URL}/health` | health status |
| `GET …/telemetry/mystique/power` | Mystique watts (`power_w`) |

Token is injected **server-side** only (`MAGNETO_API_TOKEN` — never `NEXT_PUBLIC_*`).

## Env

Copy `.env.example` → `.env.local` (gitignored):

```bash
MAGNETO_API_BASE_URL=http://192.168.68.109:8000
MAGNETO_API_TOKEN=same-as-pi-/etc/magneto-api.env
```

## Run locally (Helder)

```bash
cp .env.example .env.local   # fill token
npm install
npm run dev                  # http://localhost:3000
```

Bots do **not** deploy to Vercel or the Pi. After merge, Helder runs locally or copies static himself.

## Ready-when

1. On Magneto: `curl` `/health` and bearer `/telemetry/mystique/power` (v0.11 prove).
2. Open http://localhost:3000 — health ok and watt number **match** that curl.

## Out of scope

Tauri, Sentinel, Apocalypse, FastLED, new MQTT leaves, extra FastAPI routes, bot deploy.
