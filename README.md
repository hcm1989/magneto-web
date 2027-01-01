# magneto-web

QE CyberHome **Next.js** client — browser → Magneto FastAPI only.

Architecture: [`asteroid-m@ceabf2b`](https://github.com/hcm1989/asteroid-m/blob/ceabf2b/contracts/architecture.md) · magneto-api **v0.54** @ [`c39cb6a`](https://github.com/hcm1989/magneto-api/commit/c39cb6a) · Sentinel freeze [`44702c4`](https://github.com/hcm1989/asteroid-m/commit/44702c4) · Mystique freeze [`08b1675`](https://github.com/hcm1989/asteroid-m/commit/08b1675) + energy_wh scale amend [`d54092c`](https://github.com/hcm1989/asteroid-m/commit/d54092c) · Apocalypse freeze [`6eed42b`](https://github.com/hcm1989/asteroid-m/commit/6eed42b) · Sabretooth producer [`56c4e62`](https://github.com/hcm1989/sabretooth/commit/56c4e62) · web **v0.70** (pattern v0.66 `1d8138e` / v0.65 `edeb93b` / v0.64 `286314e` / v0.63 `bd3211d` / v0.62 `7d0c3f2` / v0.61 `463228c` / v0.60 `a440960` / v0.17 `4435b72` / v0.20 `25f0508` / v0.24 `a6f755d` / v0.27 `a6fdaef` / v0.30 `b64463b` / v0.33 `08bf665` / v0.36 `d41d4b5` / v0.39 `b861de8` / v0.42 `73cecda` / v0.44 `bf1b42b` / v0.48 `2661d3d` / v0.51 `d572f38` / v0.52 `34bce8d` / v0.56 `d088636` / v0.57 `457c542` / v0.58 `9808d34`).

## What it shows

| UI | Source |
| --- | --- |
| Mission strip | MQTT · Mystique · Sabretooth · Sentinel · Apocalypse (order v0.64; MQTT←`/health` · Mystique←power · Sabretooth←status · Sentinel←24 ok-count · Apocalypse←status; no extra GETs) |
| Health | `GET /health` |
| Events (timeline) | `GET /events` (display-only group last) |
| Mystique watts | `GET /telemetry/mystique/power` |
| Mystique power stats | `GET /telemetry/mystique/power/stats` (api 0.116.0; own 30 s chain via `/api/power-stats`; 15 min or 1 h; read-only; package 0.13.0) |
| Mystique voltage | `GET /telemetry/mystique/voltage` → `voltage_v`, shown `toFixed(2)` V |
| Mystique current | `GET /telemetry/mystique/current` → `current_a`, shown `toFixed(3)` A |
| Mystique frequency | `GET /telemetry/mystique/frequency` → `frequency_hz`, shown `toFixed(2)` Hz |
| Mystique energy | `GET /telemetry/mystique/energy` → `energy_kwh` (API: `round(energy_wh / 1000, 3)`), shown `toFixed(3)` kWh |
| Sabretooth status | `GET /telemetry/sabretooth/status` |
| Sabretooth DHT | `GET /telemetry/sabretooth/dht` |
| Sabretooth link health | `GET /telemetry/sabretooth/link-health` (api 0.111.0; own 30 s chain via /api/link-health) |
| Leaf ages | `GET /telemetry/leaves/age` (api 0.112.0; own 30 s chain via /api/leaves-age) |
| Sabretooth DHT 1 h / 24 h | `GET /telemetry/sabretooth/dht/stats` (api 0.112.0; own 30 s chain via /api/dht-stats; 503 → waiting) |
| Sentinel door | `GET /telemetry/sabretooth/sentinel/door` → `door` OPEN\|CLOSED |
| Sentinel manual | `GET /telemetry/sabretooth/sentinel/manual` → `manual` ON\|OFF |
| Sentinel auto | `GET /telemetry/sabretooth/sentinel/auto` → `auto` ON\|OFF |
| Sentinel cmd_230v | `GET /telemetry/sabretooth/sentinel/cmd-230v` → `cmd_230v` ON\|OFF |
| Sentinel d1 | `GET /telemetry/sabretooth/sentinel/d1` → `d1` ON\|OFF |
| Sentinel d2 | `GET /telemetry/sabretooth/sentinel/d2` → `d2` ON\|OFF |
| Sentinel d3 | `GET /telemetry/sabretooth/sentinel/d3` → `d3` ON\|OFF |
| Sentinel d4 | `GET /telemetry/sabretooth/sentinel/d4` → `d4` ON\|OFF |
| Sentinel d5 | `GET /telemetry/sabretooth/sentinel/d5` → `d5` ON\|OFF |
| Sentinel d6 | `GET /telemetry/sabretooth/sentinel/d6` → `d6` ON\|OFF |
| Sentinel d7 | `GET /telemetry/sabretooth/sentinel/d7` → `d7` ON\|OFF |
| Sentinel d8 | `GET /telemetry/sabretooth/sentinel/d8` → `d8` ON\|OFF |
| Sentinel d9 | `GET /telemetry/sabretooth/sentinel/d9` → `d9` ON\|OFF |
| Sentinel kb | `GET /telemetry/sabretooth/sentinel/kb` → `kb` ON\|OFF |
| Sentinel k1 | `GET /telemetry/sabretooth/sentinel/k1` → `k1` ON\|OFF |
| Sentinel k2 | `GET /telemetry/sabretooth/sentinel/k2` → `k2` ON\|OFF |
| Sentinel k3 | `GET /telemetry/sabretooth/sentinel/k3` → `k3` ON\|OFF |
| Sentinel k4 | `GET /telemetry/sabretooth/sentinel/k4` → `k4` ON\|OFF |
| Sentinel k5 | `GET /telemetry/sabretooth/sentinel/k5` → `k5` ON\|OFF |
| Sentinel k6 | `GET /telemetry/sabretooth/sentinel/k6` → `k6` ON\|OFF |
| Sentinel k7 | `GET /telemetry/sabretooth/sentinel/k7` → `k7` ON\|OFF |
| Sentinel k8 | `GET /telemetry/sabretooth/sentinel/k8` → `k8` ON\|OFF |
| Sentinel k9 | `GET /telemetry/sabretooth/sentinel/k9` → `k9` ON\|OFF |
| Sentinel id1 | `GET /telemetry/sabretooth/sentinel/id1` → `id1` ON\|OFF |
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

## Ready-when (v0.70)

**Black-box event timeline.** Fetches `GET /events` (api v0.70). Quiet `Events` MgGroup last (after Apocalypse). Pairs down/stale/offline with up/fresh/online; Lisbon `HH:MM` (+ date if not today PT). Summary: quiet · since HH:MM (collapsed) when no fault in the last hour; otherwise `N faults · 1h` open, untinted. Display-only: not in strip, ticker, groupSum, Sentinel, silent, or other groups' collapse. Titles → v0.70; package stays 0.12.0.

## Out of scope (v0.70)

Desktop / MQTT / firmware / HA; counting Events in groupSum or strip lights; version bumps (still 0.12.0); bot install or touching the Pi.

## Ready-when (v0.69)

**Mystique power sparkline.** Fetches `GET /telemetry/mystique/power/history` (api v0.69). Inline SVG polyline under the power card (gap break >30 s; grey when power is not ok). Display-only: not in `groupSum`, strip, ticker, or collapse. Titles → v0.69; package stays 0.12.0.

```bash
npm install
npm run dev
```

- Empty history → grey waiting on the trend card; Mystique header still `5 ok · fresh` when leaves are ok.
- Rollback: revert the v0.69 merge, or redeploy the previous (v0.68) build.

## Out of scope (v0.69)

Desktop / MQTT / firmware / HA; counting the sparkline in groupSum; breath/animation on the line; version bumps (still 0.12.0); bot install or touching the Pi.

## Ready-when (v0.68)

**Group header summaries via `groupSum`.** Precedence err/stale > waiting > ok. Multi-card: `N ok · M err` (red; Mystique all-stale → `N ok · M stale` amber); else `N ok · W waiting` (grey); else today’s all-ok wording (plain). Apocalypse single: `waiting` / `err` / `ok · online`. Health text unchanged; tone tint (red err, grey n/a). `.mg-sum.sum-*` tones; `MgGroup` takes `tone`. Collapse rules unchanged. Header tone matches strip in prove scenes. API / `lib/magneto.ts` untouched.

Tab title and h1 read `Magneto — v0.68`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- Empty start: Apocalypse `waiting` grey; Mystique/Sabretooth/Sentinel `0 ok · W waiting` grey.
- Mqtt-down: Mystique `N ok · M stale` amber; others err red — matches strip.
- Rollback: revert the v0.68 merge, or redeploy the previous (v0.67) build.

## Out of scope (v0.68)

API / desktop / contract / MQTT / firmware / HA; changing strip rollup rules; breath on headers; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.67)

**Clickable fault ticker.** Each non-green ticker item is a flat `<button type="button" data-group>` (label as in v0.66). Separators are ` · ` in `<span aria-hidden>`. Click / Enter / Space runs the v0.63 strip jump (`pinGroup` / MQTT→Health). Grey waiting and `MQTT n/a` are clickable. Client `FaultTicker` in `app/strip-nav.tsx` (RSC passes `{label,group,tone}[]`); skips DOM rebuild when the list is unchanged and restores focus by `data-group`. `:focus-visible` ring on ticker buttons and strip lights. Ticker stays outside `#cockpit-cards` (bright under mqtt-down dim). `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.67`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- Faults / waiting: ticker buttons jump to the right group; Tab shows focus ring; unchanged rebuild keeps focus.
- All green: ticker hidden; silent on. Strip click still jumps. Token leak 0.
- Rollback: revert the v0.67 merge, or redeploy the previous (v0.66) build.

## Out of scope (v0.67)

API / desktop / contract / MQTT / firmware / HA; converting `page.tsx` to a client component; aria-live on the ticker; coloured/pulsing ticker buttons; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.66)

**Grey waiting for FastAPI 503.** A card/leaf whose client error matches `/^no .+ yet \(FastAPI 503\)$/` (from `lib/magneto.ts`, unchanged) renders grey `#6b7280` `waiting` — not red `err`. Strip precedence err > waiting > ok. Sentinel: all 24 ok green; any hard err → amber `N ok · M err` (red `0 ok` only if all 24 err); no err but some waiting → grey `N ok · W waiting`, ticker `Sentinel W waiting`. Grey breaks silent; no breath on grey. Ticker lists `Name waiting`. Groups with waiting stay open. 504 stale stays amber (Mystique); 401/other stay red. `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.66`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- Empty broker+API: lights/cards grey waiting; ticker lists waiting; silent off; no breath.
- Partial Sentinel publish → grey `N ok · W waiting`; all publish → green + silent + collapse.
- Wrong token → 401 red. mqtt-down → 504 amber/red + dim (v0.65 regression). Token leak 0.
- Rollback: revert the v0.66 merge, or redeploy the previous (v0.65) build.

## Out of scope (v0.66)

API / desktop / contract / MQTT / firmware / HA; changing `lib/magneto.ts`; new GETs/topics/fields; treating 504 as waiting; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.65)

**Fault ticker.** One muted line under the mission strip (outside `#cockpit-cards`, so MQTT-down dim leaves it full brightness). Hidden when all five lights are green. Otherwise lists non-green lights in strip order as `Name shortValue` joined by ` · `. Built only from existing strip colors/values (no new GETs). Grey `n/a` is listed. Sentinel partial faults use short form `Sentinel N err` (tip keeps full `23 ok · 1 err`); Sentinel fully red matches strip short value **`Sentinel 0 ok`**. `role="status"` for screen readers. No color fill, no pulse. Silent / breath / dim / collapse / jump unchanged. `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.65`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All green: no ticker; silent on.
- Sabretooth offline → ticker `Sabretooth offline`; recover → gone.
- One Sentinel leaf err → ticker `Sentinel 1 err` (tip still full); mqtt-down → ticker includes `MQTT down Ns` and likely `Sentinel 0 ok`; cards dim, ticker bright. Token leak 0.
- Rollback: revert the v0.65 merge, or redeploy the previous (v0.64) build.

## Out of scope (v0.65)

API / desktop / contract / MQTT / firmware / HA; colored/pulsing ticker; putting ticker inside `#cockpit-cards`; new GETs/topics/fields; changing strip tip text; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.64)

**Strip order matches card stack.** Mission-strip lights render as MQTT · Mystique · Sabretooth · Sentinel · Apocalypse (same sequence as Health → Mystique → Sabretooth → Sentinel → Apocalypse groups). Order only — no spacing/divider CSS changes. Ids, colors, `title=` tips, breath, `role="button"`, and jump map (MQTT→Health; rest by name) unchanged. Silent / dim / collapse unchanged. `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.64`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- Visual order MQTT·Mystique·Sabretooth·Sentinel·Apocalypse on all-green and fault.
- Click each light → correct group; tips/silent/breath/dim/collapse still pass. Token leak 0.
- Rollback: revert the v0.64 merge, or redeploy the previous (v0.63) build.

## Out of scope (v0.64)

API / desktop / contract / MQTT / firmware / HA; spacing/divider redesign; renumbering DOM ids; new GETs/topics/fields; strip/silent/dim/breath/jump logic changes beyond order; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.63)

**Strip click → group.** Each mission-strip light is `role="button"` / `tabIndex={0}` / `cursor:pointer`. Activate (click or Enter/Space) force-opens the matching `.mg-group` (`MQTT`→`Health`; Sabretooth / Mystique / Apocalypse / Sentinel by name) and `scrollIntoView({ block: "nearest" })`. Never toggles closed. Clear groups stay open via a pin until the user closes the summary (or leaves). Native `title=` tips unchanged (v0.61). Silent / breath / dim / auto-collapse rules unchanged. `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.63`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All-green collapsed: click each of 5 lights → correct group opens and scrolls into view; `title=` still set.
- Keyboard: focus light, Enter/Space opens the same group.
- Fault scene: click still force-opens; breath/dim/silent unchanged. Token leak 0.
- Rollback: revert the v0.63 merge, or redeploy the previous (v0.62) build.

## Out of scope (v0.63)

API / desktop / contract / MQTT / firmware / HA; toggling groups closed from the strip; removing `title=`; new GETs/topics/fields; strip/silent/dim/breath redesign; pins persist across reload; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.62)

**Sentinel strip rollup.** Fifth mission-strip light **Sentinel** (after Apocalypse) derived from the same 24 sentinel fetches already used by the cards. Color A: green when 24 ok, amber when 1…23 ok, red when 0 ok (grey loading on desktop). Value and native `title=` are `24 ok` / `N ok · M err` / `0 ok`. ON/OFF/OPEN/CLOSED are not faults — only `!ok`. Silent-cockpit requires all **five** strip lights green. Dim still mqtt-only. Sentinel group clear stays 24 ok (= strip green). Other strip-gated clears use name-based lookup (append-safe). Breath unchanged. `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.62`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All 24 ok + other four green: Sentinel `title=24 ok`, silent on, five groups collapsed.
- One leaf fail: Sentinel amber `23 ok · 1 err`, Sentinel group open, silent off.
- All 24 fail / mqtt-down 504s: Sentinel red `0 ok`. Breath/dim/collapse else unchanged. Token leak 0.
- Rollback: revert the v0.62 merge, or redeploy the previous (v0.61) build.

## Out of scope (v0.62)

API / desktop / contract / MQTT / firmware / HA; new GETs/topics/fields; counting ON/OFF as faults; custom popover; `lib/magneto.ts`; strip/silent/dim/breath redesign beyond the 5th light; pins; last-updated; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.61)

**Strip tooltips.** Each of the four mission-strip lights carries a native HTML `title=` one-liner built from fields already in the strip render path (health / sabretooth status / mystique power / apocalypse status). Happy-path tip equals the strip value (`up` / `online` / `fresh` / `offline` / `down Ns` / `n/a`). Fault tips surface the fuller existing `error` string (HTTP / stale detail). No custom popover, no click overlay (hover or long-press via the browser). No Sentinel light. Breath / dim / silent-cockpit / collapse unchanged. `lib/magneto.ts` unchanged. API untouched (v0.54 @ c39cb6a).

Tab title and h1 read `Magneto — v0.61`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All green: MQTT `title=up`, Sabretooth/Apocalypse `title=online`, Mystique `title=fresh`.
- Prove: Sabretooth offline → Sabretooth `title=offline`; mystique 504 → Mystique title includes `stale`; mqtt down → MQTT `title=down Ns` or `down`; HTTP/err → title shows error/HTTP string. Breath/dim/collapse still pass. Token leak 0.
- Rollback: revert the v0.61 merge, or redeploy the previous (v0.60) build.

## Out of scope (v0.61)

API / desktop / contract / MQTT / firmware / HA; custom popover; click-to-show overlay; power_w in Mystique tip; Sentinel strip light; new GETs/topics/fields; strip/silent/dim/breath/collapse logic changes; pins; last-updated; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.60)

**Collapse green groups.** Each of the five `.mg-group` blocks (Health, Mystique, Sabretooth, Sentinel, Apocalypse) wraps in `<details>`/`<summary>`. Clear groups start collapsed (`open={false}`); auto-expand when the tied strip light is amber/red (Mystique / Sabretooth / Apocalypse) or any card in the group is err/stale. Health clears when `/health` ok and mqtt is `up` or absent (`n/a`); opens on health err or mqtt `down`. Sentinel has no strip gate — clear iff all 24 cards ok. Summary line: `{n} ok · strip value` (e.g. `5 ok · fresh`, `24 ok`, `ok · mqtt up`). Manual toggle via native `<summary>`; auto-collapse again on next load after recover (no sticky pin). Strip, silent, dim, breath unchanged. `lib/magneto.ts` unchanged.

Tab title and h1 read `Magneto — v0.60`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All green: five groups collapsed + silent-cockpit.
- Prove: Sabretooth offline → only Sabretooth open; mqtt relay cut → Health + device groups open + dim + breath; restore → all collapsed. Click summary toggles.
- Rollback: revert the v0.60 merge, or redeploy the previous (v0.59) build.

## Out of scope (v0.60)

API / desktop / contract / MQTT / firmware / HA; strip/silent/dim/breath changes; tooltips; pins; last-updated; sticky pin persist; version bumps (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.59)

**Fault-only breath on strip lights.** Each mission-strip `.dot` gets class `breath` only when its color is amber `#f0d78c` or red `#f0a8a8` (offline/stale/down/err). Green, grey `n/a`, and loading `…` stay static. CSS: `@keyframes mission-breath` opacity 1↔0.4 over 1.8s; `@media (prefers-reduced-motion: reduce)` disables it. Per-dot, not whole strip. Silent-cockpit + dim unchanged. `lib/magneto.ts` unchanged.

Tab title and h1 read `Magneto — v0.59`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All green: strip static (0 `.breath`).
- Prove: v0.54 relay cut → fault dots breathe; restore → static. Optional: Sabretooth `offline` → only Sabretooth breathes. OS reduced-motion → no pulse.
- Rollback: revert the v0.59 merge, or redeploy the previous (v0.58) build.

## Out of scope (v0.59)

API / desktop / contract / MQTT / firmware / HA; group collapse; tooltips; pins; last-updated; pulse grey/loading; pulse whole strip; card animations; versions (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.58)

**Silent cockpit — color only on fault.** When all four mission-strip lights are pure green (MQTT `up`, Sabretooth `online`, Mystique `fresh`, Apocalypse `online`), `<main>` gets `silent-cockpit` and CSS applies `filter: saturate(0.22)` to `.mission` + `#cockpit-cards` only (subtitle stays readable). Any non-green strip light (amber / red / grey `n/a` / loading / err) clears silence → full chroma. v0.57 dim still applies when `mqtt==="down"` and stacks with full color (not silent). Implemented via saturate filter (not remapping ~63 inline hex colors). `lib/magneto.ts` unchanged.

Tab title and h1 read `Magneto — v0.58`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- All green: calm desaturated strip + cards; no `.dim`.
- Prove: v0.54 relay cut → full color + `#cockpit-cards.dim`. Restore → silent again. Optional: Sabretooth `offline` → full color, no dim. Wrong token → full color.
- Rollback: revert the v0.58 merge, or redeploy the previous (v0.57) build.

## Out of scope (v0.58)

API / desktop / contract / MQTT / firmware / HA; group collapse; breath; strip tooltips; last-updated; api pins; package-lock; token remap of every inline hex; new GETs or topics; versions (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.57)

**Dim cockpit when MQTT is down.** When `health.mqtt === "down"`, `#cockpit-cards` (all five `.mg-group` blocks, including Health) gets class `dim` → `opacity: 0.45`. The mission strip stays outside the wrapper at full brightness (red). Dim clears when mqtt is `up`, absent (grace ≤ 0 → grey `n/a`), on health error, or while loading. Wrong-token leaves mqtt `up` ( `/health` has no auth) so cards stay bright with 401 text. No new GETs, topics or API fields — reuses the v0.56 health parse. `lib/magneto.ts` unchanged.

Tab title and h1 read `Magneto — v0.57`. Version stays 0.12.0.

```bash
npm install
npm run dev
```

- Normal: strip green, cards full brightness (no `.dim`).
- Prove: v0.54 relay cut (magneto-api README). Within one auto-refresh: MQTT red `down Ns`, `#cockpit-cards` has `.dim`. Restore relay → bright again. Wrong token: cards bright with 401.
- Rollback: revert the v0.57 merge, or redeploy the previous (v0.56) build.

## Out of scope (v0.57)

API / desktop / contract / MQTT / firmware / HA; strip tooltips; last-updated; api pins; package-lock; dim on mqtt missing / health err; new GETs or topics; card text changes; versions (still 0.12.0); dependencies; bot install or touching the Pi.

## Ready-when (v0.56)

**Mission strip: MQTT · Sabretooth · Mystique · Apocalypse.** A row of four status lights under the subtitle, derived from four of the existing 33 GETs (no new requests, topics or API change). `lib/magneto.ts` `fetchHealth` keeps api v0.54 `mqtt` / `mqtt_down_for_s` when present. Colours reuse the card palette: green `#6ee7a8`, amber `#f0d78c`, red `#f0a8a8`, grey `#6b7280`.

| Light | Source | Green | Amber | Red | Grey |
| --- | --- | --- | --- | --- | --- |
| MQTT | `GET /health` | `up` | — | `down Ns` / health err | `n/a` when grace ≤ 0 (no mqtt field) |
| Sabretooth | `GET …/sabretooth/status` | `online` | `offline` | 401 / 503 / 504 / net | — |
| Mystique | `GET …/mystique/power` | `fresh` (200) | `stale` (504) | else | — |
| Apocalypse | `GET …/apocalypse/status` | `online` | `offline` | 401 / 503 / 504 / net | — |

Cards unchanged. Tab title and h1 read `Magneto — v0.56`; subtitle cites api v0.54 @ c39cb6a and web v0.56. Version stays 0.12.0.

```bash
npm install
npm run dev          # optional: npm run build
```

- Tab title and h1 read `Magneto — v0.56`; normal: strip all green (`up` / `online` / `fresh` / `online`).
- Prove (Helder): with the Pi API on default grace, cut MQTT via the v0.54 relay (magneto-api README). Within one auto-refresh: MQTT red `down Ns`; past grace Mystique amber `stale`, Sabretooth + Apocalypse red. Restore the relay: strip returns green. Optional: publish Sabretooth status `offline` → amber.
- Rollback: revert the v0.56 merge commit, or redeploy the previous (v0.52) build.

## Out of scope (v0.56)

API / desktop / contract / MQTT / firmware / HA changes; dim UI on link-down; last-updated indicator; api requirement pins; package-lock; new GETs or topics; card markup beyond the strip; versions (still 0.12.0); dependencies; bot install on Windows or touching the Pi.

## Ready-when (v0.52)

**12 s auto-refresh, never overlapping, paused when hidden.** The new client component `app/auto-refresh.tsx` (rendered as `<AutoRefresh />` in `app/page.tsx`, it outputs no markup) calls `router.refresh()` inside `startTransition`. Next re-runs the server page (`force-dynamic`, `no-store`), so the 33 cards are fetched again on the server with the server-only token in `lib/magneto.ts`, and React swaps the result in place (scroll position is kept). The browser only talks to this Next server, never to the FastAPI. The next refresh is scheduled **12 s after the previous render finished** (`setTimeout` chain on `isPending` from `useTransition`), so two refreshes never run at the same time. While the tab is hidden nothing is scheduled; when it becomes visible again the page refreshes at once and the chain resumes. The interval is a fixed constant (`AUTO_REFRESH_MS = 12_000`). Why 12 s: Mystique/DHT publish about every 10 s and magneto-api v0.50 marks a value stale after `MAGNETO_STALE_TTL_S` (default 30 s); 12 s is under half the TTL and not a multiple of the 10 s publish cadence, so the cards never lock onto one phase of the publish cycle. Each refresh is 33 GETs to the Pi (about 2.75 requests/s per open visible tab). Manual refresh is still the browser reload (F5), which also restarts the 12 s timer; there is no Refresh button. Card markup, texts and colours are byte-identical to v0.51 for any single load. Tab title and h1 read `Magneto — v0.52`; the subtitle cites web v0.52. No new dependency (`next/navigation`, `react`).

| Situation | Behaviour |
| --- | --- |
| Tab visible, idle | next refresh 12 s after the previous one finished |
| Refresh in flight (normally ms; at most the 5 s fetch timeout) | no timer armed; the next one is scheduled when it finishes |
| F5 | normal reload; the 12 s timer starts again after it |
| Tab hidden | paused; back in view → refresh at once, then every 12 s |
| Pi API slow or down | cards show the existing `<label> timeout` / errors; auto-refresh continues |
| Next server stopped (`npm run dev` ended) | the open tab shows the browser's "can't be reached" page after the next tick; reload once the server is back |

```bash
git pull && npm install && npm run dev          # open http://localhost:3000 and leave it alone
```

- Tab title and h1 read `Magneto — v0.52`; the cards keep updating by themselves.
- Stale (Helder, temporary, on the Pi): add `MAGNETO_STALE_TTL_S=5` to `/etc/magneto-api.env` and restart magneto-api. **Without pressing F5**, watch for 1–2 minutes: the 6 Mystique/DHT cards switch between values and amber `…stale: last update N s ago (ttl 5 s)` on their own, roughly every 12 s, in runs of a few cycles. The other 27 cards do not change. Optional: switch to another tab for about 30 s and back: the cards update at once. Then **remove the line** and restart magneto-api again: without any click, all values return within about 10–25 s.

## Out of scope (v0.52)

magneto-api / contract / MQTT / desktop / HA / firmware changes; `lib/magneto.ts`; card markup, texts, colours, layout; a Refresh button; an "auto-refresh · last updated" indicator; a configurable interval; per-card refresh or streaming; retries or backoff; new dependencies, lockfile, `package.json` version (still 0.12.0); bot install on Windows or touching the Pi.

## Ready-when (v0.51)

**Amber stale display on the 6 periodic cards.** magneto-api v0.50 @ [`0d6f48d`](https://github.com/hcm1989/magneto-api/commit/0d6f48d) answers **HTTP 504** `{"detail":"<leaf> stale: …"}` when a periodic value is older than `MAGNETO_STALE_TTL_S` (default 30 s) or has only been seen as a retained value since the API started. This applies only to Mystique power / voltage / current / frequency / energy and Sabretooth DHT. Before v0.51 these cards showed a red `… HTTP 504`. Now `lib/magneto.ts` (`staleText`) reads the 504 body and shows the API `detail` verbatim, only if it is a string that starts with `<leaf> stale: ` and is at most 160 characters. Otherwise it shows `<leaf> stale (HTTP 504)`. The result carries `stale: true`, and `app/page.tsx` colours that text amber `#f0d78c` (the colour the door card already uses for OPEN) instead of red `#f0a8a8`. Leaves: `power_w`, `voltage_v`, `current_a`, `frequency_hz`, `energy_wh`, `dht`. Reading the body is still bounded by the v0.48 5 s timeout. Tab title and h1 read `Magneto — v0.51`; the subtitle cites magneto-api v0.50 @ 0d6f48d and web v0.51. No new dependency.

| API answer on the 6 periodic routes | Card text | Colour |
| --- | --- | --- |
| 200 | value (unchanged) | unchanged |
| 504 with a valid detail | verbatim, e.g. `power_w stale: last update 42 s ago (ttl 30 s)`, `dht stale: retained value, age unknown (ttl 30 s)` | amber `#f0d78c` |
| 504 with a non-JSON / empty body, non-string detail, wrong leaf, > 160 chars, or body read timed out | `<leaf> stale (HTTP 504)`, e.g. `power_w stale (HTTP 504)` | amber `#f0d78c` |
| 503 / 401 / other HTTP / invalid payload / timeout / fetch failed | unchanged | red `#f0a8a8` |

The other 27 cards (`/health`, Sabretooth status, the 24 Sentinel cards, Apocalypse status) are unchanged, including how they show a 504 (`status HTTP 504`, red). The detail is rendered as React text (escaped), never as HTML.

```bash
git pull && npm install && npm run dev          # open http://localhost:3000
```

- Normal: all 33 cards as before; tab title and h1 read `Magneto — v0.51`.
- Stale (Helder, temporary, on the Pi): add `MAGNETO_STALE_TTL_S=5` to `/etc/magneto-api.env` and restart magneto-api. Reload right away: the 6 periodic cards show amber `…stale: retained value, age unknown (ttl 5 s)`. Reloading over the next minute alternates between values and amber `…stale: last update N s ago (ttl 5 s)`, because Mystique/DHT publish less often than every 5 s. The other 27 cards do not change. Then **remove the line** and restart again: all values return after about 10 s.

## Out of scope (v0.51)

magneto-api / contract / MQTT / desktop / HA / firmware changes; the other 27 cards; layout, groups, order; showing the last value next to the stale text (the API sends none with a 504); auto-refresh; new dependencies, lockfile, `package.json` version (still 0.12.0); bot install on Windows or touching the Pi.

## Ready-when (v0.48)

**Bounded API fetches (5 s), matching desktop v0.47.** Every one of the 33 server-side fetches in `lib/magneto.ts` (the health fetch and `bearerFetch`) now carries `signal: AbortSignal.timeout(TOTAL_TIMEOUT_MS)` with `TOTAL_TIMEOUT_MS = 5000`. That one limit covers connect, response headers and body. The LAN API answers from cache in milliseconds; before v0.48 Node's fetch (undici) waited up to 10 s for a connect and 300 s for headers or body. No new dependency: `AbortSignal.timeout` is built into Node. Undici's default 4 s keep-alive already matches desktop's 4 s pool idle. The 33 fetches still run in parallel (`Promise.all` in `app/page.tsx`), and each card catches its own error, so a slow card never changes another card. The page is still server-rendered, so it appears once the slowest card is done, now after at most about 5 s. Tab title and h1 read `Magneto — v0.48`. Layout, card markup, colours and every other text are unchanged.

Needs **Node ≥ 18.18** (Next 15; `AbortSignal.timeout` needs ≥ 17.3). Helder: please run `node --version` on Windows and note it on the PR.

| Situation | Card text | Colour |
| --- | --- | --- |
| No complete answer within 5 s (slow response, stalled body, wrong IP / host off / silent drop) | `<label> timeout`, e.g. `door timeout`, `mystique voltage timeout`, `k3 timeout` | red `#f0a8a8` |
| Connection refused / ICMP unreachable | unchanged: `fetch failed` | red |
| 503 / 401 / HTTP / invalid payload / non-JSON / token not set | unchanged | unchanged |
| anything thrown that is not an `Error` | unchanged: `<label> fetch failed` | red |

`<label>` is each card's existing prefix (`health`, `power`, `status`, `dht`, `door`, `manual`, `auto`, `cmd-230v`, `d1`–`d9`, `kb`, `k1`–`k9`, `id1`, `apocalypse status`, `mystique voltage` / `current` / `frequency` / `energy`), the same labels desktop uses. The web has no separate connect timeout (no `connect timeout` text), so a wrong IP shows `<label> timeout` after 5 s where desktop shows `<label> connect timeout` after 3 s.

```bash
node --version                                  # needs >= 18.18
git pull && npm install && npm run dev          # open http://localhost:3000; restart after every .env.local edit
```

- Normal `.env.local`: all 33 cards match the Pi curls and desktop v0.47, as in v0.44. Tab title and h1 read `Magneto — v0.48`; the subtitle cites web v0.48.
- Wrong IP: set `MAGNETO_API_BASE_URL=http://192.0.2.1:8000` (TEST-NET, never answers) in `.env.local` and restart `npm run dev`. Reload: the page appears after about 5 s with all 33 cards red `<label> timeout`. If the router answers with ICMP unreachable instead, the cards show `fetch failed` at once, still red.
- Refused port: set `MAGNETO_API_BASE_URL=http://192.168.68.109:8001` and restart. All 33 cards show `fetch failed` at once (a firewall that drops instead of refusing gives `<label> timeout` after 5 s).
- Restore `MAGNETO_API_BASE_URL=http://192.168.68.109:8000` and restart: all 33 cards back to normal.
- The slow single-card cases (one route slower than 5 s, a stalled body) are covered by the box checks, not on Windows. No Pi change is needed for any of these steps.

## Out of scope (v0.48)

magneto-api / contract / MQTT / desktop / HA / firmware changes; layout, groups, order; card markup, states, colours and texts other than `<label> timeout`; a separate connect timeout or `connect timeout` text (would need the `undici` package); per-card Suspense / streaming or any loading UI; retries; timeouts configurable through env; auto-refresh; staleness TTL; labelling the bare `fetch failed` text; new dependencies, lockfile, `package.json` version; bot install on Windows or touching the Pi. Kept as-is: no `server-only` guard; `app/layout.tsx` title `Magneto`.

## Ready-when (v0.44)

**Layout only.** The 33 cards are split into five labelled groups, each a responsive CSS grid (one `<style>` block in `app/page.tsx`, no new dependency, no new file). Card order, card markup, text, state texts, number formats and colours are byte-identical to v0.42 @ `73cecda`; data, fetchers (`lib/magneto.ts`), API and MQTT are unchanged.

| Viewport width | Columns per group |
| --- | --- |
| < 640 px | 1 |
| 640–1023 px | 2 |
| 1024–1439 px | 3 |
| 1440–1919 px | 4 |
| ≥ 1920 px | 6 |

`<main>` is capped at 1760 px (was 520). Sentinel's 24 cards fill whole rows at every breakpoint (24 divides by 1, 2, 3, 4 and 6).

| Group | Cards (unchanged order) |
| --- | --- |
| Health | #1 FastAPI /health |
| Mystique | #2 power, #3 voltage, #4 current, #5 frequency, #6 energy |
| Sabretooth | #7 status, #8 DHT |
| Sentinel | #9 door, #10 manual, #11 auto, #12 cmd_230v, #13–#21 d1 … d9, #22 kb, #23–#31 k1 … k9, #32 id1 |
| Apocalypse | #33 Apocalypse status |

Prior evidence: Helder v0.41 Pi prove, 1 Oct 2026 (incl. ID1 P25 flip); Helder v0.42 web and v0.43 desktop Windows proves (33 cards). v0.44 changes layout only.

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
```

- DevTools device mode at 375 / 768 / 1280 / 1920 px → **1 / 2 / 3 / 6** columns per group (1440 → 4); no horizontal scroll at 375.
- Five group titles (Health, Mystique, Sabretooth, Sentinel, Apocalypse); 33 cards in the order above; tab title and h1 read `Magneto — v0.44`; the subtitle cites magneto-api v0.41 @ 20ce21c and web v0.44.
- All 33 cards match their Pi curls and desktop v0.43, with the same text and colours as before.
- 401: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all 32 bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, FastAPI /health stays `ok`; restore it.
- Optional: a 404 URL shows the tab title `Magneto` (`app/layout.tsx` no longer says "v0.12 hello").

## Out of scope (v0.44)

Data, fetchers, `lib/magneto.ts`, magneto-api / contract / MQTT / desktop / HA / firmware changes (desktop stays one column); card text, states, colours or labels; reordering or dropping cards; auto-refresh, loading UI, fetch timeout or staleness TTL; themes; Tailwind or any new dependency; physical label meanings; bot install on Windows or touching the Pi. Kept as-is: group titles are `<div>`s with `aria-label` (so the page keeps exactly 33 `<h2>`), no `server-only` guard, no lockfile, `package.json` version.

## Ready-when (v0.42)

Browser **Sentinel k5 / k6 / k7 / k8 / k9 / id1** cards (right after Sentinel k4, before Apocalypse status, matching the API route order) match the Pi curls and `mosquitto_sub` (Helder, Windows). The leaves are frozen at `asteroid-m@44702c4` `contracts/mqtt.md` L112 `qe/asteroid-m/sabretooth/sentinel/k1 … k9` and L113 `qe/asteroid-m/sabretooth/sentinel/id1` (pub only, `ON`\|`OFF`, retain yes, QoS 1). The producer is `sabretooth@56c4e62` (live16, `ENABLE_SENTINEL=1`). The routes are served by magneto-api v0.41 @ `20ce21c`. Labels are neutral because the contract does not say what K5–K9 / ID1 physically are. With v0.42 every Sentinel leaf in the freeze has a web card.

k5–k9 and id1 bench-proven by Helder 21 Sep 2026 on live16 (P10–P25 matched silk; chip B silk P18–P25 per sabretooth `6556a1e`; sabretooth#11 `ac73420`, #12 `9d4cfe3`) and Helder v0.41 Pi prove, 1 Oct 2026 (incl. ID1 P25 flip); served by the API from v0.41, shown in web from v0.42.

| Card | PCF8575 pin (all moved by `ac73420`) |
| --- | --- |
| Sentinel k5 | chip A 0x20 P11 (A9) |
| Sentinel k6 | chip A 0x20 P10 (A8) |
| Sentinel k7 | chip B 0x21 P18 (B0) |
| Sentinel k8 | chip B 0x21 P19 (B1) |
| Sentinel k9 | chip B 0x21 P20 (B2) |
| Sentinel id1 | chip B 0x21 P25 (B7) |

Inputs are active-LOW (asserted → `ON`). The chip B cards (k7, k8, k9, id1) show `no sentinel <leaf> yet (FastAPI 503)` if 0x21 is absent (firmware soft-fail; the API never gets a value).

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
# (or: npm run build && npm run start)
for n in k5 k6 k7 k8 k9 id1; do
  curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
    http://192.168.68.109:8000/telemetry/sabretooth/sentinel/$n; echo
done
# Git Bash, or curl.exe in PowerShell. Source check on the Pi:
#   mosquitto_sub -h 192.168.68.109 -p 1883 -v -t 'qe/asteroid-m/sabretooth/sentinel/k5' -C 1   (and k6 … k9, id1)
#   (add -u "$MQTT_USER" -P "$MQTT_PASSWORD" if the broker needs auth; placeholders)
```

- 33 cards, in this order: FastAPI /health, Mystique power / voltage / current / frequency / energy, Sabretooth status, Sabretooth DHT, Sentinel door / manual / auto / cmd_230v, Sentinel d1 … d9, Sentinel kb (#22), Sentinel k1 … k4 (#23–#26), **Sentinel k5 (#27)**, **Sentinel k6 (#28)**, **Sentinel k7 (#29)**, **Sentinel k8 (#30)**, **Sentinel k9 (#31)**, **Sentinel id1 (#32)**, Apocalypse status (#33, last).
- Tab title and h1 read `Magneto — v0.42`; the subtitle cites magneto-api v0.41 @ 20ce21c and web v0.42.
- Each new card equals its curl and its `mosquitto_sub` payload (ON green, OFF red).
- Optional one-at-a-time flips: K5 (P11), K6 (P10), K7 (P18), K8 (P19), K9 (P20), ID1 (P25), refreshing after each (there's no auto-refresh). Only that card, its curl and its `mosquitto_sub` flip.
- 401: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all 32 bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, FastAPI /health stays `ok`; restore it.
- Regression: the 27 existing cards still match their Pi curls.

| Case | Sentinel k5 (k6–k9 same with the name changed) | Sentinel id1 |
| --- | --- | --- |
| 200 ON | `ON` (green `#6ee7a8`) | `ON` (green) |
| 200 OFF | `OFF` (red `#f0a8a8`) | `OFF` (red) |
| 503 | `no sentinel k5 yet (FastAPI 503)` | `no sentinel id1 yet (FastAPI 503)` |
| 401 | `unauthorized (check MAGNETO_API_TOKEN)` | same |
| other HTTP (incl. 500 if the Pi's token is unset) | `k5 HTTP <n>` | `id1 HTTP <n>` |
| invalid payload (not `ON`/`OFF`) | `invalid k5 payload` | `invalid id1 payload` |
| token missing | `MAGNETO_API_TOKEN is not set` | same |
| unreachable | fetch error message (Node: `fetch failed`), fallback `k5 fetch failed` | fallback `id1 fetch failed` |

Errors in red (`#f0a8a8`); one failing card never breaks the others. There is no loading state: the page is server-rendered and appears only after all 33 fetches finish (no fetch timeout). No staleness: a 503 only means the value was never cached since the API started.

## Out of scope (v0.42)

magneto-api / contract / MQTT / desktop / HA / firmware changes; K-contactors; layout or grid changes (33 cards in one column; `app/layout.tsx` title untouched) (grid from v0.44); auto-refresh; loading UI, fetch timeout or staleness TTL; physical label meanings (what K5–K9 / ID1 are is undocumented); telling a chip-B-absent 503 apart from "not yet published"; a clearer message for the API's 500 when the Pi token is unset; bot install on Windows or touching the Pi. Kept as-is: no `server-only` guard, no lockfile, `package.json` version.

## Ready-when (v0.39)

Browser **Sentinel k1 / k2 / k3 / k4** cards (right after Sentinel kb, before Apocalypse status, matching the API route order) match the Pi curls and `mosquitto_sub` (Helder, Windows). The leaves are frozen at `asteroid-m@44702c4` under the `qe/asteroid-m/sabretooth/sentinel/k1 … k9` row (pub only, `ON`\|`OFF`, retain yes, QoS 1). The producer is `sabretooth@56c4e62` (live16, `ENABLE_SENTINEL=1`). The routes are served by magneto-api v0.38 @ `878df87`. Labels are neutral because the contract does not say what K1–K4 physically are.

k1–k4 bench-proven by Helder 21 Sep 2026 on live16 (P10–P25 matched silk; sabretooth#11 `ac73420`, #12 `9d4cfe3`); served by the API from v0.38, shown in web from v0.39.

| Card | PCF8575 chip A 0x20 pin (remapped by `ac73420`) |
| --- | --- |
| Sentinel k1 | P15 (A13) |
| Sentinel k2 | P14 (A12) |
| Sentinel k3 | P13 (A11) |
| Sentinel k4 | P12 (A10) |

Inputs are active-LOW (asserted → `ON`).

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
# (or: npm run build && npm run start)
for n in k1 k2 k3 k4; do
  curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
    http://192.168.68.109:8000/telemetry/sabretooth/sentinel/$n; echo
done
# Git Bash, or curl.exe in PowerShell. Source check on the Pi:
#   mosquitto_sub -h 192.168.68.109 -p 1883 -v -t 'qe/asteroid-m/sabretooth/sentinel/k1' -C 1   (and k2, k3, k4)
#   (add -u "$MQTT_USER" -P "$MQTT_PASSWORD" if the broker needs auth; placeholders)
```

- 27 cards, in this order: FastAPI /health, Mystique power / voltage / current / frequency / energy, Sabretooth status, Sabretooth DHT, Sentinel door / manual / auto / cmd_230v, Sentinel d1 … d9 (d8 #20, d9 #21), Sentinel kb (#22), **Sentinel k1 (#23)**, **Sentinel k2 (#24)**, **Sentinel k3 (#25)**, **Sentinel k4 (#26)**, Apocalypse status (#27, last).
- Tab title and h1 read `Magneto — v0.39`; the subtitle cites magneto-api v0.38 @ 878df87 and web v0.39.
- Each new card equals its curl and its `mosquitto_sub` payload (ON green, OFF red).
- Optional one-at-a-time K flip: assert K1 (P15), then K2 (P14), K3 (P13), K4 (P12) on the panel, refreshing after each (there's no auto-refresh). Only that card, its curl and its `mosquitto_sub` flip.
- 401: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all 26 bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, FastAPI /health stays `ok`; restore it.
- Regression: the 23 existing cards still match their Pi curls.

| Case | Sentinel k1 (k2–k4 same with the name changed) |
| --- | --- |
| 200 ON | `ON` (green `#6ee7a8`) |
| 200 OFF | `OFF` (red `#f0a8a8`) |
| 503 | `no sentinel k1 yet (FastAPI 503)` |
| 401 | `unauthorized (check MAGNETO_API_TOKEN)` |
| other HTTP | `k1 HTTP <n>` |
| invalid payload (not `ON`/`OFF`) | `invalid k1 payload` |
| token missing | `MAGNETO_API_TOKEN is not set` |
| unreachable | fetch error message (Node: `fetch failed`), fallback `k1 fetch failed` |

Errors in red (`#f0a8a8`); one failing card never breaks the others. There is no loading state: the page is server-rendered and appears only after all 27 fetches finish (no fetch timeout). No staleness: a 503 only means the value was never cached since the API started.

## Out of scope (v0.39)

magneto-api / contract / MQTT / desktop / HA / firmware changes; Sentinel k5–k9, id1, K-contactors (k5–k9 / id1 shown from v0.42); layout or grid changes (27 cards in one column; `app/layout.tsx` title untouched) (grid from v0.44); auto-refresh; loading UI, fetch timeout or staleness TTL; physical label meanings (what K1–K4 drive is undocumented); bot install on Windows or touching the Pi. Kept as-is: no `server-only` guard, no lockfile, `package.json` version.

## Ready-when (v0.36)

Browser **Sentinel d8 / d9** cards (right after Sentinel d7, before Sentinel kb, so d1–d9 are contiguous) match the Pi curls and `mosquitto_sub` (Helder, Windows). The leaves are frozen at `asteroid-m@44702c4` under the `qe/asteroid-m/sabretooth/sentinel/d1 … d9` row (pub only, `ON`\|`OFF`, retain yes, QoS 1). The producer is `sabretooth@56c4e62`: d8 = PCF8575 chip A P17 (A15), d9 = chip A P16 (A14), bench-proven by Helder 21 Sep 2026 on live16 (sabretooth#11 `ac73420`, #12 `9d4cfe3`). The routes are served by magneto-api v0.35 @ `9cfda1d`. Labels are neutral because the contract does not say what D8 / D9 physically are.

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
# (or: npm run build && npm run start)
for n in d8 d9; do
  curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
    http://192.168.68.109:8000/telemetry/sabretooth/sentinel/$n; echo
done
# Git Bash, or curl.exe in PowerShell. Source check on the Pi:
#   mosquitto_sub -h 192.168.68.109 -p 1883 -v -t 'qe/asteroid-m/sabretooth/sentinel/d8' -C 1   (and d9)
#   (add -u "$MQTT_USER" -P "$MQTT_PASSWORD" if the broker needs auth; placeholders)
```

- 23 cards, in this order: FastAPI /health, Mystique power / voltage / current / frequency / energy, Sabretooth status, Sabretooth DHT, Sentinel door / manual / auto / cmd_230v, Sentinel d1 … d7, **Sentinel d8 (#20)**, **Sentinel d9 (#21)**, Sentinel kb, Apocalypse status (last).
- Tab title and h1 read `Magneto — v0.36`; the subtitle cites magneto-api v0.35 @ 9cfda1d and web v0.36.
- Each new card equals its curl and its `mosquitto_sub` payload (ON green, OFF red).
- Optional flip test: change D8 (P17) / D9 (P16) on the panel and refresh the page (there's no auto-refresh). Card, curl and `mosquitto_sub` flip together.
- 401: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all 22 bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, FastAPI /health stays `ok`; restore it.
- Regression: the 21 existing cards still match their Pi curls.

| Case | Sentinel d8 (d9 same with the name changed) |
| --- | --- |
| 200 ON | `ON` (green `#6ee7a8`) |
| 200 OFF | `OFF` (red `#f0a8a8`) |
| 503 | `no sentinel d8 yet (FastAPI 503)` |
| 401 | `unauthorized (check MAGNETO_API_TOKEN)` |
| other HTTP | `d8 HTTP <n>` |
| invalid payload (not `ON`/`OFF`) | `invalid d8 payload` |
| token missing | `MAGNETO_API_TOKEN is not set` |
| unreachable | fetch error message (Node: `fetch failed`), fallback `d8 fetch failed` |

Errors in red (`#f0a8a8`); one failing card never breaks the others. There is no loading state: the page is server-rendered and appears only after all 23 fetches finish (no fetch timeout). No staleness: a 503 only means the value was never cached since the API started.

## Out of scope (v0.36)

magneto-api / contract / MQTT / desktop / HA / firmware changes; k1–k9, id1, K-contactors (k1–k4 served from v0.39, k5–k9 / id1 shown from v0.42); layout or grid changes (23 cards in one column) (grid from v0.44); auto-refresh; loading UI or fetch timeout; physical label meanings; bot install on Windows or touching the Pi. Kept as-is: no `server-only` guard, no lockfile, `package.json` version.

## Ready-when (v0.33)

Browser **Sentinel d5 / d6 / d7 / kb** cards (right after Sentinel d4, before Apocalypse) match the Pi curls (Helder, Windows). The leaves are frozen at `asteroid-m@44702c4`: `d5`–`d7` fall under the `qe/asteroid-m/sabretooth/sentinel/d1 … d9` row, and `kb` has its own row. Both are pub only, `ON`\|`OFF`, retain yes, QoS 1. The producer is `sabretooth@56c4e62` (chip A P05 / P06 / P07 / P04), and the routes are served by magneto-api v0.32 @ `9792ae9`. Labels are neutral because the contract does not say what D5–D7 / KB physically are.

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
for n in d5 d6 d7 kb; do
  curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
    http://192.168.68.109:8000/telemetry/sabretooth/sentinel/$n; echo
done
# Git Bash, or curl.exe in PowerShell. Optional source check on the Pi:
#   mosquitto_sub -h 192.168.68.109 -p 1883 -t 'qe/asteroid-m/sabretooth/sentinel/<n>' -C 1 -v
#   (add -u "$MQTT_USER" -P "$MQTT_PASSWORD" if the broker needs auth; placeholders)
```

- Each new card equals its curl.
- Optional flip test: change D5 / D6 / D7 / KB on the panel and refresh the page (there's no auto-refresh). The card and the curl should flip together.
- Tab title and h1 read `Magneto — v0.33`.
- 401: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, health stays `ok`; restore it.
- Regression: the 17 existing cards (health, Mystique power / voltage / current / frequency / energy, Sabretooth status + DHT, Sentinel door / manual / auto / cmd_230v, Sentinel d1 / d2 / d3 / d4, Apocalypse status) still match their Pi curls; 21 cards total, Apocalypse last.
- 503 is only visible briefly after an API restart, before the retained value arrives; covered by the mock render.

| Case | Sentinel d5 (d6 / d7 / kb same with the name changed) |
| --- | --- |
| 200 ON | `ON` (green `#6ee7a8`) |
| 200 OFF | `OFF` (red `#f0a8a8`) |
| 503 | `no sentinel d5 yet (FastAPI 503)` |
| 401 | `unauthorized (check MAGNETO_API_TOKEN)` |
| other HTTP | `d5 HTTP <n>` |
| invalid payload (not `ON`/`OFF`) | `invalid d5 payload` |
| token missing | `MAGNETO_API_TOKEN is not set` |
| unreachable | fetch error message (Node: `fetch failed`), fallback `d5 fetch failed` |

Errors in red (`#f0a8a8`); one failing card never breaks the others. There is no loading state: the page is server-rendered and appears only after all 21 fetches finish (no fetch timeout). No staleness: a 503 only means the value was never cached since the API started; the cards keep the last value if Sabretooth or the broker drops.

## Out of scope (v0.33)

magneto-api / contract / MQTT / desktop / HA / firmware changes; d8, d9, k1–k9, id1 (d8/d9 served from v0.36; k1–k4 from v0.39; k5–k9 / id1 shown from v0.42); layout or grid changes (21 cards in one column) (grid from v0.44); auto-refresh; loading UI or fetch timeout; physical label meanings; bot install on Windows or touching the Pi. Kept as-is: no `server-only` guard, no lockfile.

## Ready-when (v0.30)

Browser **Sentinel d1 / d2 / d3 / d4** cards (right after Sentinel cmd_230v, before Apocalypse) match the Pi curls and MQTT (Helder, Windows). Leaves are frozen at `asteroid-m@44702c4` (`qe/asteroid-m/sabretooth/sentinel/d1 … d9`, pub only, `ON`\|`OFF`, retain yes, QoS 1) and served by magneto-api v0.29 @ `140d5b4`. Labels are neutral because the contract does not say what D1–D4 physically are.

```bash
git pull && npm install && npm run dev        # .env.local unchanged; open http://localhost:3000
for n in d1 d2 d3 d4; do
  curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
    http://192.168.68.109:8000/telemetry/sabretooth/sentinel/$n; echo
done
# Git Bash, or curl.exe in PowerShell. mosquitto_sub on the Pi (or any host with mosquitto-clients):
for n in d1 d2 d3 d4; do
  mosquitto_sub -h 192.168.68.109 -p 1883 -t "qe/asteroid-m/sabretooth/sentinel/$n" -C 1 -v
done
# If the broker requires auth, add: -u "$MQTT_USER" -P "$MQTT_PASSWORD"  (placeholders; values in /etc/magneto-api.env)
```

- Each card equals its curl and its `mosquitto_sub` payload.
- Optional flip test: change one of D1–D4 on the panel (Sentinel polls ~1 s), refresh the page (force-dynamic, no auto-refresh) → card, curl and `mosquitto_sub` flip together.
- Tab title and h1 read `Magneto — v0.30`.
- 401: wrong `MAGNETO_API_TOKEN` in `.env.local` + **restart** `npm run dev` → all bearer cards show `unauthorized (check MAGNETO_API_TOKEN)`, health stays `ok`; restore it.
- Regression: the 13 existing cards (health, Mystique power / voltage / current / frequency / energy, Sabretooth status + DHT, Sentinel door / manual / auto / cmd_230v, Apocalypse status) still match their Pi curls; 17 cards total, Apocalypse last.
- 503 is only visible briefly after an API restart, before the retained value arrives; covered by the mock render, not a practical manual check.

| Case | Sentinel d1 (d2–d4 same with the number changed) |
| --- | --- |
| 200 ON | `ON` (green `#6ee7a8`) |
| 200 OFF | `OFF` (red `#f0a8a8`) |
| 503 | `no sentinel d1 yet (FastAPI 503)` |
| 401 | `unauthorized (check MAGNETO_API_TOKEN)` |
| other HTTP | `d1 HTTP <n>` |
| invalid payload (not `ON`/`OFF`) | `invalid d1 payload` |
| token missing | `MAGNETO_API_TOKEN is not set` |
| unreachable | fetch error message (Node: `fetch failed`), fallback `d1 fetch failed` |

Errors in red (`#f0a8a8`); one failing card never breaks the others. No staleness: the API returns 503 only when nothing is cached, so the cards keep the last value if Sabretooth or the broker drops (use the Sabretooth status card for liveness).

## Out of scope (v0.30)

magneto-api / contract / MQTT / desktop / HA / firmware changes; other Sentinel leaves (d5–d9, kb, k1–k9, id1; d5–d9/kb since served, k1–k4 from v0.39, k5–k9 / id1 shown from v0.42); auto-refresh / polling; physical label meanings; layout regrouping (grid from v0.44); bot install on Windows or touching the Pi. Kept as-is: no fetch timeout, no `server-only` guard, no lockfile.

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

## v0.99 — read-only load-shed dry-run line

A grey text line, **`Load-shed (dry run) · …`**, sits directly under the v0.93 Inputs line in the Sentinel group (`app/sentinel-loadshed-line.tsx`, model `lib/loadshed.mjs`). It reads the existing magneto-api `GET /loadshed/dryrun` (v0.98a) through the GET-only proxy `app/api/loadshed/route.ts`, so the token stays on the server. It is **display only**: there is no button, toggle or link, no write and no command path. live16 on Sabretooth is unconfirmed, so nothing here can switch anything. The API is unchanged and there are no new deps.

- **Cadence:** its own 5 s `setTimeout` chain (`LOADSHED_POLL_MS = 5000`), matching the API's 5 s events tick that drives the evaluator. It never uses the 12 s AutoRefresh tick, pauses while the tab is hidden, and fetches once when the tab becomes visible.
- **Wording:**
  - `off (MAGNETO_LOADSHED off)`, or `off (MAGNETO_LOADSHED not off/dryrun)`
  - `starting …`
  - `held: <reason>`, one of: no priority table / priority table invalid / MQTT link down / Sabretooth offline or inputs missing / Sentinel in manual / Sentinel mode unknown / Mystique power stale / hourly cap (6) reached. flap_cap is inferred from `raised && sheds_last_hour >= 6`.
  - `ready · nothing would shed`
  - `would shed K3, K5 · by W 3,240 W · 2 this hour`
  - `would restore K5`: K only, shown for 30 s or until the next state change.
- **Transport states:**
  - A failed poll keeps the last line for up to 15 s.
  - From 15 to 60 s it shows the last line greyed, plus `· last update N s ago`.
  - After 60 s it shows `unavailable (Magneto API offline)`.
  - 401 shows `unavailable (unauthorized — check MAGNETO_API_TOKEN)`, 503 shows `waiting (API 503)`, and 500 or no token shows `unavailable (API token not configured)`.
- **Colours:** greys only (`#e5e7eb` / `#9ca3af`, opacity 0.45 when greyed). No red or amber.
- **CI:** `scripts/check-loadshed.mjs` checks state-to-text, cadence, the no-command-path grep, nothing actionable, and no red.

## v1.01 — read-only load-shed dry-run summary line

A grey text line, **`Load-shed summary (dry run) · Today: …`**, sits directly under the v0.99 dry-run line in the Sentinel group (`app/sentinel-loadshed-summary-line.tsx`, model `lib/loadshed-summary.mjs`). It reads the existing magneto-api `GET /loadshed/dryrun/summary` (v0.100) through the GET-only proxy `app/api/loadshed-summary/route.ts`, so the token stays on the server. It is display only (nothing to press, no write, no command path). The API is unchanged and there are no new deps.

- **Wording:**
  - `Today: would shed 2× (last K3 21:14) · would restore 2× · held 4 min`. The time is taken as-is from the API's local `at`; on 23 h / 25 h days it also shows the offset, e.g. `last K5 01:30 +01:00`.
  - `would restore` is hidden when 0.
  - Held formatting: 0 is hidden (today shows `never held`), `<1 min`, `N min` (floor), `H h MM min`.
  - Yesterday is shown only when non-empty, with ` (partial)` if its coverage is more than 5 min short.
  - Other states: `partial (clock reset)` when `since_boot_partial`; `off now`; `no dry-run data yet`; `off (MAGNETO_LOADSHED off)`.
- **Tooltip** (plain `title`): held time per reason, per-K counts and coverage.
- **Cadence:** its own 60 s `setTimeout` chain (`SUMMARY_POLL_MS = 60000`). The line shows minutes, and the live view is the 5 s v0.99 line. It never uses the 12 s tick or the 5 s chain, pauses while hidden, and fetches once on visible.
- **Transport:**
  - a failed poll keeps the last text up to 180 s;
  - then it shows ` · last update N min ago` (greyed) up to 12 min;
  - then `unavailable (Magneto API offline)`.
  - 401, 503, 500 and 404 (`summary needs magneto-api v0.100`) show at once.
- **Colours:** greys only.
- **CI:** `scripts/check-loadshed-summary.mjs`.

## v1.03 — "today partly covered" note on the dry-run summary line

The v1.01 summary line now flags when today's numbers cover only part of the day so far. It uses `days[0].covered_s` against `today_elapsed_s`, which magneto-api has served since v0.101. `covered_s` is clamped to [0, elapsed].

- **Flag:** when the uncovered gap is over 300 s (the same 300 s as yesterday), the Today part ends in ` (partial)`, e.g. `Today: … · held 4 min (partial)`.
  - It is left out while `· partial (clock reset)` shows.
  - Yesterday's ` (partial)` is independent.
  - It combines with `· off now`.
- **Edge cases:**
  - No flag in the first 5 min after midnight, or when `covered_s > elapsed` after a clock jump.
  - DST-safe: elapsed is real seconds from the API, so the client does no clock maths.
  - While stale, the flag stays frozen at the last reply; the client never extrapolates.
- **Hover:** `covered X of Y`.
- **Older API:** an API without `today_elapsed_s` renders exactly as v1.01.

Display only. There is no API change and no new request: it uses the same own 60 s chain and greys only. Checked in CI by `scripts/check-loadshed-summary.mjs` (tests a–l).

## v1.04 — screen-reader axis on the hourly energy bars

The visible `00 06 12 18` axis row under "Today by hour" is now `aria-hidden`. Instead the strip's `role="group"` has `aria-describedby="energy-hours-axis-desc"`, which points to one `aria-hidden` sr-only sentence. It is announced once, as the group's description, and is not read again as content:

- normal day: `Hour marks 00, 06, 12 and 18; 24 bars, one per hour from 00:00.`
- 23 h day (28 Mar 2027): `…; 23 bars, 01:00 skipped (clocks forward).`
- 25 h day (25 Oct 2026): `…; 25 bars, 01:00 twice (+01:00, then +00:00).`

The skipped or repeated hour is derived from the day's hour frame (`axisDescFor`, `lib/hours.mjs`). Marks stay placed by local clock label, at the first occurrence.

Unchanged and byte-identical to v1.03: the per-bar `title` / `aria-label` (v0.96), the `list` / `listitem` structure, the group label with peaks (v0.97), `textAlt`, and the visible axis positions. Display and accessibility only: no API change and no timers. The week strip is unchanged. Checked in CI by `scripts/check-sr-axis.mjs`.

## v1.05 — screen-reader labels on the week energy strip

- The visible weekday row (`Sat … Fri`) under "Last 7 days" is now `aria-hidden`. Each bar already says its weekday and date, so nothing is read twice.
- The group keeps its label (byte-identical) and gets `aria-describedby="energy-days-desc"`. That points to one `aria-hidden` sr-only sentence, read once:
  - `7 days, Sat 10 Oct to Fri 16 Oct; Fri 16 Oct is today, in progress.`
  - On a DST week it adds `; Sun 25 Oct had 25 hours (clocks back).` or `…23 hours (clocks forward).` (`has` when that day is today).
- Today is taken from the API flag, not from the bar's position. Without a today flag the clause is dropped.
- Today's bar reads `Fri 16 Oct · today · 3.2 kWh so far`. DST bars read `· 25 h day (clocks back)` / `· 23 h day (clocks forward)`. Tooltip and aria-label stay one string. Ordinary, partial and missing ("no data") bars are unchanged.
- Top days (Benje): screen readers hear `Top days: Mon 12 Oct 12.4 kWh; …`. The existing ISO text node (`2026-10-12 …`) stays byte-identical in the DOM but is `aria-hidden`. A golden from 027b43b pins it.
- Display and accessibility only: no API, MQTT or dependency change, no new timers, and the 300 s days poll is unchanged. Checked by `scripts/check-sr-week.mjs`.

## v1.07 — Sentinel inputs line uses one batch request

The Sentinel inputs line (v0.93) now makes one request per 5 s tick, `GET /telemetry/sabretooth/sentinel/inputs` (magneto-api 0.102.0 / v1.06), instead of 13 (Sabretooth status plus 11 Sentinel leaves). `/api/inputs` returns the same body as before, byte for byte, and the visible line is unchanged.

- **401** → "inputs unavailable", as before. A network error or bad JSON also gives "inputs unavailable", with no fallback.
- **404** (the API is older than 0.102.0) → falls back to the 12-call path, kept verbatim. The 404 is remembered for 60 s, then the batch is tried again.
- **Any other status** (5xx, proxy 504) → looks exactly as if all 12 calls had returned that status.
- Client only: no API, MQTT or dependency change. Not tied to the 12 s tick or `magneto-refresh`. Checked in CI by `scripts/check-inputs-batch.mjs` (I01–I12 plus a proxy-504 case, compared with goldens recorded on main c877fcc in `scripts/fixtures/inputs-batch-golden.json`).

## v1.08 — inputs line: no 12-call fallback

The v1.07 compatibility path is gone. The Sentinel inputs line always makes exactly one `GET /telemetry/sabretooth/sentinel/inputs` per 5 s tick: no 12-call fallback and no 60 s 404 memo. Helder's v1.06 Pi proof showed the Pi serving magneto-api 0.102.0, so the route always exists there.

- **404** → plain "inputs unavailable", the same as 401, a network error or bad JSON. Still 1 request.
- Every other state renders exactly as on main 39ed7ad.
- I07 and P504 are fake-only states (a real 0.102.0 Pi cannot send them). They are kept as golden checks on the mapping.
- Checked in CI by `scripts/check-inputs-batch.mjs`.

## v1.09 — bar tooltips read once

Each bar on the hourly and weekly energy strips had both `title` and `aria-label` set to the same tooltip text. Chrome exposed that as name + description, so a screen reader could say each bar twice. The bars now keep only `title`: the hover tooltip is unchanged and it is also the accessible name. No bar gets a Tab stop.

- Visible text, every tooltip, the group label and its description are byte-identical to main 6a22a91 (golden `scripts/fixtures/bar-sr-golden.json`).
- Checked in CI by `scripts/check-bar-sr.mjs`.
- Merging waits for Helder's re-listen: one answer per app (once / twice / silent).

## v1.11 — Sentinel cards read one snapshot request

The 12 s render now reads Sabretooth status and the 24 Sentinel cards from one request, `GET /telemetry/sabretooth/sentinel/snapshot` (magneto-api 0.103.0), instead of 25. That makes 13 requests per render instead of 37. Every card shows the same text and colour as before, and so do the mission strip and the fault ticker.

- A `null` reading listed in `link_down` → `L HTTP 504`. A `null` not listed (never seen) → `no sentinel L yet (FastAPI 503)`.
- A failure of the whole request (401, 404, 5xx, proxy 504, bad JSON, network) → every card shows what its own route would have shown. There is no per-leaf fallback, also on 404.
- The 25 per-leaf fetchers stay exported, but the render no longer calls them. DHT and `/inputs` are unchanged. No new timer and no `magneto-refresh` hook.
- Mapper: `lib/snapshot.mjs`. Checked by `scripts/check-snapshot.mjs`, against a golden recorded on 5be873d's 25 per-leaf fetchers.

## v1.12 — per-leaf Sentinel fetchers removed

The 25 single-route fetchers (`fetchSabretoothStatus` and `fetchSabretoothSentinel*`) that the render stopped calling in v1.11 are now removed from `lib/magneto.ts`. The Sabretooth status and Sentinel cards come only from the one `GET /telemetry/sabretooth/sentinel/snapshot` per render, still 13 requests in total. Nothing visible changes.

- The result types stay, because the snapshot result is built from them. The offline banner (`fetchOfflineStatus`), `/inputs` and the `/api` routes are unchanged.
- `scripts/fixtures/snapshot-golden.json` is now frozen: there is no GEN mode, and its `_source` and sha256 are pinned. `scripts/check-snapshot.mjs` checks that the 25 functions are gone.

## v1.14 — Mystique cards read one snapshot request

The 12 s render now reads the five Mystique cards (power, voltage, current, frequency, energy) from one request, `GET /telemetry/mystique/snapshot` (magneto-api 0.104.0), instead of five. Requests per render: 9 instead of 13.

- Every card, the Mystique strip light, the fault ticker and the group sum show exactly what the per-leaf fetchers gave. `stale[leaf]` is the route's own 504 text; a `null` leaf in neither list is `no <leaf> yet (FastAPI 503)`.
- One accepted change (V1): when the API's MQTT link is down past the grace, the text is `<leaf> stale: mqtt link down N s`, without the `(grace G s)` part (the snapshot does not carry the grace).
- A failure of the whole request (401, 404, 5xx, proxy 504, bad JSON, network) → every card shows what its own route would have shown. There is no per-leaf fallback.
- `fetchMystiquePower / Voltage / Current / Frequency / Energy` were left uncalled here and are removed in v1.15. Power history, energy today / hours / days, peak, bill-check, ingest, the offline banner and `/api/near-limit` are unchanged; the €/h line uses the same `power_w` and the locked prices. No new timer and no `magneto-refresh` hook.
- Mapper: `lib/mystique-snapshot.mjs`. Checked by `scripts/check-mystique-snapshot.mjs` (live parity with the real per-leaf fetchers, M01–M14).

## v1.15 — the five per-reading Mystique fetchers removed

`fetchMystiquePower / Voltage / Current / Frequency / Energy` (uncalled since v1.14) are deleted from `lib/magneto.ts`. Screens and requests are unchanged (9 per render, one `GET /telemetry/mystique/snapshot`); only the titles read v1.15.

- Stays: the five result types (`MystiqueSnapshotResults`), `staleText` / `failText` / `bearerFetch`, and `/api/near-limit` (in v1.15 `fetchNearLimitInput` still read `/power`, `/power/history`, `/voltage`, `/current` directly; switched in v1.16).
- `scripts/check-mystique-snapshot.mjs` now compares the snapshot cards with `scripts/fixtures/mystique-singles.json`, the real fetchers' results recorded on b13183b (`GEN=1`) and sha-pinned, and pins that the five fetchers are gone.

## v1.16 — `/api/near-limit` reads the Mystique snapshot

`fetchNearLimitInput` reads `GET /telemetry/mystique/snapshot` + `GET /telemetry/mystique/power/history` (was `/power`, `/power/history`, `/voltage`, `/current`): **4 → 2 requests per 10 s near-limit poll**. `/power/history` stays (the snapshot carries no samples / `now_w`).

- A leaf counts only as a finite number in a 200 snapshot; `null` (never seen / `link_down` / `stale[leaf]`) → that part false, exactly like the single routes' 503 / 504. Snapshot non-200 (401 / 5xx; 404 on an older API — no fallback, no warning) or bad JSON → all three false, history still read. `numField` removed.
- Response (`NearLimitInput`) byte-identical to dd3e14a in 15 states (frozen golden `scripts/fixtures/nearlimit-input.json`, recorded from the real function on dd3e14a; checked in `scripts/check-nearlimit.mjs` section P). `lib/nearlimit.mjs` (3.45 kVA, 3105 / 2760 W, 10 s / 60 s) untouched. No new timer, no `magneto-refresh` hook. Titles v1.16; package stays 0.12.0.

## v1.45 — Sabretooth link-health card

Read-only card in the Sabretooth group, right after "Sabretooth status" (DHT then sits alone in its row above the full-width Relays card). It reads `GET /telemetry/sabretooth/link-health` (magneto-api 0.111.0, schema_version 1) through the GET-only proxy `/api/link-health` (`force-dynamic`, `Cache-Control: no-store`; the token stays server-side) on its own 30 s chain, paused while the tab is hidden. Not on the 12 s tick, no strip / ticker / summary change.

- Shows: ONLINE / OFFLINE `since HH:MM` (or `seen since HH:MM · start not known` after a baseline), STALE (`API broker link down N s` / `waiting for first status after API reconnect`, with `last known …`), UNKNOWN (`no status seen since API start HH:MM`); 1 h and 24 h `on→off` / `off→on` counts with `since HH:MM, building …` while the API is younger than the window, or `at least (memory cap reached)` when the ring truncated (checked first); complete sessions (median / max); the API broker link line; `changed across an API gap: at least N` when > 0; `memory only · since HH:MM`.
- Consumed but not shown as a field: `as_of` (the time in `last update HH:MM`, and the day compare that decides when a time gets its date).
- Not consumed: `as_of_t`. Not shown on purpose: `last_live_message_at` (a retained replay delivered with retain=0 is stamped as live), `repeat_*` (not a reconnect count), `topic`.
- Errors are fixed muted texts: `unauthorized (check MAGNETO_API_TOKEN)` (401), `link health needs magneto-api 0.111.0` (404), `link health unavailable (HTTP n)`, `link health timeout`, `link health unreachable` (also when the token is unset on the web side), `bad payload` / `unsupported schema`. After a good reply, a failed poll keeps the last card dimmed with `last update HH:MM` for up to 3 polls, then the error only.
- Inline styles only (no new `<style>`, no JSX spread), text nodes only, no control of any kind. `scripts/check-link-health.mjs` (CI) uses fixture bodies recorded from the real magneto-api 0.111.0 tracker (006c67dc). Titles v1.45; package stays 0.12.0. Shots: `docs/shots/v1.45/`.

## v1.51 — leaf-age and Sabretooth DHT 1 h / 24 h cards

Two read-only cards for the magneto-api 0.112.0 routes (schema_version 1), each a copy of the v1.45 pattern: a GET-only proxy (`/api/leaves-age`, `/api/dht-stats`; `force-dynamic`, `Cache-Control: no-store`; the token stays server-side), an own 30 s chain paused while the tab is hidden, keep-last-good, text nodes and inline styles only, no controls. Not on the 12 s tick; no strip / ticker / summary change.

- **Leaf ages · live only** (Health group, after FastAPI /health): `X/49 leaves heard live since HH:MM`; per device `heard/leaves live · newest … · oldest …` (Apocalypse `1 leaf · …`; `0/N live · no data yet` after an API restart), Sabretooth `· N quiet` and a `periodic` sub-row (`status · temp · RH` from a fixed list); `API ↔ broker up` or `down N · ages keep counting` with a grey `STALE · API broker link down N`. Only live (retain=0) messages count. No colour depends on an age: quiet relay / sentinel leaves are normal. `topic` / `newest_leaf` never leave the server.
- **Sabretooth DHT · 1 h / 24 h** (Sabretooth group, after Sabretooth DHT, before Relays): last `°C · %RH` with `updated N ago`; 1 h / 24 h min (time) · max (time) · mean; `since HH:MM, building …` / `(memory cap reached)` / `no samples in this window`; largest gap; `24 h max N °C · display only` (`—` when the 24 h window has no sample; no threshold drives anything); `DHT11 · 1 °C / 1 % steps · panel air at the sensor, not room`. Stale (grey values + `STALE · …`) when the API ↔ broker link is down or the last sample is older than 30 s (the API's DHT TTL).
- **DHT 503** (`no live dht samples yet`, after an API restart): `waiting for the first live DHT sample` (`· last update HH:MM` after earlier data), with **no values** and no keep-last-good.
- Errors are fixed muted texts: `unauthorized (check MAGNETO_API_TOKEN)`, `leaf ages need magneto-api 0.112.0` / `DHT stats need magneto-api 0.112.0` (404), `… unavailable (HTTP n)`, `… unavailable (bad payload)`, `…: unsupported schema`, `… timeout`, `… unreachable`. After a good reply these keep the last card dimmed with `last update HH:MM` for up to 3 polls, then the error only.
- `scripts/check-leaves-age.mjs` and `scripts/check-dht-stats.mjs` (CI) use fixture bodies recorded from the real magneto-api 0.112.0 `app/leaf_health.py` (07f85e40), sha-pinned. `scripts/fake-magneto-api-v151.mjs` (not shipped, not in CI) serves them on 127.0.0.1:8765 for the dummy token only (`FAKE_MODE`). Titles v1.51; package stays 0.12.0. Shots: `docs/shots/v1.51/`.

## v1.47 — npm audit fix (dependencies only)

`npm audit` on 0910773 reported 2 findings: `next` 15.5.27 (critical GHSA-2464-fhr4-w9xw, high GHSA-p3m5-59mp-jv5r) and `postcss` 8.4.31, pinned exactly by next (high; GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849). None was reachable here (no image optimizer use, no Server Actions, no CSS files), but the fix is a patch move.

- The lock moves `next` 15.5.27 → 15.5.28 (`package.json` keeps `^15.0.0`), and `"overrides": { "next": { "postcss": "^8.5.23" } }` moves next's postcss 8.4.31 → 8.5.32. Lock written with npm 10.8.2 (Node 20, as CI). `npm audit` → 0.
- Why the override: next 15.5.x pins `postcss` to exactly 8.4.31, so `npm audit fix` cannot move it (its `--force` suggestion is next 16, a major). Drop the override when moving to a next that ships postcss >= 8.5.23.
- Never run `npm audit fix` in a working tree (it rewrites `package-lock.json`); `npm audit` alone is read-only. No code, title or package version change: titles stay v1.45, package stays 0.12.0.

## v1.62 — Mystique power stats

Read-only card in the Mystique group, immediately after the v1.59 continuity card. It reads `GET /telemetry/mystique/power/stats` (magneto-api 0.116.0, schema 1) through the GET-only proxy `/api/power-stats` (`force-dynamic`, `Cache-Control: no-store`; the token stays server-side). Own 30 s chain. Window toggle 15 min | 1 h (900 | 3600), default 1 h, state only. Sample stats of received `power_w` in watts, not energy and not time-weighted. Package 0.13.0. Titles stay v1.59. No API, desktop, MQTT, or firmware change. Human prove: `docs/v162-prove-steps.md`.

## v1.65 — Mystique energy by month

Read-only card in the Mystique group, on the line after the bill-check card. It reads `GET /telemetry/mystique/energy/months` (magneto-api 0.117.0, schema 1) through the GET-only proxy `/api/energy-months` (`force-dynamic`, `Cache-Control: no-store`; the token stays server-side). The proxy keeps the frozen months rule `^(?:[1-9]|1[0-3])$` and the card always asks for 12. Own 300 s chain. Twelve calendar-month bars, oldest first, from the API's Lisbon-midnight energy_wh snapshots. The current month runs to the last midnight, not live. No summed kWh and no euros. A missing route is the plain text `energy months unavailable (HTTP 404)`. Package 0.14.0. Titles stay v1.59. No API, desktop, MQTT, or firmware change. Human prove: `docs/v165-prove-steps.md`.

## v1.67 — title follows the package version

The tab title, the h1 and the subtitle read the `package.json` version (`Magneto — v0.15.0`, `web v0.15.0)`) instead of the old slice label. `scripts/check-title-version.mjs` keeps them equal. The earlier "Titles stay v1.59." lines in the v1.62 and v1.65 sections are their slices' record and stay as written. Package 0.15.0. No card, API, desktop, MQTT, or firmware change.

## v1.68 — Sabretooth link-health time rows

The Sabretooth link-health card shows, for each of the 1 h and 24 h windows, how long the link was online, offline and unknown, and how long the API's own broker link was down. Those two time rows are the first rows under the state word, above the existing count rows. The 24 h sessions line is `N complete · min · median · max · last`. Durations use `fmtSpan`: rounded down to the minute, `0m` for zero, `under 1m` below a minute, `Nm` or `Nh Nm`, no days. `fmtDur` is unchanged. A missing field shows `—`. A present but invalid value, or a value above its bound, makes the whole card `link health unavailable (bad payload)`. A sum of online, offline and unknown that misses the window by more than 0.1 s adds a note; the API link-down time is not part of that sum. The window pin is enforced (1h=3600, 24h=86400; any other window_s errors with E_BAD). Package 0.16.0 (`Magneto — v0.16.0`). Web only: no API, desktop, MQTT, or firmware change. The page citation `magneto-api v0.54 @ c39cb6a` stays as written. Human prove: `docs/v168-prove-steps.md`.

## v1.71 — Mystique bill-check card polish

The Mystique bill-check card says its euro lines and its footer are the route's own estimate, and its verdicts say `(route ±2 kWh)`. `ROUTE_TOLERANCE_KWH` in `lib/billcard.mjs` is 2, the same value as magneto-api `app/bill_check.py:33` at `4c8303bc`. This constant must change with the API constant. When the route returns more than 3 bills the card adds `showing 3 of N bills (newest first)` (the 3 is `MAX_BILLS`). `bills invalid (FastAPI 503)` stays amber and gains one fixed hint. Any other 503 shows red `bill-check unavailable (HTTP 503)`. That 503 rule is bill-check-local: other cards keep a bare 503 as their single "no … yet" text (for example `scripts/check-energy-snapshot.mjs`). Package 0.17.0 (`Magneto — v0.17.0`). Web only: no API, desktop, MQTT, or firmware change. Human prove: `docs/v171-prove-steps.md`.

## v1.72 — Mystique energy integrity

Read-only card in the Mystique group, immediately after the bus line. It reads `GET /telemetry/mystique/ingest` through the existing GET-only proxy `/api/ingest` (there is no `/api/ingest-card`). Own 30 s chain, paused while the page is hidden. It shows the 7-field reject strip, the last rebaseline, coarse holds, the rEa+ fine register and absorb step, and "since API start". An `ok: false` result from `/api/ingest` gains an additive `reason` (`token_unset`, `timeout`, `unreachable`, `unauthorized`, `not_found`, `http_error`, `bad_json`, `bad_payload`); `ok`, `error` and `status` stay as they were. `app/api/ingest/route.ts` is unchanged. The subtitle cite `magneto-api v0.54 @ c39cb6a` stays as written. Package 0.18.0 (`Magneto — v0.18.0`). Web only: no API, desktop, MQTT, or firmware change. Human prove: `docs/v172-prove-steps.md`.

## v1.77 — Sabretooth link: ignored bad status payloads

The Sabretooth link card ("Sabretooth link · read-only") shows one more muted line, taken from `totals.rejected_payloads` of `GET /telemetry/sabretooth/link-health`, a field magneto-api already serves and the web dropped. It is the number of Sabretooth status payloads that were neither `online` nor `offline`. The API ignored them and counted them since it started. When that count is an integer N ≥ 1 the card adds `bad status payloads ignored: N since API start` after the gap line. N = 0, or an older API that omits the key, shows no line (the card stays as on main). A present but invalid value (not an integer ≥ 0) makes the whole card `link health unavailable (bad payload)`, the same as any other bad totals count. After a good reply, a failed poll keeps the last card dimmed, including that line, for up to 3 polls. The proxy whitelist grows by that one integer. No new route, fetch, timer, colour, tooltip, strip, ticker or summary change. Package stays 0.18.0 (`Magneto — v0.18.0`, `web v0.18.0)`). Web only: no API, desktop, MQTT, or firmware change. The subtitle cite `magneto-api v0.54 @ c39cb6a` stays as written. Human prove: `docs/v177-prove-steps.md`.

## v1.81 — state-saving card

Read-only **State saving · read-only** card in the Health group, immediately after the leaf-age card. It reads `GET /state/persist` (magneto-api 0.119.0, eleven saver counters, memory only) through the GET-only proxy `/api/state-persist` (`force-dynamic`, `Cache-Control: no-store`; the token stays server-side). Own 30 s chain, paused while the tab is hidden, never the 12 s tick. It does not feed the Health group summary.

Six render states, each with `data-state`: `loading`, `ok`, `disabled`, `error`, `unauth`, `kept`. `enabled: false` is information ("State saving is off on this API"), not an error, and shows no counters. A fresh API (`writes_ok` 0 and the `last_*` fields null) is `ok` with `none` and "no write yet this run". `last_error` is shown as a fixed category only (`permission denied`, `folder missing`, `not a folder`, `disk or system error`, `other error`, or `none`), never the API string. A 401 or an unset token returns a code only; the card shows the existing fixed unauthorized and token-unset texts. A bad payload, 404, 500, or unset token does not keep stale numbers. Timeout, unreachable, and HTTP 502/503/504 keep the last good card dimmed for up to 3 polls.

Package **0.19.0** (`Magneto — v0.19.0`, `web v0.19.0)`). Web only: no API, desktop, MQTT, or firmware change. The subtitle cite `magneto-api v0.54 @ c39cb6a` stays as written. `scripts/check-state-persist.mjs` is in CI (and `--base` against `8230a63b`). `scripts/fake-magneto-api-v181.mjs` is not. Human prove: `docs/v181-prove-steps.md`.

## v1.84 — midnight readings card

Read-only **Midnight meter readings · read-only** card in the Mystique energy group, immediately after the monthly card. It reads `GET /telemetry/mystique/energy/midnights?days=31` (magneto-api 0.120.0: the energy reading stored at each Lisbon midnight) through the GET-only proxy `/api/midnights` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server; the upstream path is one fixed literal, so no browser query reaches Magneto). Own 300 s chain, paused while the tab is hidden; never the 12 s tick.

Seven render states, each with `data-state`: `loading`, `ok`, `empty`, `waiting`, `error`, `unauth`, `kept`. Rows are newest first (today on top); the newest 7 are open and the older ones sit in a native `<details>` (all rows stay in the page). A reading shows kWh with one decimal (half-up from the integer Wh); the exact three-decimal value and Wh are in the row's `title` and `aria-label`. A day with no snapshot shows `—` and "no reading". A reading taken before midnight (the API's `t` is on the previous evening) says "read 23:59 on 30 Nov"; a late snapshot says "late, read HH:MM". The card shows readings only: no daily use, no totals, no euros. A bad payload, a gap in the 31 dates or an inconsistent count is an error with no numbers. A 401 drops the data at once; timeout, unreachable and 502/503/504 keep the last good rows greyed for up to 3 polls. The "last good HH:MM:SS" clock is this browser's own local time, while the footer "as of HH:MM" is the API's Lisbon time; in a browser outside Lisbon they differ by the zone offset (same as the v1.81 card).

Package **0.20.0** (`Magneto — v0.20.0`, `web v0.20.0)`). Web only: no API, desktop, MQTT, or firmware change. `scripts/check-midnights.mjs` is in CI (and `--base` against the pre-slice main). `scripts/fake-magneto-api-v184.mjs` is not.

## v1.87 — energy cost by month card

Read-only **Energy cost by month · read-only** card in the Mystique energy group, immediately after the monthly kWh card and before the midnight readings card. It reads `GET /telemetry/mystique/energy/months/cost?months=12` (magneto-api 0.121.0: each calendar month's kWh priced at 0.1638 €/kWh plus 0.2833 €/day, no VAT) through the proxy `/api/months-cost` (one GET handler; Next also answers HEAD, which runs the GET once, and OPTIONS, which reads nothing upstream) (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server; the upstream path is one fixed literal, so no browser query reaches Magneto). Own 300 s chain, paused while the tab is hidden; never the 12 s tick.

Eight render states, each with `data-state`: `loading`, `ok`, `empty`, `waiting`, `error`, `unauth`, `kept`, `stale`. Rows are newest first (this month on top); the newest 3 are open and the other 9 sit in a native `<details>` (all rows stay in the page). A priced month shows the API's own `total_eur` in pt-PT form (`56,46 €`); the energy and power split is in the row's `title` and `aria-label`. The card re-prices and re-rounds nothing. A month the API cannot price (pending, unknown, or this month before its first full day) shows `—` and a fixed note, never 0. With no priced month at all the card says so and shows no total (the API's totals are null, not 0). A bad payload (a gap in the 12 months, an EUR set where the API cannot price, a total that is not energy + power, totals that do not add up) is an error with no numbers. A 401 drops the data at once; timeout, unreachable and 502/503/504 keep the last good rows greyed with a `stale` pill for up to 2 failed polls and drop them at the 3rd (about 900 s plus fetch time; a hidden tab shows them greyed with their true age until the refetch lands); a 500, a bad payload, a 404 and the two fixed 503 answers (`no energy snapshots yet`, `timezone unavailable`) do not keep. The "last good HH:MM:SS (this browser)" clock is the browser's local time; the footer "as of HH:MM (API time)" is the API's. The API's `reason` text is never shown or forwarded: only the two known reasons (`missing snapshot`, `counter decreased`) pass, as an exact match. Rows older than 900 s on this browser's monotonic clock also grey out with the `stale` pill until the next answer.

Package **0.21.0** (`Magneto — v0.21.0`, `web v0.21.0)`). Web only: no API, desktop, MQTT, or firmware change. `scripts/check-months-cost.mjs` is in CI (plain and `--post-build`). `scripts/fake-magneto-api-v187.mjs` is not.

## v1.90 — energy window card

Read-only **Energy in a date range · read-only** card in the Mystique group, immediately after the midnight readings card. It reads `GET /telemetry/mystique/energy/window?start=YYYY-MM-DD&end=YYYY-MM-DD` (magneto-api 0.122.0: kWh between two local calendar days, both inclusive) through the GET-only proxy `/api/energy-window` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. No `setTimeout`, `setInterval`, or visibility listener. Each request uses one `AbortSignal.timeout` of 10 s and a manual `AbortController` (not `AbortSignal.any`). A newer request aborts the older one, and that abort is ignored before any error mapping, so it is never shown as a timeout. Unmount aborts too.

Presets are Yesterday, Last 7 days (the button says "7 closed days"), This month so far, and Last month, plus a custom range. They are resolved from the Europe/Lisbon calendar inside an effect, and every preset ends at yesterday or earlier. On the 1st, This month so far is disabled and the button reads "This month so far · from the 2nd". Until today's midnight reading is stored, Yesterday, Last 7 days, This month so far, and (on the 1st) Last month stay pending. The card fetches Last month once on mount. A custom range that ends today or later is allowed: the API's pending answer is shown, with "starts in the future" when the start is after the API's today. Dates are validated with the API's four reasons, in the API's order, including years 0001–0099 (those are out of bounds, not a bad date). The number is the API's own `kwh` at one decimal. Pending and unknown show an em dash, never 0. A bad payload shows no number. The audit trail sits in a closed `<details>`. Readings are kept 400 days; that hint is on the custom range.

Human prove, after this is merged, against the real API: the page title and h1 read `Magneto — v0.22.0`. The card appears under the midnight readings and shows Last month without a click. Last month's kWh equals the monthly kWh card for that month when **both** are ok. A month row that is ok while the window says unknown / counter decreased is the documented difference (the month card compares only its two boundaries; the window also checks interior stored days), not a failure. A custom range equal to a bill period shows the same kWh as that bill's `our_kwh`. This month so far is disabled on the 1st; from the 2nd it shows a number once that day's midnight reading is stored, and an em dash with the pending sentence before that. A wrong token shows `unauthorized (check MAGNETO_API_TOKEN)` and no number.

Package **0.22.0** (`Magneto — v0.22.0`, `web v0.22.0)`). Web only: no API, desktop, MQTT, or firmware change. The plain CI step runs with TZ unset (GitHub-hosted ubuntu-24.04 is UTC). A second step runs with `TZ=America/Los_Angeles`. `scripts/check-energy-window.mjs` also compares a positive-offset zone. `scripts/fake-magneto-api-v190.mjs` is not in CI.

## v1.92 — energy window clock fallback and nits

The energy-window card stays on the page when the browser cannot produce a Europe/Lisbon calendar day. `lisbonToday` is total: the clock function, the `Intl` constructor, `formatToParts` and the parts walk sit in one try, and any failure returns null. Mount, a preset click and Check again then show `energy window: Lisbon calendar unavailable`, with the four presets as label-only disabled buttons. The idle first render is unchanged (no buttons, `loading…`). A custom Apply still sends one request, and that result keeps the clock text once, as `clockNote`. The sentence is not repeated while it is already the message. Check again re-checks the clock: a preset in flight is aborted once and its late reply is dropped; the same custom range is fetched once. `start` returns a Promise. No entry point throws synchronously, and none of them reject.

On the previous main (`70fe70b3`) a broken clock made `start`, `select` and `again` throw synchronously. Under jsdom with React 19.3.0 that unmounts the whole React root, sibling cards included, so the dashboard page fails to render. This slice removes that throw. Neither guard is needed to stop a throw (the try turns any throw into null), and neither is redundant: `Array.isArray` rejects a non-throwing array-like and limits the walk to real arrays, and the element check rejects a primitive element. They stay as defence in depth.

N-116..N-121 land in the same slice: the caption says Last month stays pending on the 1st, a same-range click moves the pressed button, the in-progress rows are built from pending and unknown bodies, the sequence-check cite matches the source line, the result region uses `role="group"` with the card's aria label, and a plain run prints `EW16 SKIP`.

Package stays **0.22.0** (`Magneto — v0.22.0`, `web v0.22.0)`). v1.92 is this label only. Web only: no API, desktop, MQTT, or firmware change. The proxy route is unchanged. A wrong but finite clock still ends on the existing HTTP 400 text; that case is parked. Desktop shows this clock sentence twice; this card shows it once.

Human prove, after this is merged, normal path only: `title-h1-v0.22.0`, `card-last-month-on-mount`, `caption-on-the-1st`, `same-dates-pressed-moves`. The broken-clock path is EW17–EW20 in CI.

## v1.93 — comment wording and fail-on-main CI

Label only. Package stays **0.22.0** (`Magneto — v0.22.0`, `web v0.22.0)`). Web only: no API, desktop, MQTT, or firmware change.

The two `lisbonToday` guards stay as defence in depth. CI requires EW17–EW20 to fail on `70fe70b3` for the pinned reasons. The step is `EW17-EW20 must fail on 70fe70b3 (fail-on-main)` in `.github/workflows/ci.yml`. `actions/checkout` and `actions/setup-node` are at major v7. Repo scripts stay on Node 20.

## v1.96 — energy by ISO week card

Read-only **Mystique energy by week · read-only** card in the Mystique group, directly after the monthly kWh card. It reads `GET /telemetry/mystique/energy/weeks?weeks=N` (magneto-api 0.123.0: ISO-8601 weeks, Monday 00:00 to Monday 00:00 in `MAGNETO_TZ`, from the Lisbon-midnight snapshots) through the new server proxy `/api/energy-weeks`; the token stays on the server. The card shows the API's rows only: it never computes a week, never adds weeks up and shows no euros.

Weeks shown: 8 by default (the API default), or 13, 26 or 57 (the API maximum) from four buttons. The choice is not saved. A new choice aborts the request in flight; the previous chart stays dimmed, labelled with the new count, until the new answer is validated. `ok` is a solid bar, `partial` has an amber cap (late Monday reading), `in_progress` is hatched and says how many of 7 days it covers and to which midnight, `unknown` is a dashed outline with its reason, `pending` is an empty outline waiting for today's reading; `unknown` and `pending` never show a number. A leading run of two or more weeks before the first stored reading is one line ("48 earlier weeks before history …" on a young store at 57 weeks); the current week always keeps its bar. A native "Week by week" table lists every row. A week with a clock change says so (167 h or 169 h), from the two snapshot offsets the API sent. A stale feed (`snapshots.last_day` before `today`) is called out.

Errors: 401 is the usual unauthorized text; the empty store is the grey waiting text; a Pi still on 0.122.0 answers 404 and the card says `energy weeks need magneto-api 0.123.0 (HTTP 404)` in grey while the rest of the page is unaffected; the card keeps polling every 300 s, so it heals after the API deploy. A body that fails validation (echo of `weeks_requested`, contiguous ISO labels checked against `start_day`, status invariants, totals) is a bad payload, never a number.

Package **0.23.0** (`Magneto — v0.23.0`, `web v0.23.0)`). Web only: no API, desktop, MQTT, or firmware change. 39 existing `scripts/check-*.mjs` pins move to 0.23.0. `scripts/check-energy-weeks.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `WK1 WK10 WK12 WK14 must fail on 4453ca01 (fail-on-main)`). Fixtures are verbatim bodies of the real route at magneto-api `6c966c91`. `scripts/fake-magneto-api-v196.mjs` is not in CI.

The prove blocks are not in this repo; they are the reviewed `W0`-`W4` PowerShell 5.1 blocks of the v1.96 paper (the revision Teca ACCEPTs; currently proposed: `blocks-r7/`). One name per thing: `$v196_root` is only the scratch folder `%TEMP%\mv196`, and `$v196_clone` is the clone directory. W0 requires the window to be at the clone root and checks that port 3000 is free FIRST (every port check in W0, W3 and W4 goes through one helper that returns a fresh result on each call, so a result from an earlier check or an earlier paste can never be reused) (a STOP there leaves `clone.txt` untouched); only then does it empty `clone.txt`, and on PASS only it records the root as `clone=<path>`; W1-W4 read `$v196_clone` from that file, never from a variable left over from an earlier paste. W3 records the dev-server process it started (PID and process start time, plus the port-3000 listener when it is a descendant of that process) in `%TEMP%\mv196\state.txt`. W1-W3 each STOP before doing anything if `GIT_DIR`, `GIT_WORK_TREE` or another git location variable is set, or if a git config-injection variable (`GIT_CONFIG_PARAMETERS` or `GIT_CONFIG_COUNT`) is set, or if the current location does not equal `$v196_clone`, or if `git -C $v196_clone rev-parse --show-toplevel` does not return the same path (paths compared as `.ProviderPath` on both sides), so W2 never runs `npm ci` outside the clone. W4 differs by design: it first stops only the processes W3 recorded, and it needs no clone record to do so (a recorded PID is acted on only if its start time still matches; then its child processes are stopped, where a child counts only if its CreationDate is at or after its parent's CreationDate, at every level of the walk; a stale ParentProcessId left by a reused PID does not qualify, and a missing CreationDate never qualifies; nothing is ever stopped by name), after the stop it waits until the stopped processes are gone (at most 2 s), takes the process list again and, in one bounded second pass, stops any process of the recorded tree that is still running (same PID and same CreationDate as first seen) or was started after the first list; each process's own stop time is taken in UTC right after its stop returns, and there a child counts only if its parent is the same live process as first seen (listed, same PID and same CreationDate), or its parent's PID is not listed at all and the child was created strictly before that parent's own stop time (CreationDates are compared in UTC; parent CreationDates come from the first list); a stopped PID that another process now holds (listed with a different or unreadable CreationDate) is never walked from, and a child created at or before its parent's stop time under such a PID, or at exactly the stop time of a parent that is gone, is reported, never stopped, and W4 FAILs; a process of the tree that is still running at the second look (a grandchild born between the first stop and its parent's second-pass stop, say) is reported and W4 FAILs; it FAILs with its own message naming Get-CimInstance if the process list is unavailable (a later guard STOP says so too); and it polls port 3000 for up to 10 s and FAILs at the end if port 3000 is still busy; only after that does it run the same guard and then `git -C $v196_clone status --porcelain`. Every `git status` read in W0-W4 reads `$LASTEXITCODE` in the next statement, and a non-zero exit code is a STOP or FAIL; no block prints PASS from an empty status list.

Each prove block makes `$ErrorActionPreference = 'Continue'` safe in this order: the save of the current value is the first statement inside the dot-sourced `. {` scriptblock, the set to `Continue` is the second, and one `try` covers the rest of the block, including the final `V196End 'PASS ...'` line, with a `finally` that holds only the restore. The session value (for example Stop) is therefore back after a normal end, an early `return` or a throw, and the blocks do not assume the session preference is already Continue. Under Stop, stderr from `git pull` in W1 or `npm ci` in W2 would otherwise be a terminating error and the evidence log would not be written.

## v1.99 — weekly EUR cost card

Read-only **Energy cost by week · read-only** card in the Mystique group, directly after the ISO-week kWh card and before the monthly EUR card. It reads `GET /telemetry/mystique/energy/weeks/cost?weeks=N` (magneto-api 0.124.0, `api:app/main.py:601-631`: the `/energy/weeks` rows priced at the bill-check tariff, no VAT) through the new server proxy `/api/weeks-cost`; the token stays on the server. The card shows the API's own `energy_eur`, `power_eur`, `total_eur` and `totals.*` verbatim. It never multiplies kWh or days by a tariff and never sums row euros to invent a displayed total.

Weeks shown: 8 by default, or 13, 26 or 57 from four buttons. The choice is not saved. Newest three weeks show when 8 or more are requested; a closed native `<details>` lists every week, newest first, with kWh, days covered, energy, power and total. Null euros render as an em dash, never `0,00 €`. Pending weeks use the fixed label `waiting for Monday reading`. A leading run of two or more before-history unknown weeks folds into one line. When no week is priced the totals line stays hidden and the card says `no priced week yet · waiting for Monday snapshots`. A stale feed (`snapshots.last_day` before `today`) is an amber note. Clocks are labelled Lisbon.

Errors: 401 is the usual unauthorized text; the empty store is the grey waiting text; a Pi still on 0.123.0 answers 404 and the card says `weeks cost needs magneto-api 0.124.0` in grey. A body that fails validation (`vat_included === false`, positive prices, `reason === null` unless `unknown`, EUR cents, row totals, weeks_requested echo, contiguous ISO labels) is a bad payload, never a number.

Package **0.24.0** (`Magneto — v0.24.0`, `web v0.24.0)`). Web only: no API, desktop, MQTT, or firmware change. 39 existing `scripts/check-*.mjs` pins move to 0.24.0. `scripts/check-weeks-cost.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `WC1 WC10 WC12 WC14 must fail on 234e2eef (fail-on-main)`). Fixtures are verbatim bodies of the real route at magneto-api `36928ed4`. `scripts/fake-magneto-api-v199.mjs` is not in CI.

## v1.102 — energy cost in a date range card

Read-only **Energy cost in a date range · read-only** card (`<WindowCostCard />`) in the Mystique group, immediately after the energy-window card. It reads `GET /telemetry/mystique/energy/window/cost?start=YYYY-MM-DD&end=YYYY-MM-DD` (magneto-api 0.125.0, `app/energy_window_cost.py:1-77`, `app/energy_window.py:35-133`, `app/main.py:602-642`: the `/energy/window` body priced at the bill-check tariff, no VAT) through the GET-only proxy `/api/window-cost` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. No `setTimeout`, `setInterval`, or visibility listener. Each request uses one `AbortSignal.timeout` of 10 s and a manual `AbortController`. A newer request aborts the older one, and that abort is ignored before any error mapping.

Presets match the energy-window card: Yesterday, Last 7 days, This month so far, and Last month, plus a custom range. They are resolved from the Europe/Lisbon calendar inside an effect. The headline is the API's own `total_eur` in pt-PT form; the energy and power split, kWh and day count sit under it. A `partial` window keeps a visible `(partial)` badge. Pending and unknown windows show an em dash, never `0,00 €`. The ex-VAT tariff caption is formatted from the API `prices`. Clocks (`as of` and `last good`) are labelled Lisbon. On any error the displayed range EUR is wiped so a prior range cannot be misattributed; a 401 or unset token also clears `last good`. A Pi still on 0.124.0 answers 404 and the card says `window cost needs magneto-api 0.125.0`. The audit trail sits in a closed `<details>`.

Package **0.25.0** (`Magneto — v0.25.0`, `web v0.25.0)`). Web only: no API, desktop, MQTT, or firmware change. 40 existing `scripts/check-*.mjs` pins move to 0.25.0. `scripts/check-window-cost.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `WNC1 WNC10 WNC12 WNC14 must fail on 6d36a3ee (fail-on-main)`). Fixtures are verbatim bodies of the real route at magneto-api `617f4166`. `scripts/fake-magneto-api-v1102.mjs` is not in CI.

## v1.105 — daily energy (kWh) card

Read-only **Daily energy (kWh) · read-only** card (`<EnergyDailyCard />`) in the Mystique group, immediately after the window-cost card. It reads `GET /telemetry/mystique/energy/daily?days=N` (magneto-api 0.126.0, `app/energy_daily.py:1-110`, `app/main.py:603-631`: Lisbon-midnight snapshot history, kWh only, oldest first, never 504, zero EUR or tariff fields) through the GET-only proxy `/api/energy-daily` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. No `setTimeout`, `setInterval`, or visibility listener. Each request uses one `AbortSignal.timeout` of 10 s and a manual `AbortController`. A newer request aborts the older one, including a same-range re-click, and that abort is ignored before any error mapping.

Presets are 7d, 31d, 90d and 399d (default 31d), plus a collapsed custom `1..399` input. The headline is the count of valid (`ok` + `partial`) days and the summed API kWh with a dot (`184.6 kWh`), or an em dash when no day is valid. The newest seven days show newest-first; a closed native `<details>` lists every requested day newest-first. The reverse is a non-mutating `days.slice().reverse()`. Null kWh renders as an em dash, never `0.0 kWh`. A measured zero renders `0.0 kWh`. The `(partial)` badge is gated on `status === "partial"` only. Clocks (`as of` and `last good`) are labelled Lisbon. On any error the displayed rows are wiped; a 401 or unset token also clears `last good`. A Pi still on 0.125.0 answers 404 and the card says `energy daily needs magneto-api 0.126.0`. The empty store is the grey waiting text. The audit trail states the vacuously true intra-day reset blind spot.

Package **0.26.0** (`Magneto — v0.26.0`, `web v0.26.0)`). Web only: no API, desktop, MQTT, or firmware change. 41 existing `scripts/check-*.mjs` pins move to 0.26.0. `scripts/check-energy-daily.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `ED1 ED10 ED12 ED14 must fail on bb3fde09 (fail-on-main)`). Fixtures are verbatim bodies of `build_daily` at magneto-api `24e7133c`. `scripts/fake-magneto-api-v1105.mjs` is not in CI.

## v1.108 — daily energy cost (EUR) card

Read-only **Daily energy cost · read-only** card (`<DailyCostCard />`) in the Mystique group, immediately after the daily kWh card. It reads `GET /telemetry/mystique/energy/daily/cost?days=N` (magneto-api 0.127.0, `app/energy_daily_cost.py:1-116`, `app/main.py:604-634`: the `/energy/daily` rows priced at the bill-check tariff, no VAT) through the GET-only proxy `/api/daily-cost` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. No `setTimeout`, `setInterval`, or visibility listener. Each request uses one `AbortSignal.timeout` of 10 s and a manual `AbortController`. A newer request aborts the older one, including a same-range re-click, and that abort is ignored before any error mapping.

Presets are 7d, 31d, 90d and 399d (default 31d), plus a collapsed custom `1..399` input. The headline is the API's own `totals.total_eur` in pt-PT form (`37,80 €`), with the energy and power split and `ex-VAT`, or an em dash when `days_priced === 0` (never `0,00 €`). The sub-line shows the API-returned `prices.energy_eur_per_kwh` and `prices.power_eur_per_day` formatted with `fmtRate`, plus `no VAT`. The newest seven days show newest-first; a closed native `<details>` lists every requested day newest-first. The reverse is a non-mutating `days.slice().reverse()`. Null EUR renders as an em dash. A measured `0 Wh` day is priced (`0,00 €` energy + `0,28 €` power = `0,28 €`). The `(partial)` badge is gated on `status === "partial"` only. Clocks (`as of` and `last good`) are labelled Lisbon. On any error the displayed rows are wiped; a 401 or unset token also clears `last good`. Retry uses a fresh generation. A Pi still on 0.126.0 answers 404 and the card says `daily cost needs magneto-api 0.127.0`. The empty store is the grey waiting text. The audit trail states the vacuously true intra-day reset blind spot. Integer-cent additivity is checked on the API fields only; the card never multiplies kWh by a tariff.

Package **0.27.0** (`Magneto — v0.27.0`, `web v0.27.0)`). Web only: no API, desktop, MQTT, or firmware change. 42 existing `scripts/check-*.mjs` pins move to 0.27.0. `scripts/check-daily-cost.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `DC1 DC10 DC12 DC14 must fail on d44fd27b (fail-on-main)`). Fixtures are verbatim bodies of `build_daily` + `build_daily_cost` at magneto-api `b580e6e8`. `scripts/fake-magneto-api-v1108.mjs` is not in CI.

## v1.111 — Sabretooth DHT history card

Read-only **Sabretooth DHT · history · read-only** card (`<SabretoothDhtHistoryCard />`) in the Sabretooth group, immediately after the 1 h / 24 h stats card. It reads `GET /telemetry/sabretooth/dht/history?window_s=N` (magneto-api 0.128.0, `app/dht_history.py:1-209`, `app/main.py:978-998`: in-memory DHT ring samples, oldest first, never 504) through the GET-only proxy `/api/dht-history` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. No `setTimeout`, `setInterval`, or visibility listener. Each request uses one `AbortSignal.timeout` of 10 s and a manual `AbortController`. A newer request aborts the older one, including a same-window re-click, and that abort is ignored before any error mapping. A window switch clears the previous chart.

Presets are 15 min, 1 h, 6 h and 24 h (default 1 h), plus a collapsed custom `60..86400` s input and Refresh. Two stacked SVG charts plot API samples only: temperature then humidity, sharing one Europe/Lisbon time axis labelled `(Lisbon)`. Axis labels are derived from `as_of_t`; the raw `as_of` string appears on the metadata line, also labelled `(Lisbon)`. The path breaks when consecutive sample wall times differ by more than 30 s or go backwards. A lone point is a dot. Empty windows never draw a zero line. Per-field readout uses the API min, max, last and count. A closed native `<details>` lists the newest 50 samples newest-first. Temperature and humidity rows pair by index only when both series have equal length and identical timestamp sequences; otherwise they render as separate rows. Null values render as an em dash. On any error the chart and readout are wiped. A Pi still on 0.127.0 answers 404 and the card says `DHT history needs magneto-api 0.128.0`. An empty, expired or future-only ring is the grey waiting text `waiting for the first live DHT sample`. A narrow 200 with both fields empty says `no samples in this window`. Lint is not part of this gate: the tree has no ESLint config.

Package **0.28.0** (`Magneto — v0.28.0`, `web v0.28.0)`). Web only: no API, desktop, MQTT, or firmware change. 43 existing `scripts/check-*.mjs` pins move to 0.28.0. `scripts/check-dht-history.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `DH1 DH10 DH12 DH14 must fail on 35df328c (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `58351f29`. `scripts/fake-magneto-api-v1111.mjs` is not in CI.

## v1.117 — Sabretooth LED mode card

Read-only **Sabretooth LED · mode · read-only** card (`<SabretoothLedModeCard />`) in the Sabretooth group, immediately after the DHT history card and before Relays. It reads `GET /telemetry/sabretooth/led/mode` (magneto-api 0.129.0: two strips, `asteroid-m` then `outdoor`, modes `solid` / `christmas` / `unknown`, always 200 when authorized) through the GET-only proxy `/api/led-mode` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The card polls every 30 s on its own `setTimeout` chain, paused while the tab is hidden. Modes are changed in Home Assistant; this card never writes.

Each row shows the reported mode, whether it is live or last known (retained), and how long ago it was seen. Unknown modes show `UNKNOWN` and `never reported`. A stale known mode is dimmed with `STALE · last known`. Link-down, offline, and unknown Sabretooth status each have a banner and dim both rows. Fetch errors keep the last known rows dimmed under the error banner. `rejects N` appears only when N is greater than 0. A Pi still on 0.128.0 answers 404 and the card says `LED mode needs magneto-api 0.129.0`. 401 and 403 use the usual unauthorized text.

Package **0.29.0** (`Magneto — v0.29.0`, `web v0.29.0)`). Web only: no API, desktop, MQTT, or firmware change. 44 existing `scripts/check-*.mjs` pins move to 0.29.0. `scripts/check-led-mode.mjs` is the new check and is in CI (plain and `--post-build`). Fixtures are verbatim TestClient bodies of magneto-api `82a0414b`. `scripts/fake-magneto-api-v1117.mjs` is not in CI.

## v1.120 — Sabretooth link-health transitions card

Read-only **Sabretooth link · transitions · read-only** card (`<SabretoothLinkHealthTransitionsCard />`) in the Sabretooth group, immediately after the link-health summary card and before Sabretooth DHT. It reads `GET /telemetry/sabretooth/link-health/transitions?window_s=N&limit=M` (magneto-api 0.130.0: in-memory Sabretooth link ring, newest first, always 200 when authorized) through the GET-only proxy `/api/link-health-transitions` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The card polls every 30 s on its own `setTimeout` chain, paused while the tab is hidden. Window presets are 15 min, 1 h, 6 h and 24 h (default 24 h). Limit presets are 50, 200 and 500 (default 200). Query selectors are GET-only; this card never writes.

Each row shows `#seq`, a Europe/Lisbon timestamp labelled `(Lisbon)`, age, kind, a counted or uncounted chip, `from → to`, and an `api_down` marker when the API broker link was down around the event. All six kinds are shown. Truncation chips report `limit_truncated` and `ring_truncated`. Cold start shows `unknown` and `waiting for first Sabretooth status`. A narrow empty window shows `no transitions in this window`. Fetch errors, including 401 and 403, keep the last known rows dimmed under the error banner. A Pi still on 0.129.0 answers 404 and the card says `link-health transitions need magneto-api 0.130.0`.

Package **0.30.0** (`Magneto — v0.30.0`, `web v0.30.0)`). Web only: no API, desktop, MQTT, or firmware change. 45 existing `scripts/check-*.mjs` pins move to 0.30.0. `scripts/check-link-health-transitions.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `LT1 LT10 LT12 LT14 must fail on 0e92159c (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `4c5d9934`. `scripts/fake-magneto-api-v1120.mjs` is not in CI.

## v1.123 — Mystique power continuity gaps card

Read-only **Mystique continuity · gaps · read-only** card (`<MystiquePowerContinuityGapsCard />`) in the Mystique group, immediately after the power stats card and before Mystique voltage. It reads `GET /telemetry/mystique/power/continuity/gaps?window_s=N&limit=M` (magneto-api 0.131.0: classified receive holes newest first) through the GET-only proxy `/api/continuity-gaps` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The card polls every 30 s on its own `setTimeout` chain, paused while the tab is hidden. Window presets are 5 min, 15 min, 30 min and 1 h (default 1 h). Limit presets are 50, 200 and 500 (default 200). Query selectors are GET-only; this card never writes.

Each row shows `#seq`, a kind chip, Europe/Lisbon start and end labelled `(Lisbon)`, duration, start age, and an `open` chip when the newest hole is still silent. Truncation chips report `limit_truncated` and `ring_truncated`. An empty window shows `no receive holes in this window`. Cold start is the grey waiting text `no power_w history yet (FastAPI 503)`. Fetch errors, including 401, 403 and 503, keep the last known rows dimmed under the error banner. A Pi still on 0.130.0 answers 404 and the card says `continuity gaps need magneto-api 0.131.0`.

Package **0.31.0** (`Magneto — v0.31.0`, `web v0.31.0)`). Web only: no API, desktop, MQTT, or firmware change. 46 existing `scripts/check-*.mjs` pins move to 0.31.0. `scripts/check-power-continuity-gaps.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `CG1 CG10 CG12 CG14 must fail on 398cafe2 (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `e4b5a50e`. `scripts/fake-magneto-api-v1123.mjs` is not in CI.

## v1.126 — Sabretooth DHT continuity card

Read-only **Sabretooth DHT · continuity · read-only** card (`<SabretoothDhtContinuityCard />`) in the Sabretooth group, immediately after the DHT history card and before LED mode. It reads `GET /telemetry/sabretooth/dht/continuity?window_s=N&limit=M` (magneto-api 0.132.0: classified receive holes per field, newest first) through the GET-only proxy `/api/dht-continuity` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The card polls every 30 s on its own `setTimeout` chain, paused while the tab is hidden. Window presets are 15 min, 1 h, 6 h and 24 h (default 1 h). Limit presets are 50, 200 and 500 (default 200). Query selectors are GET-only; this card never writes.

Each field (`temperature_c`, then `humidity_pct`) shows returned / total holes, samples, last age, api_gaps, sensor_gaps, gap seconds, and newest-first rows with `#seq`, a kind chip, Europe/Lisbon start and end labelled `(Lisbon)`, duration, start age, and an `open` chip when the newest hole is still silent. Truncation chips report `limit_truncated` and `ring_truncated`. An empty field shows `no receive holes in this window`. Cold start is the grey waiting text `no live dht samples yet (FastAPI 503)`. Fetch errors, including 401, 403 and 503, keep the last known rows dimmed under the error banner. A Pi still on 0.131.0 answers 404 and the card says `dht continuity needs magneto-api 0.132.0`.

Package **0.32.0** (`Magneto — v0.32.0`, `web v0.32.0)`). Web only: no API, desktop, MQTT, or firmware change. 47 existing `scripts/check-*.mjs` pins move to 0.32.0. `scripts/check-dht-continuity.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `DC1 DC10 DC12 DC14 must fail on e0b0e708 (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `dcf5f4df`. `scripts/fake-magneto-api-v1126.mjs` is not in CI.

## v1.129 — Mystique energy hours cost card

Read-only **Mystique energy hours · cost · read-only** card (`<MystiqueHoursCostCard />`) in the Mystique energy Today section, immediately after the hours strip and before the days strip. It reads `GET /telemetry/mystique/energy/hours/cost` (magneto-api 0.133.0: Europe/Lisbon hourly `energy_eur` for today and yesterday) through the GET-only proxy `/api/hours-cost` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The card polls every 30 s on its own `setTimeout` chain, paused while the tab is hidden. Stray query parameters are ignored and never forwarded. This card never writes and never multiplies Wh or kWh by a price: it shows the API `energy_eur` and `prices` verbatim. `null` (unmeasured past empty hour) renders as an em dash; a measured zero renders as `€0.00`. Yesterday starts collapsed to its summary line.

Each day shows the day stamp, day `energy_eur`, priced / unpriced / partial hour counts, `since` when present, and a `lower_bound` badge when some hours are partial or unmeasured. Hour rows show the Lisbon hour label (with the bucket offset on 23 h and 25 h days), Wh, `energy_eur`, and `partial` / `in progress` chips. Cold start is the grey waiting text `no energy_wh yet (FastAPI 503)` or `no energy hours yet (FastAPI 503)`. A stale meter is the amber text `hours cost stale`. Fetch errors, including 401, 403, 503 and 504, keep the last known rows dimmed under the error banner. A Pi still on 0.132.0 answers 404 and the card says `hours cost needs magneto-api 0.133.0`.

Package **0.33.0** (`Magneto — v0.33.0`, `web v0.33.0)`). Web only: no API, desktop, MQTT, or firmware change. 48 existing `scripts/check-*.mjs` pins move to 0.33.0. `scripts/check-hours-cost.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `HC1 HC10 HC12 HC14 must fail on 55a6c59c (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `233ea6bf`. `scripts/fake-magneto-api-v1129.mjs` is not in CI.

## v1.132 — Load-shed dry-run table disclosure

Read-only **Load-shed table (dry run)** progressive disclosure (`<SentinelLoadshedTableDisclosure />`) in the Sentinel group, immediately after the load-shed summary line and before the Sentinel grid. It reads `GET /loadshed/dryrun/table` (magneto-api 0.134.0: the currently loaded dry-run priority table) through the GET-only proxy `/api/loadshed-dryrun-table` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The disclosure polls every 60 s on its own `setTimeout` chain, paused while the tab is hidden. Stray query parameters are ignored and never forwarded. This disclosure never writes and never toggles a relay.

The collapsed summary line shows mode, load count, ordered relay chain, and held or config-error state. Expanding it shows mode, dry-run, loaded count, held reason, and a table of shed order, slot, relay, label, min off and min on. An empty label renders as an em dash. Fetch errors, including 401, 403, 404, 500 and 503, keep the last known table dimmed under a `kept` suffix. A Pi still on 0.133.0 answers 404 and the line says `unavailable (endpoint not found (FastAPI 404))`.

Package **0.34.0** (`Magneto — v0.34.0`, `web v0.34.0)`). Web only: no API, desktop, MQTT, or firmware change. 49 existing `scripts/check-*.mjs` pins move to 0.34.0. `scripts/check-loadshed-dryrun-table.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `LT1 LT10 LT12 LT14 must fail on c14c7cdc (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `98c395fd`. `scripts/fake-magneto-api-v1132.mjs` is not in CI.

## v1.135 — Mystique energy pending disclosure

Read-only **Energy pending** progressive disclosure (`<MystiqueEnergyPendingDisclosure />`) in the Mystique group, immediately after the group header and before the Mystique grid. It reads `GET /telemetry/mystique/energy/pending` (magneto-api 0.135.0: the in-progress confirm-before-accept pending energy candidate) through the GET-only proxy `/api/mystique-energy-pending` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The disclosure polls every 60 s on its own `setTimeout` chain, paused while the tab is hidden. Stray query parameters are ignored and never forwarded. This disclosure never writes and never expires, clears, or accepts a candidate.

The collapsed summary line shows idle versus pending, confirmation progress (`count/confirm_min_count`), direction and delta Wh, a masked-meter indicator, and an expired badge. Expanding it shows a read-only definition list of the 20 served fields. Fetch errors, including 401, 403, 404, 500 and 503, keep the last known snapshot dimmed under a `kept` suffix. A Pi still on 0.134.0 answers 404 and the line says `unavailable (endpoint not found (FastAPI 404))`.

Package **0.35.0** (`Magneto — v0.35.0`, `web v0.35.0)`). Web only: no API, desktop, MQTT, or firmware change. 50 existing `scripts/check-*.mjs` pins move to 0.35.0. `scripts/check-mystique-energy-pending.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `MEP1 MEP10 MEP12 MEP14 must fail on 8c4d814f (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `816cf788`. `scripts/fake-magneto-api-v1135.mjs` is not in CI.

## v1.138 — Load-shed dry-run active disclosure

Read-only **Load-shed active (dry run)** progressive disclosure (`<SentinelLoadshedActiveDisclosure />`) in the Sentinel group, immediately after the dry-run priority table disclosure and before the Sentinel grid. It reads `GET /loadshed/dryrun/active` (magneto-api 0.136.0: the current dry-run would-shed set with dwell and restore blockers) through the GET-only proxy `/api/loadshed-dryrun-active` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The disclosure polls every 60 s on its own `setTimeout` chain, paused while the tab is hidden. Stray query parameters are ignored and never forwarded. This disclosure never writes and never sheds, restores, or commands a relay.

The collapsed summary line shows the active count, next would-restore K, restore blockers, min-on blocked count, held reason, and gate when the set is empty. Expanding it shows a read-only definition list, the active table in shed order, and the min-on blocked list. Fetch errors, including 401, 403, 404, 500 and 503, keep the last known snapshot dimmed under a `kept` suffix. A Pi still on 0.135.0 answers 404 and the line says `unavailable (endpoint not found (FastAPI 404))`.

Package **0.36.0** (`Magneto — v0.36.0`, `web v0.36.0)`). Web only: no API, desktop, MQTT, or firmware change. 51 existing `scripts/check-*.mjs` pins move to 0.36.0. `scripts/check-loadshed-dryrun-active.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `LSA1 LSA10 LSA12 LSA14 must fail on cc5f2d65 (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `c1515b57`. `scripts/fake-magneto-api-v1138.mjs` is not in CI.

## v1.141 — Sabretooth link-health sessions disclosure

Read-only **Sabretooth link sessions** progressive disclosure (`<SabretoothLinkSessionsDisclosure />`) in the Sabretooth group, immediately after the link-health transitions card and before Sabretooth DHT. Slot D on the baseline page is `app/page.tsx:965`. It reads `GET /telemetry/sabretooth/link-health/sessions` (magneto-api 0.137.0: completed online sessions, duration summary, and any open session) through the GET-only proxy `/api/link-health-sessions` (`force-dynamic`, `Cache-Control: no-store`; the token stays on the server). Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read). POST, PUT, PATCH and DELETE are 405. The browser calls the proxy only. `app/page.tsx` does not call the fetcher, so the 12 s refresh never does. The disclosure polls every 30 s on its own `setTimeout` chain, paused while the tab is hidden. Query `window_s` (`60..86400`) and `limit` (`1..500`) are bounded passthrough: invalid, out-of-bounds, or repeated values are HTTP 400 and never clamped; stray query parameters are ignored and never forwarded. This disclosure never writes.

The collapsed summary line shows the completed session count, last / median / max duration, a truncation notice, and any open-session elapsed time. Expanding it shows a read-only definition list and the session table in newest-first order, with timestamps in Europe/Lisbon. Fetch errors, including 401, 403, 404, 422, 500 and 503, keep the last known snapshot dimmed under a `kept` suffix. A Pi still on 0.136.0 answers 404 and the line says `link-health sessions need magneto-api 0.137.0`.

Package **0.37.0** (`Magneto — v0.37.0`, `web v0.37.0)`). Web only: no API, desktop, MQTT, or firmware change. 52 existing `scripts/check-*.mjs` pins move to 0.37.0. `scripts/check-link-health-sessions.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `LHSW1 LHSW10 LHSW12 LHSW14 must fail on 29e89787 (fail-on-main)`). Fixtures are verbatim TestClient bodies of magneto-api `5e55b53a`, re-verified at `242b1cea`. `scripts/fake-magneto-api-v1141.mjs` is not in CI.

## v1.144 — Load-shed dry-run trigger progress disclosure

Package **0.38.0** (`Magneto — v0.38.0`, `web v0.38.0)`). Web only: no API, desktop, MQTT, or firmware change. 53 existing `scripts/check-*.mjs` pins move to 0.38.0. `scripts/check-loadshed-dryrun-trigger.mjs` is the new check and is in CI (plain, `TZ=America/Los_Angeles`, `--post-build`, and `LDTR1 LDTR10 LDTR12 LDTR14 must fail on ca9aadaf (fail-on-main)`). Read-only collapsed disclosure for `GET /loadshed/dryrun/trigger` via `GET /api/loadshed-dryrun-trigger`. Dry run only: no relay moves. Fixtures are verbatim TestClient bodies of magneto-api `eacce6b5`. `scripts/fake-magneto-api-v1144.mjs` is not in CI.
