import { httpText } from "@/lib/errtext.mjs";
import { fetchMystiqueEnergyWeeks } from "@/lib/magneto";
import { parseWeeks } from "@/lib/energy-weeks.mjs";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * v1.96: server proxy so the browser never sees MAGNETO_API_TOKEN.
 * weeks defaults to 8. The canonical rule /^(?:[1-9]|[1-4][0-9]|5[0-7])$/ lives in parseWeeks.
 * A repeated param, or any other shape, is a 400 and never reaches Magneto. Any other parameter is ignored and
 * never forwarded: the upstream URL is rebuilt from the validated integer.
 */
export async function GET(request: Request) {
  let n: number | null = null;
  try {
    n = parseWeeks(new URL(request.url).searchParams.getAll("weeks"));
  } catch {
    n = null;
  }
  if (n == null) {
    return Response.json({ ok: false, error: httpText("energy weeks", 400) }, { status: 400, headers: NO_STORE });
  }
  const result = await fetchMystiqueEnergyWeeks(n);
  return Response.json(result, { headers: NO_STORE });
}
