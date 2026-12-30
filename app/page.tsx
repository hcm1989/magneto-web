import type { Metadata } from "next";
import type { CSSProperties, ReactElement } from "react";
import type { PowerResult } from "@/lib/magneto";
import {
  fetchApocalypseStatus,
  fetchHealth,
  fetchMystiquePowerHistory,
  formatPowerEurPerHour,
  powerEurPerHourTooltip,
  fetchEvents,
  fetchSabretoothDht,
  fetchSentinelSnapshot,
  fetchMystiqueSnapshot,
  fetchMystiqueEnergySnapshot,
  type SabretoothStatusResult,
} from "@/lib/magneto";
import AutoRefresh from "./auto-refresh";
import EnergyHoursStrip from "./energy-hours-strip";
import MystiqueHoursCostCard from "./mystique-hours-cost-card";
import EnergyDaysStrip from "./energy-days-strip";
import EnergyCostCard from "./energy-cost-card";
import IngestHealthLine from "./ingest-health-line";
import BusHealthLine from "./bus-health-line";
import PowerPeakLine from "./power-peak-line";
import NearLimitCardLine from "./near-limit-card-line";
import OfflineBanner from "./offline-banner";
import SentinelInputsLine from "./sentinel-inputs-line";
import SentinelLoadshedLine from "./sentinel-loadshed-line";
import SentinelLoadshedSummaryLine from "./sentinel-loadshed-summary-line";
import SentinelLoadshedTableDisclosure from "./sentinel-loadshed-table-disclosure";
import SentinelLoadshedActiveDisclosure from "./sentinel-loadshed-active-disclosure";
import SentinelLoadshedTriggerDisclosure from "./sentinel-loadshed-trigger-disclosure";
import RelayStateCard from "./relay-state-card";
import SabretoothLinkHealthCard from "./sabretooth-link-health-card";
import SabretoothLinkHealthTransitionsCard from "./sabretooth-link-health-transitions-card";
import SabretoothLinkSessionsDisclosure from "./sabretooth-link-sessions-disclosure";
import LeavesAgeCard from "./leaves-age-card";
import StatePersistCard from "./state-persist-card";
import SabretoothDhtStatsCard from "./sabretooth-dht-stats-card";
import SabretoothDhtHistoryCard from "./sabretooth-dht-history-card";
import SabretoothDhtContinuityCard from "./sabretooth-dht-continuity-card";
import SabretoothLedModeCard from "./sabretooth-led-mode-card";
import BillCheckCard from "./bill-check-card";
import MystiqueContinuityCard from "./mystique-continuity-card";
import MystiquePowerStatsCard from "./mystique-power-stats-card";
import MystiquePowerContinuityGapsCard from "./mystique-power-continuity-gaps-card";
import MystiqueEnergyMonthsCard from "./mystique-energy-months-card";
import MidnightsCard from "./midnights-card";
import MonthsCostCard from "./months-cost-card";
import EnergyWindowCard from "./energy-window-card";
import WindowCostCard from "./window-cost-card";
import EnergyDailyCard from "./energy-daily-card";
import DailyCostCard from "./daily-cost-card";
import EnergyWeeksCard from "./energy-weeks-card";
import WeeksCostCard from "./weeks-cost-card";
import MystiqueIntegrityCard from "./mystique-integrity-card";
import MystiqueEnergyPendingDisclosure from "./mystique-energy-pending-disclosure";
import { cardErrColor, isWaiting } from "@/lib/waiting.mjs";
import { FaultTicker, MgGroup, MissionStrip, type FaultTickerItem, type SumTone } from "./strip-nav";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Magneto — v0.38.0" };

const card: CSSProperties = {
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "1.25rem 1.35rem",
  marginBottom: "1rem",
  background: "#161d24",
};

const label: CSSProperties = {
  fontSize: "0.85rem",
  opacity: 0.65,
  margin: "0 0 0.5rem",
  fontWeight: 500,
};

// v0.44 grid layout: per-group responsive grid (1 / 2 / 3 / 4 / 6 columns at
// <640 / 640 / 1024 / 1440 / 1920 px). Row spacing comes from card.marginBottom.
// Keep this string free of ">", "&" and quotes (rendered as raw <style> text).
const GRID_CSS = [
  "#cockpit-cards.dim { opacity: 0.45; }",
  "main.silent-cockpit .mission { filter: saturate(0.22); }",
  /* v0.76: mute per card; bill-check warning lines opt out (like strip/ticker outside filter) */
  "main.silent-cockpit #cockpit-cards .mg-grid section { filter: saturate(0.22); }",
  "main.silent-cockpit #cockpit-cards .mg-group summary { filter: saturate(0.22); }",
  "main.silent-cockpit #cockpit-cards .mg-grid section[data-bill-alert] { filter: none; }",
  /* v0.59 fault-only breath (opacity pulse; GRID_CSS must stay free of quotes) */
  "@keyframes mission-breath { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }",
  ".mission .dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }",
  ".mission .light { cursor: pointer; }",
  /* v0.65/v0.67 fault ticker under strip (outside cockpit dim; muted; clickable buttons) */
  ".fault-ticker { margin: -0.5rem 0 1.25rem; font-size: 0.85rem; opacity: 0.65; color: #e7ecf1; font-variant-numeric: tabular-nums; }",
  ".fault-ticker-btn { font: inherit; font-size: inherit; color: inherit; font-variant-numeric: inherit; background: none; border: none; padding: 0; margin: 0; cursor: pointer; }",
  ".fault-ticker-btn:hover { text-decoration: underline; text-decoration-style: dotted; }",
  /* v0.67 focus-visible ring on ticker buttons and strip lights */
  ".fault-ticker-btn:focus-visible, .mission .light:focus-visible { outline: 1px solid currentColor; outline-offset: 2px; }",
  /* v0.66: FastAPI 503 no-yet → grey waiting (no breath) */
  ".waiting { color: #6b7280; }",

  ".mission .dot.breath { animation: mission-breath 1.8s ease-in-out infinite; }",
  "@media (prefers-reduced-motion: reduce) { .mission .dot.breath { animation: none; } }",
  /* v0.60 collapse green groups (details/summary; GRID_CSS free of quotes) */
  ".mg-group { margin-bottom: 1.5rem; border: 1px solid #2a3540; border-radius: 10px; background: #161d24; overflow: hidden; }",
  ".mg-group summary { cursor: pointer; display: flex; align-items: center; gap: 0.6rem; padding: 0.65rem 0.9rem; list-style: none; }",
  ".mg-group summary::-webkit-details-marker { display: none; }",
  ".mg-group-title { font-size: 0.75rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.5; margin: 0; }",
  ".mg-sum { font-size: 0.9rem; opacity: 0.85; margin-left: auto; font-variant-numeric: tabular-nums; }",
  /* v0.68 group header tone (no breath) */
  ".mg-sum.sum-grey { color: #6b7280; }",
  ".mg-sum.sum-amber { color: #f0d78c; }",
  ".mg-sum.sum-red { color: #f0a8a8; }",
  ".mg-group .mg-grid { padding: 0.15rem 0.9rem 0.35rem; }",
  ".mg-grid { display: grid; grid-template-columns: minmax(0, 1fr); column-gap: 1rem; }",
  "@media (min-width: 640px) { .mg-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }",
  "@media (min-width: 1024px) { .mg-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }",
  "@media (min-width: 1440px) { .mg-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }",
  "@media (min-width: 1920px) { .mg-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }",
].join("\n");


const C_GREEN = "#6ee7a8";
const C_AMBER = "#f0d78c";
const C_RED = "#f0a8a8";
const C_GREY = "#6b7280";

// v0.66: FastAPI 503 "no <leaf> yet" → grey waiting via isWaiting / cardErrColor (lib/waiting.mjs).

/** v0.69: sparkline SVG from history samples; break path when gap > 30 s. Display-only.
 * v1.35: React SVG elements, not a markup string (no raw-HTML sink); same DOM as v1.31. */
function powerSparklineSvg(
  samples: [number, number][],
  muted: boolean,
  now_w: number | null,
): { svg: ReactElement; label: string } | null {
  if (!samples.length) return null;
  const GAP = 30;
  const W = 280;
  const H = 32;
  const pad = 2;
  const ts = samples.map((s) => s[0]);
  const ws = samples.map((s) => s[1]);
  const t0 = Math.min(...ts);
  const t1 = Math.max(...ts);
  const ymin = Math.min(...ws);
  const ymax = Math.max(...ws);
  const dx = t1 - t0 || 1;
  const dy = ymax - ymin || 1;
  const xOf = (t: number) => pad + ((t - t0) / dx) * (W - 2 * pad);
  const yOf = (w: number) => H - pad - ((w - ymin) / dy) * (H - 2 * pad);
  const segs: [number, number][][] = [];
  let cur: [number, number][] = [samples[0]];
  for (let i = 1; i < samples.length; i++) {
    if (samples[i][0] - samples[i - 1][0] > GAP) {
      segs.push(cur);
      cur = [samples[i]];
    } else {
      cur.push(samples[i]);
    }
  }
  segs.push(cur);
  const stroke = muted ? "#6b7280" : "#6ee7a8";
  const paths = segs
    .filter((s) => s.length >= 1)
    .map((s, k) => {
      if (s.length === 1) {
        const x = xOf(s[0][0]);
        const y = yOf(s[0][1]);
        return <circle key={k} cx={x.toFixed(1)} cy={y.toFixed(1)} r="1.5" fill={stroke} />;
      }
      const d = s
        .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt[0]).toFixed(1)},${yOf(pt[1]).toFixed(1)}`)
        .join(" ");
      return <path key={k} d={d} fill="none" stroke={stroke} strokeWidth="1" />;
    });
  const svg = (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width="100%" height={String(H)} aria-hidden="true">
      {paths}
    </svg>
  );
  const min_w = Math.min(...ws);
  const max_w = Math.max(...ws);
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  const nowTxt = now_w === null ? "—" : fmt(now_w);
  const label = `min ${fmt(min_w)} W · max ${fmt(max_w)} W · now ${nowTxt} W`;
  return { svg, label };
}


/** v0.68: group header summary text + tone. err/stale > waiting > ok. */
type CardLike = { ok: boolean; error?: string; stale?: boolean };
type GroupSum = { text: string; tone: SumTone };


/** v0.70: Lisbon wall clock for event lines (HH:MM; date prefix if not today PT). */
function formatLisbonTime(epochSec: number, nowMs = Date.now()): string {
  const d = new Date(epochSec * 1000);
  const tz = "Europe/Lisbon";
  const hm = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  const dayFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
  });
  const today = dayFmt.format(new Date(nowMs));
  const that = dayFmt.format(d);
  if (today === that) return hm;
  return `${that} ${hm}`;
}

function formatDur(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return "<1 min";
  const mins = Math.floor(s / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const EVENT_KEY_LABEL: Record<string, string> = {
  mqtt: "mqtt",
  power_w: "Mystique power",
  voltage_v: "Mystique voltage",
  current_a: "Mystique current",
  frequency_hz: "Mystique frequency",
  energy_wh: "Mystique energy",
  dht: "DHT",
  sabretooth: "Sabretooth",
  apocalypse: "Apocalypse",
};

type MagnetoEv = { t: number; key: string; state: string; dur_s?: number };

/** Pair down/stale/offline with following up/fresh/online (newest first), max 20 lines. */
function pairEventLines(events: MagnetoEv[], nowMs = Date.now()): string[] {
  const bad = new Set(["down", "stale", "offline"]);
  const goodFor: Record<string, string> = {
    down: "up",
    stale: "fresh",
    offline: "online",
  };
  const used = new Set<number>();
  const lines: string[] = [];
  // Newest-first: only emit from fault events; attach newer recovery if present.
  for (let i = 0; i < events.length && lines.length < 20; i++) {
    const e = events[i];
    if (!bad.has(e.state)) continue;
    const label = EVENT_KEY_LABEL[e.key] ?? e.key;
    const t0 = formatLisbonTime(e.t, nowMs);
    const want = goodFor[e.state];
    let pairIdx = -1;
    for (let j = 0; j < i; j++) {
      if (used.has(j)) continue;
      const p = events[j];
      if (p.key === e.key && p.state === want) {
        pairIdx = j;
        break;
      }
    }
    if (pairIdx >= 0) {
      used.add(i);
      used.add(pairIdx);
      const p = events[pairIdx];
      const t1 = formatLisbonTime(p.t, nowMs);
      const dur =
        typeof p.dur_s === "number" ? formatDur(p.dur_s) : formatDur(p.t - e.t);
      const endWord =
        e.state === "down" ? "up" : e.state === "stale" ? "fresh" : "online";
      lines.push(`${t0} ${label} ${e.state} · ${t1} ${endWord} (${dur})`);
    } else {
      used.add(i);
      const ongoing = formatDur(nowMs / 1000 - e.t);
      lines.push(`${t0} ${label} ${e.state} · ongoing ${ongoing}`);
    }
  }
  return lines;
}


function groupSum(
  cards: CardLike[],
  opts: {
    mode: "multi" | "single" | "health" | "sentinel";
    allOkText?: string;
    mystique?: boolean;
    health?: { ok: boolean; mqtt?: string | null };
  },
): GroupSum {
  if (opts.mode === "health" && opts.health) {
    const h = opts.health;
    if (!h.ok) return { text: "err", tone: "red" };
    const mqtt = h.mqtt ?? "n/a";
    const text = `ok · mqtt ${mqtt}`;
    if (mqtt === "down") return { text, tone: "red" };
    if (mqtt !== "up") return { text, tone: "grey" }; // n/a
    return { text, tone: "plain" };
  }

  if (opts.mode === "single") {
    const c = cards[0];
    if (!c) return { text: "err", tone: "red" };
    if (c.ok) return { text: opts.allOkText ?? "ok", tone: "plain" };
    if (c.stale) return { text: "err", tone: "red" };
    if (isWaiting(c.error)) return { text: "waiting", tone: "grey" };
    return { text: "err", tone: "red" };
  }

  const okN = cards.filter((c) => c.ok).length;
  const staleN = cards.filter((c) => !c.ok && !!c.stale).length;
  const waitN = cards.filter(
    (c) => !c.ok && !c.stale && isWaiting(c.error),
  ).length;
  const errN = cards.length - okN - staleN - waitN;
  const hardN = errN + staleN;

  if (hardN > 0) {
    // Mystique: every non-ok is stale → amber "N ok · M stale"
    if (opts.mystique && staleN === hardN && errN === 0) {
      return { text: `${okN} ok · ${staleN} stale`, tone: "amber" };
    }
    if (opts.mode === "sentinel") {
      // v0.62: red "0 ok" only when all 24 err-tier; else amber "N ok · M err"
      if (okN === 0 && hardN === cards.length) {
        return { text: "0 ok", tone: "red" };
      }
      return { text: `${okN} ok · ${hardN} err`, tone: "amber" };
    }
    return { text: `${okN} ok · ${hardN} err`, tone: "red" };
  }
  if (waitN > 0) {
    return { text: `${okN} ok · ${waitN} waiting`, tone: "grey" };
  }
  return { text: opts.allOkText ?? `${okN} ok`, tone: "plain" };
}

type MissionLight = { name: string; color: string; value: string; title: string };

function missionLights(
  health: Awaited<ReturnType<typeof fetchHealth>>,
  sabre: SabretoothStatusResult,
  power: PowerResult,
  apo: Awaited<ReturnType<typeof fetchApocalypseStatus>>,
): MissionLight[] {
  // v0.61: native title= one-liner from fields already in this render path (no new API).
  let mqtt: MissionLight;
  if (!health.ok) {
    mqtt = { name: "MQTT", color: C_RED, value: "err", title: health.error };
  } else if (health.mqtt === "up") {
    mqtt = { name: "MQTT", color: C_GREEN, value: "up", title: "up" };
  } else if (health.mqtt === "down") {
    const n = health.mqtt_down_for_s;
    const value = typeof n === "number" ? `down ${Math.round(n)}s` : "down";
    mqtt = { name: "MQTT", color: C_RED, value, title: value };
  } else {
    // grace <= 0: api returns {status:"ok"} only — grey n/a (do not fake green)
    mqtt = { name: "MQTT", color: C_GREY, value: "n/a", title: "n/a" };
  }

  function deviceStatus(
    name: string,
    r: SabretoothStatusResult,
  ): MissionLight {
    // v0.66: err > waiting > ok (offline amber stays err-tier)
    if (!r.ok) {
      if (isWaiting(r.error))
        return { name, color: C_GREY, value: "waiting", title: "waiting" };
      return { name, color: C_RED, value: "err", title: r.error };
    }
    if (r.status === "online")
      return { name, color: C_GREEN, value: "online", title: "online" };
    return { name, color: C_AMBER, value: "offline", title: "offline" };
  }

  let mystique: MissionLight;
  if (power.ok) {
    mystique = { name: "Mystique", color: C_GREEN, value: "fresh", title: "fresh" };
  } else if (power.stale) {
    // err-tier (amber) beats waiting
    mystique = {
      name: "Mystique",
      color: C_AMBER,
      value: "stale",
      title: power.error || "stale",
    };
  } else if (isWaiting(power.error)) {
    mystique = {
      name: "Mystique",
      color: C_GREY,
      value: "waiting",
      title: "waiting",
    };
  } else {
    mystique = {
      name: "Mystique",
      color: C_RED,
      value: "err",
      title: power.error || "err",
    };
  }

  // v0.64 order matches card stack (Sentinel inserted by caller before Apocalypse)
  return [
    mqtt,
    mystique,
    deviceStatus("Sabretooth", sabre),
    deviceStatus("Apocalypse", apo),
  ];
}

export default async function HomePage() {
  // v1.11: one GET /telemetry/sabretooth/sentinel/snapshot feeds the Sabretooth status + 24 Sentinel cards
  // (13 requests per render instead of 37). Same render Promise.all — no timer, no magneto-refresh hook.
  const snapshot = fetchSentinelSnapshot();
  // v1.14: one GET /telemetry/mystique/snapshot feeds the five Mystique cards (9 requests per render instead of 13).
  const mystique = fetchMystiqueSnapshot();
  // v1.20: one GET /telemetry/mystique/energy/snapshot?days=1 feeds Energy today + the hours strip (8 requests per render).
  const energySnap = fetchMystiqueEnergySnapshot();
  const [
    health,
    power,
    powerHistory,
    sabreStatus,
    dht,
    door,
    manual,
    auto,
    cmd230v,
    d1,
    d2,
    d3,
    d4,
    d5,
    d6,
    d7,
    d8,
    d9,
    kb,
    k1,
    k2,
    k3,
    k4,
    k5,
    k6,
    k7,
    k8,
    k9,
    id1,
    apocalypseStatus,
    voltage,
    current,
    frequency,
    energy,
    energyToday,
    energyHours,
    eventsResult,
  ] = await Promise.all([
      fetchHealth(),
      mystique.then((m) => m.power),
      fetchMystiquePowerHistory(),
      snapshot.then((s) => s.status),
      fetchSabretoothDht(),
      snapshot.then((s) => s.leaves["door"]),
      snapshot.then((s) => s.leaves["manual"]),
      snapshot.then((s) => s.leaves["auto"]),
      snapshot.then((s) => s.leaves["cmd-230v"]),
      snapshot.then((s) => s.leaves["d1"]),
      snapshot.then((s) => s.leaves["d2"]),
      snapshot.then((s) => s.leaves["d3"]),
      snapshot.then((s) => s.leaves["d4"]),
      snapshot.then((s) => s.leaves["d5"]),
      snapshot.then((s) => s.leaves["d6"]),
      snapshot.then((s) => s.leaves["d7"]),
      snapshot.then((s) => s.leaves["d8"]),
      snapshot.then((s) => s.leaves["d9"]),
      snapshot.then((s) => s.leaves["kb"]),
      snapshot.then((s) => s.leaves["k1"]),
      snapshot.then((s) => s.leaves["k2"]),
      snapshot.then((s) => s.leaves["k3"]),
      snapshot.then((s) => s.leaves["k4"]),
      snapshot.then((s) => s.leaves["k5"]),
      snapshot.then((s) => s.leaves["k6"]),
      snapshot.then((s) => s.leaves["k7"]),
      snapshot.then((s) => s.leaves["k8"]),
      snapshot.then((s) => s.leaves["k9"]),
      snapshot.then((s) => s.leaves["id1"]),
      fetchApocalypseStatus(),
      mystique.then((m) => m.voltage),
      mystique.then((m) => m.current),
      mystique.then((m) => m.frequency),
      mystique.then((m) => m.energy),
      energySnap.then((e) => e.today),
      energySnap.then((e) => e.hours),
      fetchEvents(),
    ]);

  const sentinelCards = [
    door, manual, auto, cmd230v, d1, d2, d3, d4, d5, d6, d7, d8, d9, kb,
    k1, k2, k3, k4, k5, k6, k7, k8, k9, id1,
  ];

  // v0.62/v0.66: Sentinel rollup — err > waiting > ok (ON/OFF/OPEN/CLOSED are not faults).
  function sentinelRollup(
    cards: { ok: boolean; error?: string }[],
  ): MissionLight {
    const okN = cards.filter((r) => r.ok).length;
    const waitN = cards.filter((r) => !r.ok && isWaiting(r.error)).length;
    const errN = cards.length - okN - waitN;
    let color: string;
    let value: string;
    if (okN === cards.length) {
      color = C_GREEN;
      value = `${okN} ok`;
    } else if (errN > 0) {
      // any hard err: amber N ok · M err; red 0 ok only when all 24 err
      if (errN === cards.length) {
        color = C_RED;
        value = "0 ok";
      } else {
        color = C_AMBER;
        value = `${okN} ok · ${errN} err`;
      }
    } else {
      // no err, some waiting → grey
      color = C_GREY;
      value = `${okN} ok · ${waitN} waiting`;
    }
    return { name: "Sentinel", color, value, title: value };
  }

  // v0.64 strip order: MQTT · Mystique · Sabretooth · Sentinel · Apocalypse
  const [mqttL, mystiqueL, sabreL, apoL] = missionLights(
    health,
    sabreStatus,
    power,
    apocalypseStatus,
  );
  const lights = [
    mqttL,
    mystiqueL,
    sabreL,
    sentinelRollup(sentinelCards),
    apoL,
  ];
  // v0.58/v0.62: silent only when all strip lights are pure green (five from v0.62)
  const silent = lights.every((L) => L.color === C_GREEN);

  function okCount(rs: { ok: boolean }[]): number {
    return rs.filter((r) => r.ok).length;
  }

  // v0.62: name-based strip lookup (append-safe; do not index into lights[])
  function stripColorOf(name: string): string {
    return lights.find((L) => L.name === name)?.color ?? C_GREY;
  }
  function stripValueOf(name: string): string {
    return lights.find((L) => L.name === name)?.value ?? "";
  }


  // v0.65/v0.67: muted ticker items under strip (strip order); client FaultTicker makes them clickable.
  // Sentinel: "N err" / "W waiting" / keep "0 ok". Tip stays full. Grey n/a listed.
  function faultTickerItems(ls: MissionLight[]): FaultTickerItem[] | null {
    const items: FaultTickerItem[] = [];
    for (const L of ls) {
      if (L.value === "…") return null; // loading: hide
      if (L.color === C_GREEN) continue;
      let short = L.value;
      if (L.name === "Sentinel") {
        const errM = L.value.match(/(\d+)\s+err/);
        const waitM = L.value.match(/(\d+)\s+waiting/);
        if (errM) short = `${errM[1]} err`;
        else if (waitM) short = `${waitM[1]} waiting`;
      }
      items.push({
        label: `${L.name} ${short}`,
        // same mapping as strip-nav.groupForLight (RSC cannot call client exports)
        group: L.name === "MQTT" ? "Health" : L.name,
        tone: L.color,
      });
    }
    return items.length ? items : null;
  }
  const faultTicker = faultTickerItems(lights);

  // v0.60/v0.66: collapse when clear; open on amber/red/waiting or any card err/stale/waiting
  const healthClear =
    health.ok && health.mqtt !== "down"; // up or absent (n/a); open on err or mqtt down
  const mystiqueCards = [power, voltage, current, frequency, energy];
  const mystiqueClear =
    stripColorOf("Mystique") === C_GREEN && mystiqueCards.every((r) => r.ok);
  const sabreClear =
    stripColorOf("Sabretooth") === C_GREEN && sabreStatus.ok && dht.ok;
  const sentinelClear = sentinelCards.every((r) => r.ok); // == Sentinel strip green
  const apoClear =
    stripColorOf("Apocalypse") === C_GREEN && apocalypseStatus.ok;

  // v0.68: groupSum — err/stale > waiting > ok; tone matches strip in prove scenes
  const healthGS = groupSum([], {
    mode: "health",
    health: { ok: health.ok, mqtt: health.ok ? health.mqtt : null },
  });
  const mystiqueGS = groupSum(mystiqueCards, {
    mode: "multi",
    mystique: true,
    allOkText: `${mystiqueCards.length} ok · fresh`,
  });
  const sabreCards = [sabreStatus, dht];
  const sabreGS = groupSum(sabreCards, {
    mode: "multi",
    allOkText: `${sabreCards.length} ok · online`,
  });
  const sentinelGS = groupSum(sentinelCards, {
    mode: "sentinel",
    allOkText: `${sentinelCards.length} ok`,
  });
  const apoGS = groupSum([apocalypseStatus], {
    mode: "single",
    allOkText: "ok · online",
  });
  const healthSum = healthGS.text;
  const mystiqueSum = mystiqueGS.text;
  const sabreSum = sabreGS.text;
  const sentinelSum = sentinelGS.text;
  const apoSum = apoGS.text;


  // v0.70 Events — display-only (not in strip / ticker / groupSum / silent / collapse of others)
  const nowMs = Date.now();
  let eventsClear = true;
  let eventsSum = "no events yet";
  let eventsTone: SumTone = "grey";
  let eventLines: string[] = [];
  if (!eventsResult.ok) {
    if (eventsResult.empty) {
      eventsClear = true;
      eventsSum = "no events yet";
      eventsTone = "grey";
    } else {
      eventsClear = true;
      eventsSum = eventsResult.error;
      eventsTone = "grey";
    }
  } else {
    eventLines = pairEventLines(eventsResult.events, nowMs);
    const faultStates = new Set(["down", "stale", "offline"]);
    const recentFaults = eventsResult.events.filter(
      (e) => faultStates.has(e.state) && nowMs / 1000 - e.t <= 3600,
    );
    if (recentFaults.length === 0) {
      eventsClear = true;
      eventsSum = `quiet · since ${formatLisbonTime(eventsResult.boot_t, nowMs)}`;
      eventsTone = "grey";
    } else {
      eventsClear = false;
      eventsSum = `${recentFaults.length} fault${recentFaults.length === 1 ? "" : "s"} · 1h`;
      eventsTone = "plain";
    }
  }

  return (
    <main
      className={silent ? "silent-cockpit" : undefined}
      style={{ maxWidth: 1760, margin: "0 auto", padding: "3rem 1.25rem" }}
    >
      <style>{GRID_CSS}</style>
      <AutoRefresh />
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "0.35rem" }}>
        Magneto — v0.38.0
      </h1>
      <p style={{ opacity: 0.7, marginTop: 0, marginBottom: "1rem", fontSize: "0.95rem" }}>
        Next.js → FastAPI only (cite asteroid-m@ceabf2b · magneto-api v0.54 @ c39cb6a ·
        sentinel freeze 44702c4 · mystique freeze 08b1675 + d54092c · apocalypse freeze 6eed42b ·
        web v0.38.0)
      </p>

      {/* v0.56 mission strip (+ v0.62 Sentinel; v0.61 title=; v0.63 click; v0.64 order; v0.65 fault ticker). */}
      <MissionStrip lights={lights} />
      {/* v0.65/v0.67 fault ticker: outside #cockpit-cards; buttons jump via pinGroup. */}
      {faultTicker ? <FaultTicker items={faultTicker} /> : null}
      {/* v0.88: offline banner — one line above the device groups, outside #cockpit-cards
          (never desaturated by silent mode, never dimmed by MQTT link-down). */}
      <OfflineBanner />

      {/* v0.57 dim cockpit: opacity 0.45 when health.mqtt === "down"; strip stays outside. */}
      <div
        id="cockpit-cards"
        className={health.ok && health.mqtt === "down" ? "dim" : undefined}
      >
      <MgGroup label="Health" clear={healthClear} sum={healthSum} tone={healthGS.tone}>
      <div className="mg-grid">
      <section style={card}>
        <h2 style={label}>FastAPI /health</h2>
        {health.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem", color: "#6ee7a8" }}>
            {health.status}
          </p>
        ) : (
          <p className={isWaiting(health.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(health) }}>{health.error}</p>
        )}
      </section>

      {/* v1.51: read-only leaf-age card — own 30 s chain via /api/leaves-age; live only; no controls */}
      <LeavesAgeCard />

      {/* v1.81: read-only state-saving card — own 30 s chain; display only; not in the group summary */}
      <StatePersistCard />

      </div>
      </MgGroup>
      <MgGroup label="Mystique" clear={mystiqueClear} sum={mystiqueSum} tone={mystiqueGS.tone}>
      {/* v1.135: read-only Mystique energy pending candidate disclosure — own 60 s chain; display only */}
      <MystiqueEnergyPendingDisclosure />
      <div className="mg-grid">
      <section style={card}>
        <h2 style={label}>Mystique power</h2>
        {power.ok ? (
          <>
            <p style={{ margin: 0, fontSize: "1.35rem" }}>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>{power.power_w}</span>
              <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>W</span>
            </p>
            {(() => {
              const eurh = formatPowerEurPerHour(power.power_w);
              if (eurh == null) return null;
              return (
                <p
                  title={powerEurPerHourTooltip()}
                  style={{
                    margin: "0.2rem 0 0",
                    fontSize: "0.95rem",
                    opacity: 0.65,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {eurh}
                </p>
              );
            })()}
          </>
        ) : (
          <p className={isWaiting(power.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(power) }}>{power.error}</p>
        )}
        {/* v0.91: today's peak — outside the power.ok branch (stays visible, muted, when stale/offline); own 60 s chain */}
        <NearLimitCardLine muted={!power.ok} />
        <PowerPeakLine muted={!power.ok} />
      </section>

      {/* v0.69 power sparkline — display-only (not in groupSum / strip / ticker / collapse). */}
      <section style={card} aria-label="Mystique power trend">
        <h2 style={label}>Mystique power trend</h2>
        {(() => {
          if (!powerHistory.ok) {
            return (
              <p
                className={isWaiting(powerHistory.error) ? "waiting" : undefined}
                style={{ margin: 0, color: cardErrColor(powerHistory) }}
              >
                {powerHistory.error}
              </p>
            );
          }
          const muted = !power.ok; // grey line when power card stale/err/waiting
          const sp = powerSparklineSvg(powerHistory.samples, muted, powerHistory.now_w);
          if (!sp) return null;
          return (
            <>
              <div style={{ margin: "0.15rem 0 0.35rem", opacity: muted ? 0.55 : 0.85 }}>{sp.svg}</div>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.65, fontVariantNumeric: "tabular-nums" }}>
                {sp.label}
              </p>
            </>
          );
        })()}
      </section>

      {/* v1.59: read-only receive-continuity card — own 30 s chain; after the power trend */}
      <MystiqueContinuityCard />
      <MystiquePowerStatsCard />
      <MystiquePowerContinuityGapsCard />

      <section style={card}>
        <h2 style={label}>Mystique voltage</h2>
        {voltage.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem" }}>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{voltage.voltage_v.toFixed(2)}</span>
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>V</span>
          </p>
        ) : (
          <p className={isWaiting(voltage.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(voltage) }}>{voltage.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Mystique current</h2>
        {current.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem" }}>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{current.current_a.toFixed(3)}</span>
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>A</span>
          </p>
        ) : (
          <p className={isWaiting(current.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(current) }}>{current.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Mystique frequency</h2>
        {frequency.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem" }}>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{frequency.frequency_hz.toFixed(2)}</span>
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>Hz</span>
          </p>
        ) : (
          <p className={isWaiting(frequency.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(frequency) }}>{frequency.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Mystique energy</h2>
        {energy.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem" }}>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{energy.energy_kwh.toFixed(3)}</span>
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>kWh</span>
          </p>
        ) : (
          <p className={isWaiting(energy.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(energy) }}>{energy.error}</p>
        )}
      </section>


      <section style={card}>
        <h2 style={label}>Mystique energy Today</h2>
        {energyToday.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem" }}>
            {/* v0.95: each value stays whole (nowrap tokens); a plain space between tokens is the only wrap point */}
            <span style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }} data-today-token="today">
              Today {Number(energyToday.today_kwh).toFixed(1)} kWh
            </span>
            {energyToday.yesterday_kwh != null ? (
              <>
                {" "}
                <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 4, whiteSpace: "nowrap" }} data-today-token="yesterday">
                  · yesterday {Number(energyToday.yesterday_kwh).toFixed(1)} kWh
                  {energyToday.yesterday_partial ? " (partial)" : ""}
                </span>
              </>
            ) : null}
            {energyToday.partial && energyToday.since ? (
              <>
                {" "}
                <span style={{ opacity: 0.65, fontSize: "0.95rem", marginLeft: 4, whiteSpace: "nowrap" }} data-today-token="since">
                  · counting since {energyToday.since}
                </span>
              </>
            ) : null}
          </p>
        ) : (
          <p
            className={isWaiting(energyToday.error) ? "waiting" : undefined}
            style={{ margin: 0, color: cardErrColor(energyToday) }}
          >
            {energyToday.error}
          </p>
        )}
        <EnergyHoursStrip hours={energyHours} />
        <MystiqueHoursCostCard />
        <EnergyDaysStrip />
        <IngestHealthLine />
        {/* v0.94: read-only bus health verdict (10 min window) — own 30 s chain; neutral colours */}
        <BusHealthLine />
        {/* v1.72: read-only Mystique energy integrity — own 30 s chain on the existing /api/ingest */}
        <MystiqueIntegrityCard />
      </section>

      {/* v1.55: read-only energy-cost card — own 300 s chain; after the days strip, before bill check */}
      <EnergyCostCard />

      <BillCheckCard />
      <MystiqueEnergyMonthsCard />

      {/* v1.96: read-only energy by ISO week — own 300 s chain on /api/energy-weeks; display only; not in the group summary */}
      <EnergyWeeksCard />

      {/* v1.99: read-only weekly EUR cost — own 300 s chain on /api/weeks-cost; display only; not in the group summary */}
      <WeeksCostCard />

      {/* v1.87: read-only energy cost by month — own 300 s chain on /api/months-cost; display only; not in the group summary */}
      <MonthsCostCard />

      {/* v1.84: read-only midnight meter readings — own 300 s chain; display only; not in the group summary */}
      <MidnightsCard />

      {/* v1.90: read-only energy in a date range — query on demand via /api/energy-window; not in the group summary */}
      <EnergyWindowCard />

      {/* v1.102: read-only EUR in a date range — query on demand via /api/window-cost; not in the group summary */}
      <WindowCostCard />

      {/* v1.105: read-only daily kWh — query on demand via /api/energy-daily; not in the group summary */}
      <EnergyDailyCard />

      {/* v1.108: read-only daily EUR — query on demand via /api/daily-cost; not in the group summary */}
      <DailyCostCard />

      </div>
      </MgGroup>
      <MgGroup label="Sabretooth" clear={sabreClear} sum={sabreSum} tone={sabreGS.tone}>
      <div className="mg-grid">
      <section style={card}>
        <h2 style={label}>Sabretooth status</h2>
        {sabreStatus.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: sabreStatus.status === "online" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {sabreStatus.status}
          </p>
        ) : (
          <p className={isWaiting(sabreStatus.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(sabreStatus) }}>{sabreStatus.error}</p>
        )}
      </section>

      {/* v1.45: read-only Sabretooth link-health card — own 30 s chain via /api/link-health; no controls */}
      <SabretoothLinkHealthCard />

      {/* v1.120: read-only Sabretooth link-health transitions — own 30 s chain via /api/link-health-transitions */}
      <SabretoothLinkHealthTransitionsCard />

      {/* v1.141: read-only Sabretooth link-health sessions disclosure — own 30 s chain via /api/link-health-sessions; display only */}
      <SabretoothLinkSessionsDisclosure />

      <section style={card}>
        <h2 style={label}>Sabretooth DHT</h2>
        {dht.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem", fontVariantNumeric: "tabular-nums" }}>
            {dht.temperature_c}
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>°C</span>
            <span style={{ opacity: 0.45, margin: "0 0.5rem" }}>·</span>
            {dht.humidity_pct}
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>%</span>
          </p>
        ) : (
          <p className={isWaiting(dht.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(dht) }}>{dht.error}</p>
        )}
      </section>

      {/* v1.51: read-only Sabretooth DHT 1 h / 24 h card — own 30 s chain via /api/dht-stats; no controls */}
      <SabretoothDhtStatsCard />

      {/* v1.111: read-only Sabretooth DHT history — query on demand via /api/dht-history; not in the group summary */}
      <SabretoothDhtHistoryCard />

      {/* v1.126: read-only Sabretooth DHT continuity — own 30 s chain via /api/dht-continuity; not in the group summary */}
      <SabretoothDhtContinuityCard />

      {/* v1.117: read-only Sabretooth LED mode — own 30 s chain via /api/led-mode; not in the group summary */}
      <SabretoothLedModeCard />

      {/* v1.28: read-only Relays card (reported by board, coil not verified) — own 10 s chain; no controls */}
      <RelayStateCard />
      </div>
      </MgGroup>
      <MgGroup label="Sentinel" clear={sentinelClear} sum={sentinelSum} tone={sentinelGS.tone}>
      {/* v0.93: read-only inputs line (K1–K9 + manual/auto) — own 5 s chain; not relay coils */}
      <SentinelInputsLine />
      {/* v0.99: read-only load-shed DRY-RUN line — own 5 s chain; display only */}
      <SentinelLoadshedLine />
      {/* v1.01: read-only load-shed DRY-RUN summary line — own 60 s chain; display only */}
      <SentinelLoadshedSummaryLine />
      {/* v1.132: read-only load-shed DRY-RUN priority table disclosure — own 60 s chain; display only */}
      <SentinelLoadshedTableDisclosure />
      {/* v1.138: read-only load-shed DRY-RUN active would-shed disclosure — own 60 s chain; display only */}
      <SentinelLoadshedActiveDisclosure />
      {/* v1.144: read-only load-shed DRY-RUN trigger progress disclosure — own 10 s chain; display only */}
      <SentinelLoadshedTriggerDisclosure />
      <div className="mg-grid">
      <section style={card}>
        <h2 style={label}>Sentinel door</h2>
        {door.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: door.door === "CLOSED" ? "#6ee7a8" : "#f0d78c",
            }}
          >
            {door.door}
          </p>
        ) : (
          <p className={isWaiting(door.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(door) }}>{door.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel manual</h2>
        {manual.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: manual.manual === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {manual.manual}
          </p>
        ) : (
          <p className={isWaiting(manual.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(manual) }}>{manual.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel auto</h2>
        {auto.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: auto.auto === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {auto.auto}
          </p>
        ) : (
          <p className={isWaiting(auto.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(auto) }}>{auto.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel cmd_230v</h2>
        {cmd230v.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: cmd230v.cmd_230v === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {cmd230v.cmd_230v}
          </p>
        ) : (
          <p className={isWaiting(cmd230v.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(cmd230v) }}>{cmd230v.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d1</h2>
        {d1.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d1.d1 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d1.d1}
          </p>
        ) : (
          <p className={isWaiting(d1.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d1) }}>{d1.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d2</h2>
        {d2.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d2.d2 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d2.d2}
          </p>
        ) : (
          <p className={isWaiting(d2.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d2) }}>{d2.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d3</h2>
        {d3.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d3.d3 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d3.d3}
          </p>
        ) : (
          <p className={isWaiting(d3.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d3) }}>{d3.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d4</h2>
        {d4.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d4.d4 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d4.d4}
          </p>
        ) : (
          <p className={isWaiting(d4.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d4) }}>{d4.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d5</h2>
        {d5.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d5.d5 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d5.d5}
          </p>
        ) : (
          <p className={isWaiting(d5.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d5) }}>{d5.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d6</h2>
        {d6.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d6.d6 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d6.d6}
          </p>
        ) : (
          <p className={isWaiting(d6.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d6) }}>{d6.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d7</h2>
        {d7.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d7.d7 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d7.d7}
          </p>
        ) : (
          <p className={isWaiting(d7.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d7) }}>{d7.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d8</h2>
        {d8.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d8.d8 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d8.d8}
          </p>
        ) : (
          <p className={isWaiting(d8.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d8) }}>{d8.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel d9</h2>
        {d9.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: d9.d9 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {d9.d9}
          </p>
        ) : (
          <p className={isWaiting(d9.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(d9) }}>{d9.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel kb</h2>
        {kb.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: kb.kb === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {kb.kb}
          </p>
        ) : (
          <p className={isWaiting(kb.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(kb) }}>{kb.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k1</h2>
        {k1.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k1.k1 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k1.k1}
          </p>
        ) : (
          <p className={isWaiting(k1.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k1) }}>{k1.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k2</h2>
        {k2.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k2.k2 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k2.k2}
          </p>
        ) : (
          <p className={isWaiting(k2.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k2) }}>{k2.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k3</h2>
        {k3.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k3.k3 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k3.k3}
          </p>
        ) : (
          <p className={isWaiting(k3.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k3) }}>{k3.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k4</h2>
        {k4.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k4.k4 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k4.k4}
          </p>
        ) : (
          <p className={isWaiting(k4.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k4) }}>{k4.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k5</h2>
        {k5.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k5.k5 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k5.k5}
          </p>
        ) : (
          <p className={isWaiting(k5.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k5) }}>{k5.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k6</h2>
        {k6.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k6.k6 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k6.k6}
          </p>
        ) : (
          <p className={isWaiting(k6.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k6) }}>{k6.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k7</h2>
        {k7.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k7.k7 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k7.k7}
          </p>
        ) : (
          <p className={isWaiting(k7.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k7) }}>{k7.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k8</h2>
        {k8.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k8.k8 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k8.k8}
          </p>
        ) : (
          <p className={isWaiting(k8.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k8) }}>{k8.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel k9</h2>
        {k9.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: k9.k9 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {k9.k9}
          </p>
        ) : (
          <p className={isWaiting(k9.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(k9) }}>{k9.error}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={label}>Sentinel id1</h2>
        {id1.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: id1.id1 === "ON" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {id1.id1}
          </p>
        ) : (
          <p className={isWaiting(id1.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(id1) }}>{id1.error}</p>
        )}
      </section>

      </div>
      </MgGroup>
      <MgGroup label="Apocalypse" clear={apoClear} sum={apoSum} tone={apoGS.tone}>
      <div className="mg-grid">
      <section style={{ ...card, marginBottom: 0 }}>
        <h2 style={label}>Apocalypse status</h2>
        {apocalypseStatus.ok ? (
          <p
            style={{
              margin: 0,
              fontSize: "1.35rem",
              color: apocalypseStatus.status === "online" ? "#6ee7a8" : "#f0a8a8",
            }}
          >
            {apocalypseStatus.status}
          </p>
        ) : (
          <p className={isWaiting(apocalypseStatus.error) ? "waiting" : undefined} style={{ margin: 0, color: cardErrColor(apocalypseStatus) }}>{apocalypseStatus.error}</p>
        )}
      </section>
      </div>
      </MgGroup>

      {/* v0.70 Events — display-only (not in strip / ticker / groupSum / silent). */}
      <MgGroup label="Events" clear={eventsClear} sum={eventsSum} tone={eventsTone}>
      <div className="mg-grid">
      <section style={{ ...card, marginBottom: 0 }}>
        <h2 style={label}>Event timeline</h2>
        {eventLines.length ? (
          <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.95rem", fontVariantNumeric: "tabular-nums", opacity: 0.9 }}>
            {eventLines.map((line, i) => (
              <li key={i} style={{ marginBottom: "0.35rem" }}>{line}</li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0, opacity: 0.65 }}>{eventsSum}</p>
        )}
      </section>
      </div>
      </MgGroup>
      </div>
    </main>
  );
}

