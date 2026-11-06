import { parseDaysParam } from "@/lib/days.mjs";
import { fetchMystiqueEnergyCost } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Server proxy so the browser never sees MAGNETO_API_TOKEN.
 * `days` is the days-strip allowlist: none (= 7), "7" or "31". A repeated param, or any
 * other value, is a 400 and never reaches Magneto.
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
      { ok: false, error: "energy cost unavailable", status: 400 },
      { status: 400, headers: NO_STORE },
    );
  }
  const result = await fetchMystiqueEnergyCost(days);
  return Response.json(result, { headers: NO_STORE });
}
