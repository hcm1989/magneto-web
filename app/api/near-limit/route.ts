import { fetchNearLimitInput } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v0.92: server proxy for the near-limit 10 s chain (token stays server-side; last 90 s of history). */
export async function GET() {
  const result = await fetchNearLimitInput();
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
