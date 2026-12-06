import { httpText } from "@/lib/errtext.mjs";
import { validateRange } from "@/lib/energy-window.mjs";
import { fetchEnergyWindow } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** v1.90: server proxy for the read-only energy-window card (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * Only start and end are read. A missing, repeated, or invalid value is 400 and never reaches Magneto.
 * Any other query parameter is ignored and never forwarded: the upstream URL is rebuilt from the two validated strings. */
export async function GET(request: Request) {
  let start: string | null = null;
  let end: string | null = null;
  try {
    const params = new URL(request.url).searchParams;
    const starts = params.getAll("start");
    const ends = params.getAll("end");
    if (starts.length === 1 && ends.length === 1) {
      const v = validateRange(starts[0], ends[0]);
      if (v.ok) {
        start = v.start;
        end = v.end;
      }
    }
  } catch {
    start = null;
    end = null;
  }
  if (start == null || end == null) {
    return Response.json({ ok: false, error: httpText("energy window", 400) }, { status: 400, headers: NO_STORE });
  }
  const result = await fetchEnergyWindow(start, end);
  return Response.json(result, { headers: NO_STORE });
}
