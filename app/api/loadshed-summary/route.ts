import { fetchLoadshedSummary } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.01: server proxy for the read-only load-shed dry-run summary line (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchLoadshedSummary();
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
