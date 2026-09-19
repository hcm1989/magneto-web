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

export async function fetchMystiquePower(): Promise<PowerResult> {
  const t = token();
  if (!t) {
    return { ok: false, error: "MAGNETO_API_TOKEN is not set" };
  }
  try {
    const res = await fetch(`${baseUrl()}/telemetry/mystique/power`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${t}` },
    });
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
