import { httpText } from "@/lib/errtext.mjs";
import { parseDailyDays } from "@/lib/energy-daily.mjs";
import { fetchEnergyDaily } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** v1.105: server proxy for the read-only daily energy card (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * Only days is read. Absent days defaults to 31. A repeated or invalid value is 400 and never reaches Magneto.
 * Any other query parameter is ignored and never forwarded: the upstream URL is rebuilt from the validated integer. */
export async function GET(request: Request) {
  let days: number | null = null;
  try {
    days = parseDailyDays(new URL(request.url).searchParams.getAll("days"));
  } catch {
    days = null;
  }
  if (days == null) {
    return Response.json({ ok: false, code: 400, error: httpText("energy daily", 400) }, { status: 400, headers: NO_STORE });
  }
  const result = await fetchEnergyDaily(days);
  return Response.json(result, { headers: NO_STORE });
}
