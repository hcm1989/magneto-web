import { parseDaysParam } from "@/lib/days.mjs";
import { fetchMystiqueEnergyDays } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Server proxy so the browser never sees MAGNETO_API_TOKEN.
 * v1.39: `days` is an allowlist — none (= 7), "7" or "31". Anything else (or a repeated param)
 * is a 400 and never reaches the API.
 */
export async function GET(request: Request) {
  let days: 7 | 31 | null = null;
  try {
    const values = new URL(request.url).searchParams.getAll("days");
    days = values.length > 1 ? null : parseDaysParam(values.length ? values[0] : null);
  } catch {
    days = null;
  }
  if (days == null) {
    return Response.json(
      { ok: false, error: "days unavailable", status: 400 },
      { status: 400, headers: NO_STORE },
    );
  }
  const result = await fetchMystiqueEnergyDays(days);
  return Response.json(result, { headers: NO_STORE });
}
