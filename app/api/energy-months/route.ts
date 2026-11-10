import { httpText } from "@/lib/errtext.mjs";
import { fetchMystiqueEnergyMonths } from "@/lib/magneto";
import { parseMonths } from "@/lib/energy-months.mjs";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * v1.65: server proxy so the browser never sees MAGNETO_API_TOKEN.
 * months defaults to 12. The frozen rule /^(?:[1-9]|1[0-3])$/ lives in parseMonths.
 * A repeated param, or any other shape, is a 400 and never reaches Magneto.
 */
export async function GET(request: Request) {
  let n: number | null = null;
  try {
    const values = new URL(request.url).searchParams.getAll("months");
    n = parseMonths(values);
  } catch {
    n = null;
  }
  if (n == null) {
    return Response.json(
      { ok: false, error: httpText("energy months", 400) },
      { status: 400, headers: NO_STORE },
    );
  }
  const result = await fetchMystiqueEnergyMonths(n);
  return Response.json(result, { headers: NO_STORE });
}
