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

function failText(label: string, e: unknown): string {
  if (e instanceof Error) {
    if (e.name === "TimeoutError" || e.name === "AbortError") return `${label} timeout`;
    return e.message;
  }
  return `${label} fetch failed`;
}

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
  try {
    const res = await fetch(`${baseUrl()}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TOTAL_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { ok: false, error: `health HTTP ${res.status}` };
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
      error: failText("health", e),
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

export async function fetchMystiquePower(): Promise<PowerResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/power");
    if (res.status === 503) {
      return { ok: false, error: "no power_w yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "power_w") };
    }
    if (!res.ok) {
      return { ok: false, error: `power HTTP ${res.status}` };
    }
    const data = (await res.json()) as { power_w?: number };
    if (typeof data.power_w !== "number") {
      return { ok: false, error: "invalid power payload" };
    }
    return { ok: true, power_w: data.power_w };
  } catch (e) {
    return {
      ok: false,
      error: failText("power", e),
    };
  }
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
  try {
    const res = await bearerFetch("/telemetry/mystique/power/history");
    if (res.status === 503) {
      return { ok: false, error: "no power_w history yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `power history HTTP ${res.status}` };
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
    return { ok: false, error: failText("power history", e) };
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
  try {
    const q = Number.isFinite(limit) ? `?limit=${Math.max(1, Math.min(200, Math.floor(limit)))}` : "";
    const res = await bearerFetch(`/events${q}`);
    if (res.status === 503) {
      return { ok: false, error: "no events yet (FastAPI 503)", empty: true };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `events HTTP ${res.status}` };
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
    return { ok: false, error: failText("events", e) };
  }
}

export async function fetchSabretoothStatus(): Promise<SabretoothStatusResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/status");
    if (res.status === 503) {
      return { ok: false, error: "no sabretooth status yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `status HTTP ${res.status}` };
    }
    const data = (await res.json()) as { status?: string };
    if (data.status !== "online" && data.status !== "offline") {
      return { ok: false, error: "invalid status payload" };
    }
    return { ok: true, status: data.status };
  } catch (e) {
    return {
      ok: false,
      error: failText("status", e),
    };
  }
}

export async function fetchSabretoothDht(): Promise<SabretoothDhtResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/dht");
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
      return { ok: false, error: `dht HTTP ${res.status}` };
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
      error: failText("dht", e),
    };
  }
}

export async function fetchSabretoothSentinelDoor(): Promise<SentinelDoorResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/door");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel door yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `door HTTP ${res.status}` };
    }
    const data = (await res.json()) as { door?: string };
    if (data.door !== "OPEN" && data.door !== "CLOSED") {
      return { ok: false, error: "invalid door payload" };
    }
    return { ok: true, door: data.door };
  } catch (e) {
    return {
      ok: false,
      error: failText("door", e),
    };
  }
}

export async function fetchSabretoothSentinelManual(): Promise<SentinelManualResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/manual");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel manual yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `manual HTTP ${res.status}` };
    }
    const data = (await res.json()) as { manual?: string };
    if (data.manual !== "ON" && data.manual !== "OFF") {
      return { ok: false, error: "invalid manual payload" };
    }
    return { ok: true, manual: data.manual };
  } catch (e) {
    return {
      ok: false,
      error: failText("manual", e),
    };
  }
}

export async function fetchSabretoothSentinelAuto(): Promise<SentinelAutoResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/auto");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel auto yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `auto HTTP ${res.status}` };
    }
    const data = (await res.json()) as { auto?: string };
    if (data.auto !== "ON" && data.auto !== "OFF") {
      return { ok: false, error: "invalid auto payload" };
    }
    return { ok: true, auto: data.auto };
  } catch (e) {
    return {
      ok: false,
      error: failText("auto", e),
    };
  }
}

export async function fetchSabretoothSentinelCmd230v(): Promise<SentinelCmd230vResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/cmd-230v");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel cmd-230v yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `cmd-230v HTTP ${res.status}` };
    }
    const data = (await res.json()) as { cmd_230v?: string };
    if (data.cmd_230v !== "ON" && data.cmd_230v !== "OFF") {
      return { ok: false, error: "invalid cmd_230v payload" };
    }
    return { ok: true, cmd_230v: data.cmd_230v };
  } catch (e) {
    return {
      ok: false,
      error: failText("cmd-230v", e),
    };
  }
}

export async function fetchSabretoothSentinelD1(): Promise<SentinelD1Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d1");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d1 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d1 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d1?: string };
    if (data.d1 !== "ON" && data.d1 !== "OFF") {
      return { ok: false, error: "invalid d1 payload" };
    }
    return { ok: true, d1: data.d1 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d1", e),
    };
  }
}

export async function fetchSabretoothSentinelD2(): Promise<SentinelD2Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d2");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d2 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d2 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d2?: string };
    if (data.d2 !== "ON" && data.d2 !== "OFF") {
      return { ok: false, error: "invalid d2 payload" };
    }
    return { ok: true, d2: data.d2 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d2", e),
    };
  }
}

export async function fetchSabretoothSentinelD3(): Promise<SentinelD3Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d3");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d3 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d3 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d3?: string };
    if (data.d3 !== "ON" && data.d3 !== "OFF") {
      return { ok: false, error: "invalid d3 payload" };
    }
    return { ok: true, d3: data.d3 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d3", e),
    };
  }
}

export async function fetchSabretoothSentinelD4(): Promise<SentinelD4Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d4");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d4 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d4 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d4?: string };
    if (data.d4 !== "ON" && data.d4 !== "OFF") {
      return { ok: false, error: "invalid d4 payload" };
    }
    return { ok: true, d4: data.d4 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d4", e),
    };
  }
}

export async function fetchSabretoothSentinelD5(): Promise<SentinelD5Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d5");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d5 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d5 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d5?: string };
    if (data.d5 !== "ON" && data.d5 !== "OFF") {
      return { ok: false, error: "invalid d5 payload" };
    }
    return { ok: true, d5: data.d5 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d5", e),
    };
  }
}

export async function fetchSabretoothSentinelD6(): Promise<SentinelD6Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d6");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d6 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d6 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d6?: string };
    if (data.d6 !== "ON" && data.d6 !== "OFF") {
      return { ok: false, error: "invalid d6 payload" };
    }
    return { ok: true, d6: data.d6 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d6", e),
    };
  }
}

export async function fetchSabretoothSentinelD7(): Promise<SentinelD7Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d7");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d7 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d7 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d7?: string };
    if (data.d7 !== "ON" && data.d7 !== "OFF") {
      return { ok: false, error: "invalid d7 payload" };
    }
    return { ok: true, d7: data.d7 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d7", e),
    };
  }
}

export async function fetchSabretoothSentinelD8(): Promise<SentinelD8Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d8");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d8 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d8 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d8?: string };
    if (data.d8 !== "ON" && data.d8 !== "OFF") {
      return { ok: false, error: "invalid d8 payload" };
    }
    return { ok: true, d8: data.d8 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d8", e),
    };
  }
}

export async function fetchSabretoothSentinelD9(): Promise<SentinelD9Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/d9");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel d9 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `d9 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { d9?: string };
    if (data.d9 !== "ON" && data.d9 !== "OFF") {
      return { ok: false, error: "invalid d9 payload" };
    }
    return { ok: true, d9: data.d9 };
  } catch (e) {
    return {
      ok: false,
      error: failText("d9", e),
    };
  }
}

export async function fetchSabretoothSentinelKb(): Promise<SentinelKbResult> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/kb");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel kb yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `kb HTTP ${res.status}` };
    }
    const data = (await res.json()) as { kb?: string };
    if (data.kb !== "ON" && data.kb !== "OFF") {
      return { ok: false, error: "invalid kb payload" };
    }
    return { ok: true, kb: data.kb };
  } catch (e) {
    return {
      ok: false,
      error: failText("kb", e),
    };
  }
}

export async function fetchSabretoothSentinelK1(): Promise<SentinelK1Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k1");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k1 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k1 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k1?: string };
    if (data.k1 !== "ON" && data.k1 !== "OFF") {
      return { ok: false, error: "invalid k1 payload" };
    }
    return { ok: true, k1: data.k1 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k1", e),
    };
  }
}

export async function fetchSabretoothSentinelK2(): Promise<SentinelK2Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k2");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k2 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k2 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k2?: string };
    if (data.k2 !== "ON" && data.k2 !== "OFF") {
      return { ok: false, error: "invalid k2 payload" };
    }
    return { ok: true, k2: data.k2 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k2", e),
    };
  }
}

export async function fetchSabretoothSentinelK3(): Promise<SentinelK3Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k3");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k3 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k3 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k3?: string };
    if (data.k3 !== "ON" && data.k3 !== "OFF") {
      return { ok: false, error: "invalid k3 payload" };
    }
    return { ok: true, k3: data.k3 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k3", e),
    };
  }
}

export async function fetchSabretoothSentinelK4(): Promise<SentinelK4Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k4");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k4 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k4 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k4?: string };
    if (data.k4 !== "ON" && data.k4 !== "OFF") {
      return { ok: false, error: "invalid k4 payload" };
    }
    return { ok: true, k4: data.k4 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k4", e),
    };
  }
}

export async function fetchSabretoothSentinelK5(): Promise<SentinelK5Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k5");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k5 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k5 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k5?: string };
    if (data.k5 !== "ON" && data.k5 !== "OFF") {
      return { ok: false, error: "invalid k5 payload" };
    }
    return { ok: true, k5: data.k5 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k5", e),
    };
  }
}

export async function fetchSabretoothSentinelK6(): Promise<SentinelK6Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k6");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k6 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k6 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k6?: string };
    if (data.k6 !== "ON" && data.k6 !== "OFF") {
      return { ok: false, error: "invalid k6 payload" };
    }
    return { ok: true, k6: data.k6 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k6", e),
    };
  }
}

export async function fetchSabretoothSentinelK7(): Promise<SentinelK7Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k7");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k7 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k7 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k7?: string };
    if (data.k7 !== "ON" && data.k7 !== "OFF") {
      return { ok: false, error: "invalid k7 payload" };
    }
    return { ok: true, k7: data.k7 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k7", e),
    };
  }
}

export async function fetchSabretoothSentinelK8(): Promise<SentinelK8Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k8");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k8 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k8 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k8?: string };
    if (data.k8 !== "ON" && data.k8 !== "OFF") {
      return { ok: false, error: "invalid k8 payload" };
    }
    return { ok: true, k8: data.k8 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k8", e),
    };
  }
}

export async function fetchSabretoothSentinelK9(): Promise<SentinelK9Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/k9");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel k9 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `k9 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { k9?: string };
    if (data.k9 !== "ON" && data.k9 !== "OFF") {
      return { ok: false, error: "invalid k9 payload" };
    }
    return { ok: true, k9: data.k9 };
  } catch (e) {
    return {
      ok: false,
      error: failText("k9", e),
    };
  }
}

export async function fetchSabretoothSentinelId1(): Promise<SentinelId1Result> {
  try {
    const res = await bearerFetch("/telemetry/sabretooth/sentinel/id1");
    if (res.status === 503) {
      return { ok: false, error: "no sentinel id1 yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `id1 HTTP ${res.status}` };
    }
    const data = (await res.json()) as { id1?: string };
    if (data.id1 !== "ON" && data.id1 !== "OFF") {
      return { ok: false, error: "invalid id1 payload" };
    }
    return { ok: true, id1: data.id1 };
  } catch (e) {
    return {
      ok: false,
      error: failText("id1", e),
    };
  }
}

export async function fetchApocalypseStatus(): Promise<ApocalypseStatusResult> {
  try {
    const res = await bearerFetch("/telemetry/apocalypse/status");
    if (res.status === 503) {
      return { ok: false, error: "no apocalypse status yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `apocalypse status HTTP ${res.status}` };
    }
    const data = (await res.json()) as { status?: string };
    if (data.status !== "online" && data.status !== "offline") {
      return { ok: false, error: "invalid apocalypse status payload" };
    }
    return { ok: true, status: data.status };
  } catch (e) {
    return {
      ok: false,
      error: failText("apocalypse status", e),
    };
  }
}

export async function fetchMystiqueVoltage(): Promise<VoltageResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/voltage");
    if (res.status === 503) {
      return { ok: false, error: "no voltage_v yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "voltage_v") };
    }
    if (!res.ok) {
      return { ok: false, error: `mystique voltage HTTP ${res.status}` };
    }
    const data = (await res.json()) as { voltage_v?: unknown };
    if (typeof data.voltage_v !== "number" || !Number.isFinite(data.voltage_v)) {
      return { ok: false, error: "invalid mystique voltage payload" };
    }
    return { ok: true, voltage_v: data.voltage_v };
  } catch (e) {
    return {
      ok: false,
      error: failText("mystique voltage", e),
    };
  }
}

export async function fetchMystiqueCurrent(): Promise<CurrentResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/current");
    if (res.status === 503) {
      return { ok: false, error: "no current_a yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "current_a") };
    }
    if (!res.ok) {
      return { ok: false, error: `mystique current HTTP ${res.status}` };
    }
    const data = (await res.json()) as { current_a?: unknown };
    if (typeof data.current_a !== "number" || !Number.isFinite(data.current_a)) {
      return { ok: false, error: "invalid mystique current payload" };
    }
    return { ok: true, current_a: data.current_a };
  } catch (e) {
    return {
      ok: false,
      error: failText("mystique current", e),
    };
  }
}

export async function fetchMystiqueFrequency(): Promise<FrequencyResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/frequency");
    if (res.status === 503) {
      return { ok: false, error: "no frequency_hz yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "frequency_hz") };
    }
    if (!res.ok) {
      return { ok: false, error: `mystique frequency HTTP ${res.status}` };
    }
    const data = (await res.json()) as { frequency_hz?: unknown };
    if (typeof data.frequency_hz !== "number" || !Number.isFinite(data.frequency_hz)) {
      return { ok: false, error: "invalid mystique frequency payload" };
    }
    return { ok: true, frequency_hz: data.frequency_hz };
  } catch (e) {
    return {
      ok: false,
      error: failText("mystique frequency", e),
    };
  }
}

export async function fetchMystiqueEnergy(): Promise<EnergyResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/energy");
    if (res.status === 503) {
      return { ok: false, error: "no energy_wh yet (FastAPI 503)" };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (res.status === 504) {
      return { ok: false, stale: true, error: await staleText(res, "energy_wh") };
    }
    if (!res.ok) {
      return { ok: false, error: `mystique energy HTTP ${res.status}` };
    }
    const data = (await res.json()) as { energy_kwh?: unknown; energy_wh?: unknown };
    if (
      typeof data.energy_kwh !== "number" ||
      !Number.isFinite(data.energy_kwh) ||
      typeof data.energy_wh !== "number" ||
      !Number.isFinite(data.energy_wh)
    ) {
      return { ok: false, error: "invalid mystique energy payload" };
    }
    return { ok: true, energy_kwh: data.energy_kwh, energy_wh: data.energy_wh };
  } catch (e) {
    return {
      ok: false,
      error: failText("mystique energy", e),
    };
  }
}

export async function fetchMystiqueEnergyToday(): Promise<EnergyTodayResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/energy/today");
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
      return { ok: false, error: `mystique energy today HTTP ${res.status}` };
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
      error: failText("mystique energy today", e),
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
  try {
    const res = await bearerFetch("/telemetry/mystique/energy/bill-check");
    if (res.status === 503) {
      const detail = (await res.json().catch(() => ({}))) as { detail?: string };
      const d =
        typeof detail.detail === "string" ? detail.detail : "no bills yet";
      return { ok: false, error: `${d} (FastAPI 503)` };
    }
    if (res.status === 401) {
      return { ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" };
    }
    if (!res.ok) {
      return { ok: false, error: `bill-check HTTP ${res.status}` };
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
    return { ok: false, error: failText("bill-check", e) };
  }
}

export type IngestHealthResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number };

/** v0.83: GET /telemetry/mystique/ingest — display-only health line. */
export async function fetchMystiqueIngest(): Promise<IngestHealthResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/ingest");
    if (res.status === 401) {
      return { ok: false, error: "health unavailable", status: 401 };
    }
    if (!res.ok) {
      return { ok: false, error: "health unavailable", status: res.status };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== "object" || typeof data.uptime_s !== "number") {
      return { ok: false, error: "health unavailable" };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "health unavailable", status: 0 };
  }
}


export type EnergyDaysResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number };

/** v0.86: GET /telemetry/mystique/energy/days?days=7 — display-only week bars. */
export async function fetchMystiqueEnergyDays(): Promise<EnergyDaysResult> {
  try {
    const res = await bearerFetch("/telemetry/mystique/energy/days?days=7");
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
 * power_ok only on a 200 from /power (504 link/TTL 12 s → false: never warn on stale data).
 * S = V·I fallback needs /voltage and /current both 200. Any failure → that part false.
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

async function numField(res: Response, key: string): Promise<number | null> {
  if (res.status !== 200) return null;
  try {
    const b = (await res.json()) as Record<string, unknown>;
    const v = b ? b[key] : null;
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

export async function fetchNearLimitInput(): Promise<NearLimitInput> {
  const none: NearLimitInput = {
    power_ok: false, now_w: null, samples: [], v_ok: false, voltage_v: null, i_ok: false, current_a: null,
  };
  try {
    const [pw, hist, vol, cur] = await Promise.all([
      bearerFetch("/telemetry/mystique/power"),
      bearerFetch("/telemetry/mystique/power/history"),
      bearerFetch("/telemetry/mystique/voltage"),
      bearerFetch("/telemetry/mystique/current"),
    ]);
    const p = await numField(pw, "power_w");
    let now_w: number | null = null;
    let samples: [number, number][] = [];
    if (hist.status === 200) {
      const h = (await hist.json()) as { now_w?: unknown; samples?: unknown };
      now_w = typeof h.now_w === "number" && Number.isFinite(h.now_w) ? h.now_w : null;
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
    const v = await numField(vol, "voltage_v");
    const i = await numField(cur, "current_a");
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
 * 404 (API older than 0.102.0) → the 12 calls, remembered for 60 s, then the batch is probed again;
 * any other code X → as if all 12 calls had answered X. Network / bad JSON → unavailable.
 */
export const INPUTS_BATCH_PATH = "/telemetry/sabretooth/sentinel/inputs";
export const INPUTS_BATCH_404_MEMO_MS = 60_000;
let inputsBatchMissingUntil = 0;

export function inputsFromBatch(code: number, body: unknown): SentinelInputsResult | "fallback" {
  if (code === 401) return { ok: false, error: "inputs unavailable" };
  if (code === 404) return "fallback";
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
  if (Date.now() < inputsBatchMissingUntil) return fetchSentinelInputsFanout();
  try {
    const res = await bearerFetch(INPUTS_BATCH_PATH);
    const body = res.status === 200 ? await res.json() : null;
    const out = inputsFromBatch(res.status, body);
    if (out !== "fallback") return out;
  } catch {
    return { ok: false, error: "inputs unavailable" };
  }
  inputsBatchMissingUntil = Date.now() + INPUTS_BATCH_404_MEMO_MS;
  return fetchSentinelInputsFanout();
}

/** v0.93 path, kept verbatim as the v1.07 fallback for APIs older than 0.102.0 (batch 404). */
async function fetchSentinelInputsFanout(): Promise<SentinelInputsResult> {
  try {
    const [st, ...ls] = await Promise.all([
      bearerFetch("/telemetry/sabretooth/status"),
      ...INPUT_LEAVES.map((n) => bearerFetch(`/telemetry/sabretooth/sentinel/${n}`)),
    ]);
    if (st.status === 401 || ls.some((r) => r.status === 401)) {
      return { ok: false, error: "inputs unavailable" };
    }
    let status: "online" | "offline" | null = null;
    if (st.status === 200) {
      const b = (await st.json()) as { status?: unknown };
      if (b.status === "online" || b.status === "offline") status = b.status;
    }
    const leaves: Record<string, "ON" | "OFF" | null> = {};
    const link_down: string[] = [];
    for (let i = 0; i < INPUT_LEAVES.length; i++) {
      const n = INPUT_LEAVES[i];
      const r = ls[i];
      leaves[n] = null;
      if (r.status === 504) {
        link_down.push(n);
      } else if (r.status === 200) {
        const b = (await r.json()) as Record<string, unknown>;
        const v = b ? b[n] : null;
        leaves[n] = v === "ON" || v === "OFF" ? v : null;
      }
    }
    return { ok: true, status, status_link_down: st.status === 504, leaves, link_down };
  } catch {
    return { ok: false, error: "inputs unavailable" };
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
