import { fetchLeavesAge } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.51: server proxy for the read-only leaf-age card's own 30 s chain (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchLeavesAge();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
