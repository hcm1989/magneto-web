import { parseWindowS } from "@/lib/continuity.mjs";
import { httpText } from "@/lib/errtext.mjs";
import { fetchMystiqueContinuity } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * v1.59: server proxy so the browser never sees MAGNETO_API_TOKEN.
 * window_s defaults to 3600. A repeated param, or any value outside 60..3600, is a 400
 * and never reaches Magneto (F10).
 */
export async function GET(request: Request) {
  let windowS: number | null = null;
  try {
    const values = new URL(request.url).searchParams.getAll("window_s");
    windowS = parseWindowS(values);
  } catch {
    windowS = null;
  }
  if (windowS == null) {
    return Response.json(
      { ok: false, error: httpText("continuity", 400) },
      { status: 400, headers: NO_STORE },
    );
  }
  const result = await fetchMystiqueContinuity(windowS);
  return Response.json(result, { headers: NO_STORE });
}
