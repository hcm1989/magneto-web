/**
 * Server-only Magneto FastAPI client.
 * Architecture: asteroid-m@ceabf2b — browser → this Next.js server → FastAPI only.
 * Never import this module from Client Components.
 */

export type HealthResult =
  | { ok: true; status: string }
  | { ok: false; error: string };

export type PowerResult =
  | { ok: true; power_w: number }
  | { ok: false; error: string };

export type SabretoothStatusResult =
  | { ok: true; status: "online" | "offline" }
  | { ok: false; error: string };

export type SabretoothDhtResult =
  | { ok: true; temperature_c: number; humidity_pct: number }
  | { ok: false; error: string };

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

export type ApocalypseStatusResult =
  | { ok: true; status: "online" | "offline" }
  | { ok: false; error: string };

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

export async function fetchHealth(): Promise<HealthResult> {
  try {
    const res = await fetch(`${baseUrl()}/health`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, error: `health HTTP ${res.status}` };
    }
    const data = (await res.json()) as { status?: string };
    return { ok: true, status: data.status ?? "ok" };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "health fetch failed",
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
      error: e instanceof Error ? e.message : "power fetch failed",
    };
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
      error: e instanceof Error ? e.message : "status fetch failed",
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
      error: e instanceof Error ? e.message : "dht fetch failed",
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
      error: e instanceof Error ? e.message : "door fetch failed",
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
      error: e instanceof Error ? e.message : "manual fetch failed",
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
      error: e instanceof Error ? e.message : "auto fetch failed",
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
      error: e instanceof Error ? e.message : "cmd-230v fetch failed",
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
      error: e instanceof Error ? e.message : "apocalypse status fetch failed",
    };
  }
}
