/**
 * Server-only Magneto FastAPI client.
 * Architecture: asteroid-m@ceabf2b — browser → this Next.js server → FastAPI only.
 * Never import this module from Client Components.
 */

export {
  EDP_ENERGY_EUR_PER_KWH,
  formatPowerEurPerHour,
  powerEurPerHourTooltip,
} from "@/lib/eurh.mjs";
import { NEAR_WINDOW_S } from "@/lib/nearlimit.mjs";
import { SNAPSHOT_PATH, SNAPSHOT_LEAVES, mapSnapshot } from "@/lib/snapshot.mjs";
import { MYSTIQUE_SNAPSHOT_PATH, mapMystiqueSnapshot } from "@/lib/mystique-snapshot.mjs";
import { ENERGY_SNAPSHOT_PATH, mapEnergySnapshot } from "@/lib/energy-snapshot.mjs";
import { normalizeRelays, catchRelays, type RelaysResult } from "@/lib/relays.mjs";
import { normalizeLinkHealth, pickLinkHealth, catchLinkHealth, E_OLD_API, E_BAD, UNAUTH as LINK_UNAUTH, type LinkHealthResult } from "@/lib/link-health.mjs";
import { normalizeLeavesAge, pickLeavesAge, catchLeavesAge, E_OLD_API as LA_E_OLD_API, E_BAD as LA_E_BAD, type LeavesAgeResult } from "@/lib/leaves-age.mjs";
import { normalizeDhtStats, pickDhtStats, catchDhtStats, E_OLD_API as DS_E_OLD_API, E_BAD as DS_E_BAD, E_WAIT as DS_E_WAIT, type DhtStatsResult } from "@/lib/dht-stats.mjs";
import { failText, httpText, isTokenUnset } from "@/lib/errtext.mjs";
import {
  catchEnergyWeeks,
  mapEnergyWeeksHttp,
  normalizeEnergyWeeks,
  parseWeeks,
  type EnergyWeeksResult,
} from "@/lib/energy-weeks.mjs";
import {
  normalizeStatePersist,
  pickStatePersist,
  catchStatePersist,
  E_OLD_API as SP_E_OLD_API,
  E_BAD as SP_E_BAD,
  type StatePersistResult,
} from "@/lib/state-persist.mjs";
import {
  normalizeMidnights,
  pickMidnights,
  catchMidnights,
  mapMidnightsHttp,
  E_BAD as MD_E_BAD,
  type MidnightsResult,
} from "@/lib/midnights.mjs";
import {
  normalizeMonthsCost,
  pickMonthsCost,
  catchMonthsCost,
  mapMonthsCostHttp,
  E_BAD as MC_E_BAD,
  type MonthsCostResult,
} from "@/lib/months-cost.mjs";
import {
  normalizeWeeksCost,
  pickWeeksCost,
  catchWeeksCost,
  mapWeeksCostHttp,
  parseWeeks as parseWeeksCost,
  E_BAD as WC_E_BAD,
  type WeeksCostResult,
} from "@/lib/weeks-cost.mjs";
import {
  normalizeEnergyWindow,
  pickEnergyWindow,
  catchEnergyWindow,
  mapEnergyWindowHttp,
  validateRange,
  E_BAD as EW_E_BAD,
  type EnergyWindowResult,
} from "@/lib/energy-window.mjs";
import {
  normalizeWindowCost,
  pickWindowCost,
  catchWindowCost,
  mapWindowCostHttp,
  validateRange as validateWindowCostRange,
  E_BAD as WNC_E_BAD,
  type WindowCostResult,
} from "@/lib/window-cost.mjs";
import {
  normalizeEnergyDaily,
  pickEnergyDaily,
  catchEnergyDaily,
  mapEnergyDailyHttp,
  parseDailyDays,
  E_BAD as ED_E_BAD,
  type EnergyDailyResult,
} from "@/lib/energy-daily.mjs";
import {
  normalizeDailyCost,
  pickDailyCost,
  catchDailyCost,
  mapDailyCostHttp,
  parseDailyDays as parseDailyCostDays,
  E_BAD as DC_E_BAD,
  type DailyCostResult,
} from "@/lib/daily-cost.mjs";
import {
  normalizeDhtHistory,
  pickDhtHistory,
  catchDhtHistory,
  mapDhtHistoryHttp,
  parseDhtHistoryWindow,
  E_BAD as DH_E_BAD,
  type DhtHistoryResult,
} from "@/lib/dht-history.mjs";
import {
  normalizeLedMode,
  pickLedMode,
  catchLedMode,
  mapLedModeHttp,
  E_BAD as LM_E_BAD,
  type LedModeResult,
} from "@/lib/led-mode.mjs";
import {
  normalizeLinkHealthTransitions,
  pickLinkHealthTransitions,
  catchTransitions,
  mapTransitionsHttp,
  parseTransitionsParams,
  E_BAD as LT_E_BAD,
  type LinkHealthTransitionsResult,
} from "@/lib/link-health-transitions.mjs";
import {
  normalizeLinkHealthSessions,
  pickLinkHealthSessions,
  catchLinkHealthSessions,
  mapLinkHealthSessionsHttp,
  parseSessionsParams,
  E_BAD as LS_E_BAD,
  type LinkHealthSessionsResult,
} from "@/lib/link-health-sessions.mjs";
import {
  normalizeContinuityGaps,
  pickContinuityGaps,
  catchGaps,
  mapGapsHttp,
  parseGapsParams,
  E_BAD as CG_E_BAD,
  type ContinuityGapsResult,
} from "@/lib/power-continuity-gaps.mjs";
import {
  normalizeDhtContinuity,
  pickDhtContinuity,
  catchDhtContinuity,
  mapDhtContinuityHttp,
  parseDhtContinuityParams,
  E_BAD as DHTC_E_BAD,
  type DhtContinuityResult,
} from "@/lib/dht-continuity.mjs";
import {
  normalizeHoursCost,
  catchHoursCost,
  mapHoursCostHttp,
  E_BAD as HC_E_BAD,
  type HoursCostResult,
} from "@/lib/hours-cost.mjs";
import {
  mapLoadshedDryrunTableHttp,
  catchLoadshedDryrunTable,
  type LoadshedDryrunTableResult,
} from "@/lib/loadshed-dryrun-table.mjs";
import {
  mapMystiqueEnergyPendingHttp,
  catchMystiqueEnergyPending,
  type MystiqueEnergyPendingResult,
} from "@/lib/mystique-energy-pending.mjs";
import {
  mapLoadshedDryrunActiveHttp,
  catchLoadshedDryrunActive,
  type LoadshedDryrunActiveResult,
} from "@/lib/loadshed-dryrun-active.mjs";
import {
  mapLoadshedDryrunTriggerHttp,
  catchLoadshedDryrunTrigger,
  type LoadshedDryrunTriggerResult,
} from "@/lib/loadshed-dryrun-trigger.mjs";
import { ingestFailure, ingestFailReason, type IngestFailReason } from "@/lib/ingest-reason.mjs";
import {
  catchEnergyCost,
  normalizeEnergyCost,
  mapEnergyCostHttp,
  type EnergyCostResult,
} from "@/lib/energy-cost.mjs";
import {
  catchContinuity,
  normalizeContinuity,
  mapContinuityHttp,
  type ContinuityResult,
} from "@/lib/continuity.mjs";
import {
  catchPowerStats,
  normalizePowerStats,
  mapPowerStatsHttp,
  type PowerStatsResult,
} from "@/lib/power-stats.mjs";
import {
  catchEnergyMonths,
  normalizeEnergyMonths,
  mapEnergyMonthsHttp,
  type EnergyMonthsResult,
} from "@/lib/energy-months.mjs";

export type HealthResult =
  | {
      ok: true;
      status: string;
      /** Present when MAGNETO_LINK_GRACE_S > 0 (api v0.54). Absent → strip shows grey "n/a". */
      mqtt?: "up" | "down";
      mqtt_down_for_s?: number;
    }
  | { ok: false; error: string };

export type PowerResult =
  | { ok: true; power_w: number }
  | { ok: false; error: string; stale?: true };

export type SabretoothStatusResult =
  | { ok: true; status: "online" | "offline" }
  | { ok: false; error: string };

export type SabretoothDhtResult =
  | { ok: true; temperature_c: number; humidity_pct: number }
  | { ok: false; error: string; stale?: true };

export type SentinelDoorResult =
  | { ok: true; door: "OPEN" | "CLOSED" }
  | { ok: false; error: string };

export type SentinelManualResult =
  | { ok: true; manual: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelAutoResult =
  | { ok: true; auto: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelCmd230vResult =
  | { ok: true; cmd_230v: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD1Result =
  | { ok: true; d1: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD2Result =
  | { ok: true; d2: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD3Result =
  | { ok: true; d3: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD4Result =
  | { ok: true; d4: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD5Result =
  | { ok: true; d5: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD6Result =
  | { ok: true; d6: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD7Result =
  | { ok: true; d7: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD8Result =
  | { ok: true; d8: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelD9Result =
  | { ok: true; d9: "ON" | "OFF" }
  | { ok: false; error: string };

export type SentinelKbResult =
  | { ok: true; kb: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK1Result =
  | { ok: true; k1: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK2Result =
  | { ok: true; k2: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK3Result =
  | { ok: true; k3: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK4Result =
  | { ok: true; k4: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK5Result =
  | { ok: true; k5: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK6Result =
  | { ok: true; k6: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK7Result =
  | { ok: true; k7: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK8Result =
  | { ok: true; k8: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelK9Result =
  | { ok: true; k9: "ON" | "OFF" }
  | { ok: false; error: string };
export type SentinelId1Result =
  | { ok: true; id1: "ON" | "OFF" }
  | { ok: false; error: string };

export type ApocalypseStatusResult =
  | { ok: true; status: "online" | "offline" }
  | { ok: false; error: string };

export type VoltageResult =
  | { ok: true; voltage_v: number }
  | { ok: false; error: string; stale?: true };

export type CurrentResult =
  | { ok: true; current_a: number }
  | { ok: false; error: string; stale?: true };

export type FrequencyResult =
  | { ok: true; frequency_hz: number }
  | { ok: false; error: string; stale?: true };

export type EnergyResult =
  | { ok: true; energy_kwh: number; energy_wh: number }
  | { ok: false; error: string; stale?: true };

export type EnergyTodayResult =
  | {
      ok: true;
      tz: string;
      day_start: string;
      today_kwh: number;
      partial: boolean;
      since: string | null;
      yesterday_kwh: number | null;
      yesterday_partial: boolean | null;
      as_of: string;
    }
  | { ok: false; error: string; stale?: true };

function baseUrl(): string {
  return (process.env.MAGNETO_API_BASE_URL || "http://192.168.68.109:8000").replace(
    /\/$/,
    "",
  );
}

function token(): string | undefined {
  const t = process.env.MAGNETO_API_TOKEN?.trim();
  return t || undefined;
}

// v0.48: every API fetch is bounded (desktop v0.47 parity). The LAN API answers from cache in ms.
const TOTAL_TIMEOUT_MS = 5000;

// v1.54: failText(label, e, responded) / httpText(label, code) come from lib/errtext.mjs (desktop v1.48 friendly_net /
// http_text). A thrown message is never shown; `responded` (a Response had arrived) maps a later throw to bad payload.

// v0.51: magneto-api v0.50 (0d6f48d) answers 504 {"detail":"<leaf> stale: ..."} on the 6 periodic routes.
// Show that detail verbatim only if it has the expected leaf prefix and a sane length; else a fixed fallback.
const STALE_DETAIL_MAX = 160;

async function staleText(res: Response, leaf: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: unknown };
    const d = data.detail;
    if (typeof d === "string" && d.startsWith(`${leaf} stale: `) && d.length <= STALE_DETAIL_MAX) {
      return d;
    }
  } catch {
    // unparseable or unreadable body: fall through to the fixed text
  }
  return `${leaf} stale (HTTP 504)`;
}

export async function fetchHealth(): Promise<HealthResult> {
  let res: Response | undefined;
  try {
    res = await fetch(`${baseUrl()}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TOTAL_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { ok: false, error: httpText("health", res.status) };
    }
    const data = (await res.json()) as {
      status?: string;
      mqtt?: string;
      mqtt_down_for_s?: number | null;
    };
    // v0.56: keep mqtt / mqtt_down_for_s for the mission strip (api leaves them off when grace <= 0).
    const out: { ok: true; status: string; mqtt?: "up" | "down"; mqtt_down_for_s?: number } = {
      ok: true,
      status: data.status ?? "ok",
    };
    if (data.mqtt === "up" || data.mqtt === "down") {
      out.mqtt = data.mqtt;
      if (typeof data.mqtt_down_for_s === "number" && Number.isFinite(data.mqtt_down_for_s)) {
        out.mqtt_down_for_s = data.mqtt_down_for_s;
      }
    }
    return out;
  } catch (e) {
    return {
      ok: false,
      error: failText("health", e, res !== undefined),
    };
  }
}

async function bearerFetch(path: string): Promise<Response> {
  const t = token();
  if (!t) {
    throw new Error("MAGNETO_API_TOKEN is not set");
  }
  return fetch(`${baseUrl()}${path}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${t}` },
    signal: AbortSignal.timeout(TOTAL_TIMEOUT_MS),
  });
}

export type PowerHistoryResult =
  | {
      ok: true;
      window_s: number;
      samples: [number, number][];
      min_w: number;
      max_w: number;
      now_w: number | null;
    }
  | { ok: false; error: string; stale?: boolean };

export async function fetchMystiquePowerHistory(): Promise<PowerHistoryResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/power/history");
    if (res.status === 503) {
      return { ok: false, error: "no power_w history yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: httpText("power history", res.status) };
    }
    const data = (await res.json()) as {
      window_s?: number;
      samples?: [number, number][];
      min_w?: number;
      max_w?: number;
      now_w?: number | null;
    };
    // v0.72.1: now_w may be null until the first LIVE power_w after API start
    if (
      typeof data.window_s !== "number" ||
      !Array.isArray(data.samples) ||
      typeof data.min_w !== "number" ||
      typeof data.max_w !== "number" ||
      !(typeof data.now_w === "number" || data.now_w === null)
    ) {
      return { ok: false, error: "invalid power history payload" };
    }
    return {
      ok: true,
      window_s: data.window_s,
      samples: data.samples,
      min_w: data.min_w,
      max_w: data.max_w,
      now_w: data.now_w,
    };
  } catch (e) {
    return { ok: false, error: failText("power history", e, res !== undefined) };
  }
}




export type MagnetoEvent = {
  t: number;
  key: string;
  state: string;
  dur_s?: number;
};

export type EventsResult =
  | { ok: true; boot_t: number; events: MagnetoEvent[] }
  | { ok: false; error: string; empty?: true };

export async function fetchEvents(limit = 200): Promise<EventsResult> {
  let res: Response | undefined;
  try {
    const q = Number.isFinite(limit) ? `?limit=${Math.max(1, Math.min(200, Math.floor(limit)))}` : "";
    res = await bearerFetch(`/events${q}`);
    if (res.status === 503) {
      return { ok: false, error: "no events yet (FastAPI 503)", empty: true };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: httpText("events", res.status) };
    }
    const data = (await res.json()) as {
      boot_t?: number;
      events?: MagnetoEvent[];
    };
    if (typeof data.boot_t !== "number" || !Array.isArray(data.events)) {
      return { ok: false, error: "invalid events payload" };
    }
    return { ok: true, boot_t: data.boot_t, events: data.events };
  } catch (e) {
    return { ok: false, error: failText("events", e, res !== undefined) };
  }
}

export async function fetchSabretoothDht(): Promise<SabretoothDhtResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/sabretooth/dht");
    if (res.status === 503) {
      return { ok: false, error: "no dht yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "dht") };
    }
    if (!res.ok) {
      return { ok: false, error: httpText("dht", res.status) };
    }
    const data = (await res.json()) as {
      temperature_c?: number;
      humidity_pct?: number;
    };
    if (
      typeof data.temperature_c !== "number" ||
      typeof data.humidity_pct !== "number"
    ) {
      return { ok: false, error: "invalid dht payload" };
    }
    return {
      ok: true,
      temperature_c: data.temperature_c,
      humidity_pct: data.humidity_pct,
    };
  } catch (e) {
    return {
      ok: false,
      error: failText("dht", e, res !== undefined),
    };
  }
}

export async function fetchApocalypseStatus(): Promise<ApocalypseStatusResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/apocalypse/status");
    if (res.status === 503) {
      return { ok: false, error: "no apocalypse status yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: httpText("apocalypse status", res.status) };
    }
    const data = (await res.json()) as { status?: string };
    if (data.status !== "online" && data.status !== "offline") {
      return { ok: false, error: "invalid apocalypse status payload" };
    }
    return { ok: true, status: data.status };
  } catch (e) {
    return {
      ok: false,
      error: failText("apocalypse status", e, res !== undefined),
    };
  }
}

export async function fetchMystiqueEnergyToday(): Promise<EnergyTodayResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/energy/today");
    if (res.status === 503) {
      const detail = await res.json().catch(() => ({})) as { detail?: string };
      const d = typeof detail.detail === "string" ? detail.detail : "no energy today yet";
      return { ok: false, error: `${d} (FastAPI 503)` };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "energy_wh") };
    }
    if (!res.ok) {
      return { ok: false, error: httpText("mystique energy today", res.status) };
    }
    const data = (await res.json()) as {
      tz?: unknown;
      day_start?: unknown;
      today_kwh?: unknown;
      partial?: unknown;
      since?: unknown;
      yesterday_kwh?: unknown;
      yesterday_partial?: unknown;
      as_of?: unknown;
    };
    if (
      typeof data.tz !== "string" ||
      typeof data.day_start !== "string" ||
      typeof data.today_kwh !== "number" ||
      !Number.isFinite(data.today_kwh) ||
      typeof data.partial !== "boolean" ||
      typeof data.as_of !== "string"
    ) {
      return { ok: false, error: "invalid mystique energy today payload" };
    }
    const since = data.since == null ? null : String(data.since);
    const yesterday_kwh =
      data.yesterday_kwh == null
        ? null
        : typeof data.yesterday_kwh === "number" && Number.isFinite(data.yesterday_kwh)
          ? data.yesterday_kwh
          : null;
    const yesterday_partial =
      data.yesterday_partial == null ? null : Boolean(data.yesterday_partial);
    return {
      ok: true,
      tz: data.tz,
      day_start: data.day_start,
      today_kwh: data.today_kwh,
      partial: data.partial,
      since,
      yesterday_kwh,
      yesterday_partial,
      as_of: data.as_of,
    };
  } catch (e) {
    return {
      ok: false,
      error: failText("mystique energy today", e, res !== undefined),
    };
  }
}


export type EnergyHoursResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number };

export async function fetchMystiqueEnergyHours(): Promise<EnergyHoursResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/energy/hours");
    if (res.status === 503) {
      return { ok: false, error: "hours unavailable", status: 503 };
    }
    if (res.status === 401) {
      return { ok: false, error: "hours unavailable", status: 401 };
    }
    if (res.status === 504) {
      return { ok: false, error: "hours stale", status: 504 };
    }
    if (!res.ok) {
      return { ok: false, error: "hours unavailable", status: res.status };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== "object" || !data.today) {
      return { ok: false, error: "hours unavailable" };
    }
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: "hours unavailable", status: 0 };
  }
}

export type BillSnap = {
  wh: number;
  t: string;
  late: boolean;
  date: string;
};

export type BillRow = {
  status: string;
  reason?: string | null;
  verdict?: string | null;
  label?: string | null;
  start?: string;
  end?: string;
  days?: number;
  billed_kwh?: number;
  amount_due_eur?: number;
  billed_eur?: number;
  other_charges_eur?: number;
  other_charges_label?: string;
  snap_start?: BillSnap | null;
  snap_end_plus_1?: BillSnap | null;
  our_kwh?: number | null;
  our_eur?: number | null;
  delta_kwh?: number | null;
  delta_eur?: number | null;
};

export type BillCheckResult =
  | {
      ok: true;
      prices: { energy_eur_per_kwh: number; power_eur_per_day: number };
      bills: BillRow[];
    }
  | { ok: false; error: string };

export async function fetchMystiqueBillCheck(): Promise<BillCheckResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/energy/bill-check");
    if (res.status === 503) {
      const { billCheck503Error } = await import("@/lib/billcard.mjs");
      return { ok: false, error: billCheck503Error(await res.json().catch(() => null)) };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: httpText("bill-check", res.status) };
    }
    const data = (await res.json()) as {
      prices?: { energy_eur_per_kwh?: unknown; power_eur_per_day?: unknown };
      bills?: unknown;
    };
    const pe = data.prices?.energy_eur_per_kwh;
    const pp = data.prices?.power_eur_per_day;
    if (
      typeof pe !== "number" ||
      !Number.isFinite(pe) ||
      typeof pp !== "number" ||
      !Number.isFinite(pp) ||
      !Array.isArray(data.bills)
    ) {
      return { ok: false, error: "invalid bill-check payload" };
    }
    return {
      ok: true,
      prices: { energy_eur_per_kwh: pe, power_eur_per_day: pp },
      bills: data.bills as BillRow[],
    };
  } catch (e) {
    return { ok: false, error: failText("bill-check", e, res !== undefined) };
  }
}

/**
 * v1.55: GET /telemetry/mystique/energy/cost?days=7|31 (magneto-api 0.113.0, read-only).
 * Called only by /api/energy-cost. Prices and kWh stay on the response; this function does not
 * recompute them. 504 stays on the plain HTTP text (never the energy-today amber path). A 503
 * detail is forwarded only when it is one of the two fixed "no … yet" strings.
 */
export async function fetchMystiqueEnergyCost(days: 7 | 31): Promise<EnergyCostResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(
      days === 31
        ? "/telemetry/mystique/energy/cost?days=31"
        : "/telemetry/mystique/energy/cost?days=7",
    );
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapEnergyCostHttp(503, d);
    }
    if (!res.ok) return mapEnergyCostHttp(res.status);
    const body: unknown = await res.json();
    return normalizeEnergyCost(body);
  } catch (e) {
    return { ok: false, error: catchEnergyCost(e, res !== undefined) };
  }
}

export type IngestHealthResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number; reason?: IngestFailReason };

/** v0.83: GET /telemetry/mystique/ingest — display-only health line.
 * v1.72: additive `reason` on ok:false only (Q-2 B). ok, error and status are unchanged. */
export async function fetchMystiqueIngest(): Promise<IngestHealthResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/ingest");
    if (res.status === 401) {
      return ingestFailure("unauthorized", 401);
    }
    if (res.status === 404) {
      return ingestFailure("not_found", 404);
    }
    if (!res.ok) {
      return ingestFailure("http_error", res.status);
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== "object" || typeof data.uptime_s !== "number") {
      return ingestFailure("bad_payload");
    }
    return { ok: true, data };
  } catch (e) {
    return ingestFailure(ingestFailReason(e, res !== undefined), 0);
  }
}

/**
 * v1.59: GET /telemetry/mystique/power/continuity (magneto-api 0.115.0, read-only).
 * Called only by /api/continuity. The empty-history 503 detail maps to the cockpit waiting
 * string. 504 stays on httpText and never sets stale. A thrown message is never shown.
 */
export async function fetchMystiqueContinuity(window_s?: number): Promise<ContinuityResult> {
  let res: Response | undefined;
  try {
    const w = window_s === undefined ? 3600 : window_s;
    res = await bearerFetch(`/telemetry/mystique/power/continuity?window_s=${w}`);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapContinuityHttp(503, d);
    }
    if (!res.ok) return mapContinuityHttp(res.status);
    const body: unknown = await res.json();
    return normalizeContinuity(body);
  } catch (e) {
    return { ok: false, error: catchContinuity(e, res !== undefined) };
  }
}

/**
 * v1.62: GET /telemetry/mystique/power/stats (magneto-api 0.116.0, read-only).
 * Called only by /api/power-stats. The empty-history 503 detail maps to the cockpit waiting
 * string. There is no 504 and this result never sets stale. A thrown message is never shown.
 */
export async function fetchMystiquePowerStats(window_s?: number): Promise<PowerStatsResult> {
  let res: Response | undefined;
  try {
    const w = window_s === undefined ? 3600 : window_s;
    res = await bearerFetch(`/telemetry/mystique/power/stats?window_s=${w}`);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapPowerStatsHttp(503, d);
    }
    if (!res.ok) return mapPowerStatsHttp(res.status);
    const body: unknown = await res.json();
    return normalizePowerStats(body, w);
  } catch (e) {
    return { ok: false, error: catchPowerStats(e, res !== undefined) };
  }
}

/**
 * v1.65: GET /telemetry/mystique/energy/months (magneto-api 0.117.0, read-only).
 * Called only by /api/energy-months. The empty-snapshot 503 detail maps to the cockpit waiting
 * string. There is no 504 and this result never sets stale. A thrown message is never shown.
 */
export async function fetchMystiqueEnergyMonths(n: number): Promise<EnergyMonthsResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/energy/months?months=" + n);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapEnergyMonthsHttp(503, d);
    }
    if (!res.ok) return mapEnergyMonthsHttp(res.status);
    const body: unknown = await res.json();
    return normalizeEnergyMonths(body, n);
  } catch (e) {
    return { ok: false, error: catchEnergyMonths(e, res !== undefined) };
  }
}

/**
 * v1.96: GET /telemetry/mystique/energy/weeks?weeks=N (magneto-api 0.123.0, read-only).
 * Called only by /api/energy-weeks. n is validated again here; the upstream URL is rebuilt from it.
 * 404 is the pre-0.123.0 API (route absent). The two fixed 503 details map to fixed texts. No 504 on this route.
 * A thrown message is never shown.
 */
export async function fetchMystiqueEnergyWeeks(n: number): Promise<EnergyWeeksResult> {
  const v = parseWeeks([String(n)]);
  if (v == null) return { ok: false, error: httpText("energy weeks", 400) };
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/energy/weeks?weeks=" + v);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapEnergyWeeksHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapEnergyWeeksHttp(res.status);
    const body: unknown = await res.json();
    return normalizeEnergyWeeks(body, v);
  } catch (e) {
    return { ok: false, error: catchEnergyWeeks(e, res !== undefined) };
  }
}

export type EnergyDaysResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number };

/**
 * v0.86: GET /telemetry/mystique/energy/days?days=7 — display-only week bars.
 * v1.39: days=31 (30 completed days + today) for the 30-day view. Only these two literal paths
 * are ever requested; anything else is rejected by /api/days before it gets here.
 */
export async function fetchMystiqueEnergyDays(days: 7 | 31 = 7): Promise<EnergyDaysResult> {
  try {
    const res = await bearerFetch(
      days === 31 ? "/telemetry/mystique/energy/days?days=31" : "/telemetry/mystique/energy/days?days=7",
    );
    if (res.status === 503) {
      return { ok: false, error: "days unavailable", status: 503 };
    }
    if (res.status === 401) {
      return { ok: false, error: "days unavailable", status: 401 };
    }
    if (res.status === 504) {
      return { ok: false, error: "days unavailable", status: 504 };
    }
    if (!res.ok) {
      return { ok: false, error: "days unavailable", status: res.status };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== "object" || !Array.isArray(data.days)) {
      return { ok: false, error: "days unavailable" };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "days unavailable", status: 0 };
  }
}

export type PowerPeakResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number };

/** v0.91: GET /telemetry/mystique/power/peak — today's peak (display-only, own 60 s chain). */
export async function fetchMystiquePowerPeak(): Promise<PowerPeakResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/power/peak");
    if (res.status === 503) {
      return { ok: false, error: "no peak yet", status: 503 };
    }
    if (res.status === 401) {
      return { ok: false, error: "peak unavailable", status: 401 };
    }
    if (!res.ok) {
      return { ok: false, error: "peak unavailable", status: res.status };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (
      !data ||
      typeof data !== "object" ||
      typeof data.peak_w !== "number" ||
      !Number.isFinite(data.peak_w) ||
      typeof data.hhmm !== "string"
    ) {
      return { ok: false, error: "peak unavailable" };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "peak unavailable", status: 0 };
  }
}

export type OfflineStatusResult =
  | {
      ok: true;
      live_age_s: Record<string, number | null>;
      sabretooth_status: "online" | "offline" | null;
    }
  | { ok: false; error: string; status?: number };

/**
 * v0.92: near-limit inputs for its own 10 s chain (/api/near-limit; never the 12 s tick, not the
 * 30 s banner poll). History trimmed to the last NEAR_WINDOW_S (90 s, see lib/nearlimit.mjs).
 * v1.22: ONE GET /telemetry/mystique/power/recent?window_s=NEAR_WINDOW_S (magneto-api 0.106.0; was
 * snapshot + the whole 1 h /power/history): body.snapshot is the /snapshot body — a leaf counts only
 * as a finite number (null = never seen / link_down / stale[leaf] → that part false: never warn on
 * stale data); body.history is the /power/history body cut server-side to the window (null when
 * empty → now_w null, samples []). S = V·I fallback needs voltage_v and current_a both fresh.
 * Non-200 (401 / 5xx / 422 / 404 on an older API — no fallback) or bad JSON → all-empty.
 */
export type NearLimitInput = {
  power_ok: boolean;
  now_w: number | null;
  samples: [number, number][];
  v_ok: boolean;
  voltage_v: number | null;
  i_ok: boolean;
  current_a: number | null;
};

const POWER_RECENT_PATH = "/telemetry/mystique/power/recent";

const finiteOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export async function fetchNearLimitInput(): Promise<NearLimitInput> {
  const none: NearLimitInput = {
    power_ok: false, now_w: null, samples: [], v_ok: false, voltage_v: null, i_ok: false, current_a: null,
  };
  try {
    const res = await bearerFetch(`${POWER_RECENT_PATH}?window_s=${NEAR_WINDOW_S}`);
    if (res.status !== 200) return none;
    const b = (await res.json()) as { snapshot?: unknown; history?: unknown };
    if (!b || typeof b !== "object" || !b.snapshot || typeof b.snapshot !== "object") return none;
    const sl = (b.snapshot as { leaves?: unknown }).leaves;
    const leaves = sl && typeof sl === "object" ? (sl as Record<string, unknown>) : {};
    const p = finiteOrNull(leaves.power_w);
    let now_w: number | null = null;
    let samples: [number, number][] = [];
    if (b.history && typeof b.history === "object") {
      const h = b.history as { now_w?: unknown; samples?: unknown };
      now_w = finiteOrNull(h.now_w);
      if (Array.isArray(h.samples)) {
        samples = h.samples.filter(
          (x): x is [number, number] =>
            Array.isArray(x) && x.length === 2 && typeof x[0] === "number" && typeof x[1] === "number",
        );
        // Only the window the model needs (server t; never the client clock)
        const lastT = samples.length ? samples[samples.length - 1][0] : 0;
        samples = samples.filter((x) => x[0] >= lastT - NEAR_WINDOW_S);
      }
    }
    const v = finiteOrNull(leaves.voltage_v);
    const i = finiteOrNull(leaves.current_a);
    return {
      power_ok: p != null, now_w, samples, v_ok: v != null, voltage_v: v, i_ok: i != null, current_a: i,
    };
  } catch {
    return none;
  }
}

/**
 * v0.87: inputs for the calm offline banner — existing routes only (no API change).
 * GET /telemetry/mystique/ingest (live_age_s) + GET /telemetry/sabretooth/status.
 * Sabretooth 503 ("no status yet") → null status; any other failure / 401 → unavailable.
 */
export async function fetchOfflineStatus(): Promise<OfflineStatusResult> {
  try {
    const [ing, st] = await Promise.all([
      bearerFetch("/telemetry/mystique/ingest"),
      bearerFetch("/telemetry/sabretooth/status"),
    ]);
    for (const r of [ing, st]) {
      if (r.status === 401) return { ok: false, error: "status unavailable", status: 401 };
    }
    if (!ing.ok) return { ok: false, error: "status unavailable", status: ing.status };
    if (!st.ok && st.status !== 503) {
      return { ok: false, error: "status unavailable", status: st.status };
    }
    const body = (await ing.json()) as { live_age_s?: unknown };
    const raw = body && typeof body === "object" ? body.live_age_s : null;
    if (!raw || typeof raw !== "object") return { ok: false, error: "status unavailable" };
    const live_age_s: Record<string, number | null> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      live_age_s[k] = typeof v === "number" && Number.isFinite(v) ? v : null;
    }
    let sabretooth_status: "online" | "offline" | null = null;
    if (st.ok) {
      const sb = (await st.json()) as { status?: unknown };
      if (sb.status === "online" || sb.status === "offline") sabretooth_status = sb.status;
    }
    return { ok: true, live_age_s, sabretooth_status };
  } catch {
    return { ok: false, error: "status unavailable", status: 0 };
  }
}

/**
 * v0.93: read-only Sentinel inputs for the 5 s line (/api/inputs). Existing routes only:
 * /telemetry/sabretooth/status + /telemetry/sabretooth/sentinel/{k1..k9,manual,auto}.
 * 401 anywhere or a network error → {ok:false}; 503 → null leaf; 504 (link down) → named in
 * link_down so the client keeps that leaf's last known value. No writes of any kind.
 */
export type SentinelInputsResult =
  | {
      ok: true;
      status: "online" | "offline" | null;
      status_link_down: boolean;
      leaves: Record<string, "ON" | "OFF" | null>;
      link_down: string[];
    }
  | { ok: false; error: string };

const INPUT_LEAVES = ["k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "manual", "auto"] as const;

/**
 * v1.07: one GET /telemetry/sabretooth/sentinel/inputs (magneto-api 0.102.0) instead of 12 calls.
 * Mapped onto exactly the result the 12 calls produce (so the line is identical):
 * 200 → copy status/leaves/link_down in INPUT_LEAVES order, drop the extra fields; 401 → unavailable;
 * v1.08: 404 → unavailable too (the route exists on 0.102.0; the 12-call fallback and its memo are gone);
 * any other code X → as if all 12 calls had answered X. Network / bad JSON → unavailable.
 */
export const INPUTS_BATCH_PATH = "/telemetry/sabretooth/sentinel/inputs";

export function inputsFromBatch(code: number, body: unknown): SentinelInputsResult {
  // v1.08: 404 → unavailable like 401 (route exists on 0.102.0; no 12-call fallback any more)
  if (code === 401 || code === 404) return { ok: false, error: "inputs unavailable" };
  const leaves: Record<string, "ON" | "OFF" | null> = {};
  const link_down: string[] = [];
  if (code !== 200) {
    for (const n of INPUT_LEAVES) {
      leaves[n] = null;
      if (code === 504) link_down.push(n);
    }
    return { ok: true, status: null, status_link_down: code === 504, leaves, link_down };
  }
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const src = (b.leaves && typeof b.leaves === "object" ? b.leaves : {}) as Record<string, unknown>;
  const ld = Array.isArray(b.link_down) ? b.link_down : [];
  for (const n of INPUT_LEAVES) {
    const v = src[n];
    leaves[n] = v === "ON" || v === "OFF" ? v : null;
    if (ld.includes(n)) link_down.push(n);
  }
  const status = b.status === "online" || b.status === "offline" ? b.status : null;
  return { ok: true, status, status_link_down: b.status_link_down === true, leaves, link_down };
}

export async function fetchSentinelInputs(): Promise<SentinelInputsResult> {
  try {
    const res = await bearerFetch(INPUTS_BATCH_PATH);
    const body = res.status === 200 ? await res.json() : null;
    return inputsFromBatch(res.status, body);
  } catch {
    return { ok: false, error: "inputs unavailable" };
  }
}

/**
 * v1.11: the 12 s render's Sabretooth status + 24 Sentinel cards from ONE
 * GET /telemetry/sabretooth/sentinel/snapshot (magneto-api 0.103.0), mapped by lib/snapshot.mjs onto
 * exactly the results the removed v1.11 per-leaf fetchers gave (v1.12: frozen golden
 * scripts/fixtures/snapshot-golden.json). No fallback to the per-leaf routes.
 * Called only from the render's Promise.all (app/page.tsx): no timer and no refresh-event hook of its own.
 */
export type SentinelSnapshotResults = {
  status: SabretoothStatusResult;
  leaves: {
    door: SentinelDoorResult; manual: SentinelManualResult; auto: SentinelAutoResult; "cmd-230v": SentinelCmd230vResult;
    d1: SentinelD1Result; d2: SentinelD2Result; d3: SentinelD3Result; d4: SentinelD4Result; d5: SentinelD5Result;
    d6: SentinelD6Result; d7: SentinelD7Result; d8: SentinelD8Result; d9: SentinelD9Result; kb: SentinelKbResult;
    k1: SentinelK1Result; k2: SentinelK2Result; k3: SentinelK3Result; k4: SentinelK4Result; k5: SentinelK5Result;
    k6: SentinelK6Result; k7: SentinelK7Result; k8: SentinelK8Result; k9: SentinelK9Result; id1: SentinelId1Result;
  };
};

export async function fetchSentinelSnapshot(): Promise<SentinelSnapshotResults> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(SNAPSHOT_PATH);
    const body = res.status === 200 ? await res.json() : undefined;
    return mapSnapshot({ code: res.status, body }) as SentinelSnapshotResults;
  } catch (e) {
    return mapSnapshot({ thrown: e, responded: res !== undefined }) as SentinelSnapshotResults;
  }
}

export const SENTINEL_SNAPSHOT_LEAVES = SNAPSHOT_LEAVES;

/**
 * v1.14: the 12 s render's five Mystique cards (power, voltage, current, frequency, energy) from ONE
 * GET /telemetry/mystique/snapshot (magneto-api 0.104.0), mapped by lib/mystique-snapshot.mjs onto exactly
 * the results the five per-leaf Mystique fetchers (power / voltage / current / frequency / energy) gave (removed in
 * v1.15; frozen in scripts/fixtures/mystique-singles.json). Only visible change (accepted, V1): the link-down text has no
 * "(grace G s)" part. No fallback to the per-leaf routes.
 * Called only from the render's Promise.all (app/page.tsx): no timer and no refresh-event hook of its own.
 */
export type MystiqueSnapshotResults = {
  power: PowerResult;
  voltage: VoltageResult;
  current: CurrentResult;
  frequency: FrequencyResult;
  energy: EnergyResult;
};

export async function fetchMystiqueSnapshot(): Promise<MystiqueSnapshotResults> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(MYSTIQUE_SNAPSHOT_PATH);
    const body = res.status === 200 ? await res.json() : undefined;
    return mapMystiqueSnapshot({ code: res.status, body }) as MystiqueSnapshotResults;
  } catch (e) {
    return mapMystiqueSnapshot({ thrown: e, responded: res !== undefined }) as MystiqueSnapshotResults;
  }
}

/** v0.99: read-only load-shed DRY-RUN snapshot (GET /loadshed/dryrun). Never a write. */
export type LoadshedDryrunResult =
  | { ok: true; body: unknown }
  | { ok: false; kind: "offline" | "unauthorized" | "token" | "waiting" };

export async function fetchLoadshedDryrun(): Promise<LoadshedDryrunResult> {
  if (!token()) return { ok: false, kind: "token" };
  try {
    const res = await bearerFetch("/loadshed/dryrun");
    if (res.status === 401) return { ok: false, kind: "unauthorized" };
    if (res.status === 500) return { ok: false, kind: "token" };
    if (res.status === 503) return { ok: false, kind: "waiting" };
    if (res.status !== 200) return { ok: false, kind: "offline" };
    return { ok: true, body: await res.json() };
  } catch {
    return { ok: false, kind: "offline" };
  }
}

/** v1.01: read-only load-shed DRY-RUN daily summary (GET /loadshed/dryrun/summary). Never a write. */
export type LoadshedSummaryResult =
  | { ok: true; body: unknown }
  | { ok: false; kind: "offline" | "unauthorized" | "token" | "waiting" | "notfound" };

export async function fetchLoadshedSummary(): Promise<LoadshedSummaryResult> {
  if (!token()) return { ok: false, kind: "token" };
  try {
    const res = await bearerFetch("/loadshed/dryrun/summary");
    if (res.status === 401) return { ok: false, kind: "unauthorized" };
    if (res.status === 404) return { ok: false, kind: "notfound" };
    if (res.status === 500) return { ok: false, kind: "token" };
    if (res.status === 503) return { ok: false, kind: "waiting" };
    if (res.status !== 200) return { ok: false, kind: "offline" };
    return { ok: true, body: await res.json() };
  } catch {
    return { ok: false, kind: "offline" };
  }
}


/**
 * v1.20: the Energy today card + the hours strip of the 12 s render from ONE
 * GET /telemetry/mystique/energy/snapshot?days=1 (magneto-api 0.105.0), mapped by lib/energy-snapshot.mjs onto exactly the
 * results fetchMystiqueEnergyToday() / fetchMystiqueEnergyHours() give (kept, uncalled; frozen in
 * scripts/fixtures/energy-singles.json). Only visible change (accepted, V1): the link-down text has no "(grace G s)" part.
 * No fallback to the single routes.
 */
export type EnergySnapshotResults = { today: EnergyTodayResult; hours: EnergyHoursResult };

export async function fetchMystiqueEnergySnapshot(): Promise<EnergySnapshotResults> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(ENERGY_SNAPSHOT_PATH);
    let body: unknown;
    try {
      body = await res.json();
    } catch (e) {
      if (res.status === 200) return mapEnergySnapshot({ thrown: e, responded: true }) as EnergySnapshotResults;
      body = undefined;
    }
    return mapEnergySnapshot({ code: res.status, body }) as EnergySnapshotResults;
  } catch (e) {
    return mapEnergySnapshot({ thrown: e, responded: res !== undefined }) as EnergySnapshotResults;
  }
}

/**
 * v1.28: read-only relay state for the Relays card (GET /telemetry/sabretooth/relays, magneto-api 0.107.0).
 * Called only by the /api/relays proxy (the card's own 10 s chain): never from the 12 s render.
 */
const RELAYS_PATH = "/telemetry/sabretooth/relays";

export async function fetchSabretoothRelays(): Promise<RelaysResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(RELAYS_PATH);
    if (res.status === 401) return { ok: false, code: 401, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    if (res.status !== 200) return { ok: false, code: res.status, error: `relay state unavailable (HTTP ${res.status})` };
    return normalizeRelays(await res.json());
  } catch (e) {
    return { ok: false, code: 0, error: catchRelays(e, res !== undefined) };
  }
}

/**
 * v1.45: read-only Sabretooth link health for its card (GET /telemetry/sabretooth/link-health, magneto-api 0.111.0).
 * Called only by the /api/link-health proxy (the card's own 30 s chain): never from the 12 s render.
 * Fixed error texts only: never the API's detail, never a thrown message (the token is never in any text).
 */
const LINK_HEALTH_PATH = "/telemetry/sabretooth/link-health";

export async function fetchSabretoothLinkHealth(): Promise<LinkHealthResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(LINK_HEALTH_PATH);
    if (res.status === 401) return { ok: false, code: 401, error: LINK_UNAUTH };
    if (res.status === 404) return { ok: false, code: 404, error: E_OLD_API };
    if (res.status !== 200) return { ok: false, code: res.status, error: `link health unavailable (HTTP ${res.status})` };
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: E_BAD };
    }
    const n = normalizeLinkHealth(body);
    return n.ok ? { ok: true, body: pickLinkHealth(body) } : n;
  } catch (e) {
    return { ok: false, code: 0, error: catchLinkHealth(e, res !== undefined) };
  }
}

/**
 * v1.51: read-only leaf ages for the Health card (GET /telemetry/leaves/age, magneto-api 0.112.0).
 * Called only by the /api/leaves-age proxy (the card's own 30 s chain): never from the 12 s render.
 * Fixed error texts only; only the consumed fields leave the server (topic / newest_leaf never do).
 */
const LEAVES_AGE_PATH = "/telemetry/leaves/age";

export async function fetchLeavesAge(): Promise<LeavesAgeResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(LEAVES_AGE_PATH);
    if (res.status === 401) return { ok: false, code: 401, error: LINK_UNAUTH };
    if (res.status === 404) return { ok: false, code: 404, error: LA_E_OLD_API };
    if (res.status !== 200) return { ok: false, code: res.status, error: `leaf ages unavailable (HTTP ${res.status})` };
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: LA_E_BAD };
    }
    const n = normalizeLeavesAge(body);
    return n.ok ? { ok: true, body: pickLeavesAge(body) } : n;
  } catch (e) {
    return { ok: false, code: 0, error: catchLeavesAge(e, res !== undefined) };
  }
}

/**
 * v1.51: read-only Sabretooth DHT 1 h / 24 h stats (GET /telemetry/sabretooth/dht/stats, magneto-api 0.112.0).
 * 503 (no live sample yet in this API run) is mapped before the generic non-200 branch: the card shows
 * `waiting` with no values (C1). The API's detail text is never forwarded.
 */
const DHT_STATS_PATH = "/telemetry/sabretooth/dht/stats";

export async function fetchSabretoothDhtStats(): Promise<DhtStatsResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(DHT_STATS_PATH);
    if (res.status === 401) return { ok: false, code: 401, error: LINK_UNAUTH };
    if (res.status === 404) return { ok: false, code: 404, error: DS_E_OLD_API };
    if (res.status === 503) return { ok: false, code: 503, error: DS_E_WAIT };
    if (res.status !== 200) return { ok: false, code: res.status, error: `DHT stats unavailable (HTTP ${res.status})` };
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: DS_E_BAD };
    }
    const n = normalizeDhtStats(body);
    return n.ok ? { ok: true, body: pickDhtStats(body) } : n;
  } catch (e) {
    return { ok: false, code: 0, error: catchDhtStats(e, res !== undefined) };
  }
}

/**
 * v1.81: read-only saver counters (GET /state/persist, magneto-api 0.119.0).
 * Called only by the /api/state-persist proxy (the card's own 30 s chain): never from the 12 s render.
 * 401 and a missing token return a code only (no text). Never the API's detail, never a thrown message.
 */
const STATE_PERSIST_PATH = "/state/persist";

export async function fetchStatePersist(): Promise<StatePersistResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(STATE_PERSIST_PATH);
    if (res.status === 401) return { ok: false, code: 401 };
    if (res.status === 404) return { ok: false, code: 404, error: SP_E_OLD_API };
    if (res.status !== 200) {
      return { ok: false, code: res.status, error: `state saving unavailable (HTTP ${res.status})` };
    }
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: SP_E_BAD };
    }
    const n = normalizeStatePersist(body);
    return n.ok ? { ok: true, body: pickStatePersist(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    const error = catchStatePersist(e, res !== undefined);
    return { ok: false, code: 0, error };
  }
}

/**
 * v1.84: read-only Lisbon-midnight energy readings (GET /telemetry/mystique/energy/midnights, magneto-api 0.120.0).
 * Called only by the /api/midnights proxy (the card's own 300 s chain): never from the 12 s render.
 * The path is one fixed literal (days=31): no query from the browser reaches Magneto. 401 and a missing token return
 * a code only (no text). A 503 detail is read only when it is one of the two fixed API strings. Never the API's
 * detail text, never a thrown message.
 */
const MIDNIGHTS_PATH = "/telemetry/mystique/energy/midnights?days=31";

export async function fetchMidnights(): Promise<MidnightsResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(MIDNIGHTS_PATH);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapMidnightsHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapMidnightsHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: MD_E_BAD };
    }
    const n = normalizeMidnights(body);
    return n.ok ? { ok: true, body: pickMidnights(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchMidnights(e, res !== undefined) };
  }
}

/**
 * v1.87: read-only energy cost by month (GET /telemetry/mystique/energy/months/cost, magneto-api 0.121.0).
 * Called only by the /api/months-cost proxy (the card's own 300 s chain): never from the 12 s render.
 * The path is one fixed literal (months=12): no query from the browser reaches Magneto. 401 and a missing token return
 * a code only (no text). A 503 detail is read only when it is one of the two fixed API strings. Never the API's
 * detail text, never a reason text it did not validate, never a thrown message.
 */
const MONTHS_COST_PATH = "/telemetry/mystique/energy/months/cost?months=12";

export async function fetchMonthsCost(): Promise<MonthsCostResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(MONTHS_COST_PATH);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapMonthsCostHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapMonthsCostHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: MC_E_BAD };
    }
    const n = normalizeMonthsCost(body);
    return n.ok ? { ok: true, body: pickMonthsCost(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchMonthsCost(e, res !== undefined) };
  }
}

/**
 * v1.99: read-only weekly EUR cost (GET /telemetry/mystique/energy/weeks/cost?weeks=N, magneto-api 0.124.0).
 * Called only by the /api/weeks-cost proxy (the card's own 300 s chain): never from the 12 s render.
 * n is validated again here; the upstream URL is rebuilt from it. 401 and a missing token return a code only.
 * A 503 detail is read only when it is one of the two fixed API strings. Never the API's detail text, never a
 * reason text it did not validate, never a thrown message.
 */
export async function fetchWeeksCost(n: number): Promise<WeeksCostResult> {
  const v = parseWeeksCost([String(n)]);
  if (v == null) return { ok: false, code: 400, error: "weeks cost unavailable (HTTP 400)" };
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/energy/weeks/cost?weeks=" + v);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapWeeksCostHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapWeeksCostHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: WC_E_BAD };
    }
    const nrm = normalizeWeeksCost(body, v);
    return nrm.ok ? { ok: true, body: pickWeeksCost(body as Record<string, unknown>) } : nrm;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchWeeksCost(e, res !== undefined) };
  }
}

/**
 * v1.90: read-only kWh for a date range (GET /telemetry/mystique/energy/window, magneto-api 0.122.0).
 * Called only by the /api/energy-window proxy, on user action: never from the 12 s render.
 * start and end are validated again here. The upstream URL is rebuilt from those two strings.
 * 401 and a missing token return a code only (no text). A 503 detail is read only when it is one of the two
 * fixed API strings. Never the API's detail text, never a reason text it did not validate, never a thrown message.
 */
export async function fetchEnergyWindow(start: string, end: string): Promise<EnergyWindowResult> {
  const v = validateRange(start, end);
  if (!v.ok) return { ok: false, code: 400, error: httpText("energy window", 400) };
  const path = "/telemetry/mystique/energy/window?start=" + v.start + "&end=" + v.end;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapEnergyWindowHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapEnergyWindowHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: EW_E_BAD };
    }
    const n = normalizeEnergyWindow(body, { start: v.start, end: v.end });
    return n.ok ? { ok: true, body: pickEnergyWindow(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchEnergyWindow(e, res !== undefined) };
  }
}

/**
 * v1.102: read-only EUR for a date range (GET /telemetry/mystique/energy/window/cost, magneto-api 0.125.0).
 * Called only by the /api/window-cost proxy, on user action: never from the 12 s render.
 * start and end are validated again here. The upstream URL is rebuilt from those two strings.
 * 401 and a missing token return a code only (no text). A 503 detail is read only when it is one of the two
 * fixed API strings. Never the API's detail text, never a reason text it did not validate, never a thrown message.
 */
export async function fetchWindowCost(start: string, end: string): Promise<WindowCostResult> {
  const v = validateWindowCostRange(start, end);
  if (!v.ok) return { ok: false, code: 400, error: httpText("window cost", 400) };
  const path = "/telemetry/mystique/energy/window/cost?start=" + v.start + "&end=" + v.end;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapWindowCostHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapWindowCostHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: WNC_E_BAD };
    }
    const n = normalizeWindowCost(body, v.start, v.end);
    return n.ok ? { ok: true, body: pickWindowCost(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchWindowCost(e, res !== undefined) };
  }
}

/**
 * v1.105: read-only daily kWh (GET /telemetry/mystique/energy/daily?days=N, magneto-api 0.126.0).
 * Called only by the /api/energy-daily proxy, on user action: never from the 12 s render.
 * days is validated again here. The upstream URL is rebuilt from that integer.
 * 401 and a missing token return a code only (no text). A 503 detail is read only when it is one of the two
 * fixed API strings. Never the API's detail text, never a thrown message.
 */
export async function fetchEnergyDaily(days: number): Promise<EnergyDailyResult> {
  const v = parseDailyDays([String(days)]);
  if (v == null) return { ok: false, code: 400, error: httpText("energy daily", 400) };
  const path = "/telemetry/mystique/energy/daily?days=" + v;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapEnergyDailyHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapEnergyDailyHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: ED_E_BAD };
    }
    const n = normalizeEnergyDaily(body, v);
    return n.ok ? { ok: true, body: pickEnergyDaily(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchEnergyDaily(e, res !== undefined) };
  }
}

/**
 * v1.108: read-only daily EUR (GET /telemetry/mystique/energy/daily/cost?days=N, magneto-api 0.127.0).
 * Called only by the /api/daily-cost proxy, on user action: never from the 12 s render.
 * days is validated again here. The upstream URL is rebuilt from that integer.
 * 401 and a missing token return a code only (no text). A 503 detail is read only when it is one of the two
 * fixed API strings. Never the API's detail text, never a thrown message.
 */
export async function fetchDailyCost(days: number): Promise<DailyCostResult> {
  const v = parseDailyCostDays([String(days)]);
  if (v == null) return { ok: false, code: 400, error: httpText("daily cost", 400) };
  const path = "/telemetry/mystique/energy/daily/cost?days=" + v;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapDailyCostHttp(503, detail.detail);
    }
    if (res.status !== 200) return mapDailyCostHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: DC_E_BAD };
    }
    const n = normalizeDailyCost(body, v);
    return n.ok ? { ok: true, body: pickDailyCost(body as Record<string, unknown>) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchDailyCost(e, res !== undefined) };
  }
}

/**
 * v1.111: read-only Sabretooth DHT history (GET /telemetry/sabretooth/dht/history?window_s=N, magneto-api 0.128.0).
 * Called only by the /api/dht-history proxy, on user action: never from the 12 s render.
 * window_s is validated again here. The upstream URL is rebuilt from that integer.
 * 401/403 and a missing token return a code only (no text). A 503 body is read only to match the one
 * fixed waiting string. Never the API's detail text, never a thrown message.
 */
export async function fetchSabretoothDhtHistory(windowS: number): Promise<DhtHistoryResult> {
  const v = parseDhtHistoryWindow([String(windowS)]);
  if (v == null) return { ok: false, code: 400, error: httpText("dht history", 400) };
  const path = "/telemetry/sabretooth/dht/history?window_s=" + v;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 503) {
      const payload = (await res.json().catch(() => ({}))) as { detail?: unknown };
      return mapDhtHistoryHttp(503, payload.detail);
    }
    if (res.status !== 200) return mapDhtHistoryHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: DH_E_BAD };
    }
    const n = normalizeDhtHistory(body, v);
    return n.ok ? { ok: true, body: pickDhtHistory(n.body) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchDhtHistory(e, res !== undefined) };
  }
}

/**
 * v1.117: read-only Sabretooth LED strip modes (GET /telemetry/sabretooth/led/mode, magneto-api 0.129.0).
 * Called only by the /api/led-mode proxy (the card's own 30 s chain): never from the 12 s render.
 * The path is one fixed literal: no query from the browser reaches Magneto. 401/403 map to code 401
 * with the unauthorized text. Never the API's detail text, never a thrown message.
 */
const LED_MODE_PATH = "/telemetry/sabretooth/led/mode";

export async function fetchSabretoothLedMode(): Promise<LedModeResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch(LED_MODE_PATH);
    if (res.status !== 200) return mapLedModeHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: LM_E_BAD };
    }
    const n = normalizeLedMode(body);
    return n.ok ? { ok: true, body: pickLedMode(n.body) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchLedMode(e, res !== undefined) };
  }
}

/**
 * v1.120: read-only Sabretooth link-health transitions
 * (GET /telemetry/sabretooth/link-health/transitions?window_s=N&limit=M, magneto-api 0.130.0).
 * Called only by the /api/link-health-transitions proxy (the card's own 30 s chain): never from the 12 s render.
 * window_s and limit are validated again here. The upstream URL is rebuilt from those integers.
 * 401/403 map to code 401 with the unauthorized text. Never the API's detail text, never a thrown message.
 */
export async function fetchSabretoothLinkHealthTransitions(windowS: number, limit: number): Promise<LinkHealthTransitionsResult> {
  const parsed = parseTransitionsParams([String(windowS)], [String(limit)]);
  if (parsed == null) return { ok: false, code: 400, error: httpText("link-health transitions", 400) };
  const path = "/telemetry/sabretooth/link-health/transitions?window_s=" + parsed.windowS + "&limit=" + parsed.limit;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status !== 200) return mapTransitionsHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: LT_E_BAD };
    }
    const n = normalizeLinkHealthTransitions(body, parsed.windowS, parsed.limit);
    return n.ok ? { ok: true, body: pickLinkHealthTransitions(n.body) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchTransitions(e, res !== undefined) };
  }
}

/**
 * v1.141: read-only Sabretooth link-health sessions
 * (GET /telemetry/sabretooth/link-health/sessions?window_s=N&limit=M, magneto-api 0.137.0).
 * Called only by the /api/link-health-sessions proxy (the disclosure's own 30 s chain): never from the 12 s render.
 * window_s and limit are validated again here. The upstream URL is rebuilt from those integers.
 * 401/403 map to code 401 with the unauthorized text. Never the API's detail text, never a thrown message.
 */
export async function fetchSabretoothLinkHealthSessions(windowS: number, limit: number): Promise<LinkHealthSessionsResult> {
  const parsed = parseSessionsParams([String(windowS)], [String(limit)]);
  if (parsed == null) return { ok: false, code: 400, error: httpText("link-health sessions", 400) };
  const path = "/telemetry/sabretooth/link-health/sessions?window_s=" + parsed.windowS + "&limit=" + parsed.limit;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status !== 200) return mapLinkHealthSessionsHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: LS_E_BAD };
    }
    const n = normalizeLinkHealthSessions(body, parsed.windowS, parsed.limit);
    return n.ok ? { ok: true, body: pickLinkHealthSessions(n.body) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchLinkHealthSessions(e, res !== undefined) };
  }
}

/**
 * v1.123: read-only Mystique power continuity gaps
 * (GET /telemetry/mystique/power/continuity/gaps?window_s=N&limit=M, magneto-api 0.131.0).
 * Called only by the /api/continuity-gaps proxy (the card's own 30 s chain): never from the 12 s render.
 * window_s and limit are validated again here. The upstream URL is rebuilt from those integers.
 * 401/403 map to code 401 with the unauthorized text. Never the API's detail text, never a thrown message.
 */
export async function fetchMystiquePowerContinuityGaps(windowS: number, limit: number): Promise<ContinuityGapsResult> {
  const parsed = parseGapsParams([String(windowS)], [String(limit)]);
  if (parsed == null) return { ok: false, code: 400, error: httpText("continuity gaps", 400) };
  const path = "/telemetry/mystique/power/continuity/gaps?window_s=" + parsed.windowS + "&limit=" + parsed.limit;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 401 || res.status === 403) return mapGapsHttp(res.status);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapGapsHttp(503, d);
    }
    if (res.status !== 200) return mapGapsHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: CG_E_BAD };
    }
    const n = normalizeContinuityGaps(body, parsed.windowS, parsed.limit);
    return n.ok ? { ok: true, body: pickContinuityGaps(n.body) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchGaps(e, res !== undefined) };
  }
}

/**
 * v1.126: read-only Sabretooth DHT continuity
 * (GET /telemetry/sabretooth/dht/continuity?window_s=N&limit=M, magneto-api 0.132.0).
 * Called only by the /api/dht-continuity proxy (the card's own 30 s chain): never from the 12 s render.
 * window_s and limit are validated again here. The upstream URL is rebuilt from those integers.
 * 401/403 map to code 401 with the unauthorized text. Never the API's detail text, never a thrown message.
 */
export async function fetchSabretoothDhtContinuity(windowS: number, limit: number): Promise<DhtContinuityResult> {
  const parsed = parseDhtContinuityParams([String(windowS)], [String(limit)]);
  if (parsed == null) return { ok: false, code: 400, error: httpText("dht continuity", 400) };
  const path = "/telemetry/sabretooth/dht/continuity?window_s=" + parsed.windowS + "&limit=" + parsed.limit;
  let res: Response | undefined;
  try {
    res = await bearerFetch(path);
    if (res.status === 401 || res.status === 403) return mapDhtContinuityHttp(res.status);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapDhtContinuityHttp(503, d);
    }
    if (res.status !== 200) return mapDhtContinuityHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: DHTC_E_BAD };
    }
    const n = normalizeDhtContinuity(body, parsed.windowS, parsed.limit);
    return n.ok ? { ok: true, body: pickDhtContinuity(n.body) } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchDhtContinuity(e, res !== undefined) };
  }
}

/**
 * v1.129: read-only Mystique energy hours cost
 * (GET /telemetry/mystique/energy/hours/cost, magneto-api 0.133.0).
 * Called only by the /api/hours-cost proxy (the card's own 30 s chain): never from the 12 s render.
 * No query parameters. The upstream URL is the fixed path with no query string.
 * 401/403 map to code 401 with the unauthorized text. Never the API's detail text, never a thrown message.
 */
export async function fetchMystiqueEnergyHoursCost(): Promise<HoursCostResult> {
  let res: Response | undefined;
  try {
    res = await bearerFetch("/telemetry/mystique/energy/hours/cost");
    if (res.status === 401 || res.status === 403) return mapHoursCostHttp(res.status);
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
      const d = typeof detail.detail === "string" ? detail.detail : undefined;
      return mapHoursCostHttp(503, d);
    }
    if (res.status !== 200) return mapHoursCostHttp(res.status);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, code: 200, error: HC_E_BAD };
    }
    const n = normalizeHoursCost(body);
    return n.ok ? { ok: true, body: n.body } : n;
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, code: 0, kind: "token_unset" };
    return { ok: false, code: 0, error: catchHoursCost(e, res !== undefined) };
  }
}

/**
 * v1.132: read-only load-shed dry-run priority table
 * (GET /loadshed/dryrun/table, magneto-api 0.134.0).
 * Called only by the /api/loadshed-dryrun-table proxy (the disclosure's own 60 s chain).
 * No query parameters. The upstream URL is the fixed path with no query string.
 */
export const LOADSHED_DRYRUN_TABLE_PATH = "/loadshed/dryrun/table";

export async function fetchLoadshedDryrunTable(): Promise<LoadshedDryrunTableResult> {
  if (!token()) return { ok: false, kind: "token", detail: "API token not configured" };
  let res: Response | undefined;
  try {
    res = await bearerFetch(LOADSHED_DRYRUN_TABLE_PATH);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    return mapLoadshedDryrunTableHttp(res.status, body);
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, kind: "token", detail: "API token not configured" };
    return catchLoadshedDryrunTable(e);
  }
}

/**
 * v1.135: read-only Mystique energy pending candidate
 * (GET /telemetry/mystique/energy/pending, magneto-api 0.135.0).
 * Called only by the /api/mystique-energy-pending proxy (the disclosure's own 60 s chain).
 * No query parameters. The upstream URL is the fixed path with no query string.
 */
export const MYSTIQUE_ENERGY_PENDING_PATH = "/telemetry/mystique/energy/pending";

export async function fetchMystiqueEnergyPending(): Promise<MystiqueEnergyPendingResult> {
  if (!token()) return { ok: false, kind: "token", detail: "API token not configured" };
  let res: Response | undefined;
  try {
    res = await bearerFetch(MYSTIQUE_ENERGY_PENDING_PATH);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    return mapMystiqueEnergyPendingHttp(res.status, body);
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, kind: "token", detail: "API token not configured" };
    return catchMystiqueEnergyPending(e);
  }
}

/**
 * v1.138: read-only load-shed dry-run active would-shed set
 * (GET /loadshed/dryrun/active, magneto-api 0.136.0).
 * Called only by the /api/loadshed-dryrun-active proxy (the disclosure's own 60 s chain).
 * No query parameters. The upstream URL is the fixed path with no query string.
 */
export const LOADSHED_DRYRUN_ACTIVE_PATH = "/loadshed/dryrun/active";

export async function fetchLoadshedDryrunActive(): Promise<LoadshedDryrunActiveResult> {
  if (!token()) return { ok: false, kind: "token", detail: "API token not configured" };
  let res: Response | undefined;
  try {
    res = await bearerFetch(LOADSHED_DRYRUN_ACTIVE_PATH);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    return mapLoadshedDryrunActiveHttp(res.status, body);
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, kind: "token", detail: "API token not configured" };
    return catchLoadshedDryrunActive(e);
  }
}

/**
 * v1.144: read-only load-shed dry-run trigger progress
 * (GET /loadshed/dryrun/trigger, magneto-api 0.138.0).
 * Called only by the /api/loadshed-dryrun-trigger proxy (the disclosure's own 10 s chain).
 * No query parameters. The upstream URL is the fixed path with no query string.
 */
export const LOADSHED_DRYRUN_TRIGGER_PATH = "/loadshed/dryrun/trigger";

export async function fetchLoadshedDryrunTrigger(): Promise<LoadshedDryrunTriggerResult> {
  if (!token()) return { ok: false, kind: "token", detail: "API token not configured" };
  let res: Response | undefined;
  try {
    res = await bearerFetch(LOADSHED_DRYRUN_TRIGGER_PATH);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    return mapLoadshedDryrunTriggerHttp(res.status, body);
  } catch (e) {
    if (isTokenUnset(e)) return { ok: false, kind: "token", detail: "API token not configured" };
    return catchLoadshedDryrunTrigger(e);
  }
}
