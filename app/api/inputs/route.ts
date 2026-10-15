import { fetchSentinelInputs } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v0.93: server proxy for the read-only Sentinel inputs line (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchSentinelInputs();
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
