import { fetchOfflineStatus } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v0.87 server proxy for the offline banner (token stays server-side). */
export async function GET() {
  const result = await fetchOfflineStatus();
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
