"use client";

// v0.52: auto-refresh. Re-renders the server page (router.refresh) on a timer so the v0.51
// stale ages and colours stay current. The API token stays in the server-only lib/magneto.ts:
// the browser only asks this Next server for a fresh render, never the FastAPI directly.
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

const AUTO_REFRESH_MS = 12_000;

export default function AutoRefresh() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    // One render at a time: while a refresh is in flight no timer is armed. The next one is
    // scheduled AUTO_REFRESH_MS after the previous render finished (setTimeout chain).
    if (isPending) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (!document.hidden) {
        // v0.83: Benje — Refresh also fetches ingest (client line listens)
        window.dispatchEvent(new Event("magneto-refresh"));
        startTransition(() => router.refresh());
      }
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (!document.hidden) tick(); // back in view: refresh now, then the chain resumes
    };
    if (!document.hidden) timer = setTimeout(tick, AUTO_REFRESH_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isPending, router]);

  return null;
}
