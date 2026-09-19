import { fetchHealth, fetchMystiquePower } from "@/lib/magneto";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [health, power] = await Promise.all([
    fetchHealth(),
    fetchMystiquePower(),
  ]);

  return (
    <main style={{ maxWidth: 520, margin: "0 auto", padding: "3rem 1.25rem" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "0.35rem" }}>
        Magneto — v0.12 hello
      </h1>
      <p style={{ opacity: 0.7, marginTop: 0, marginBottom: "2rem", fontSize: "0.95rem" }}>
        Next.js → FastAPI only (cite asteroid-m@ceabf2b · magneto-api@1358c73)
      </p>

      <section
        style={{
          border: "1px solid #2a3540",
          borderRadius: 12,
          padding: "1.25rem 1.35rem",
          marginBottom: "1rem",
          background: "#161d24",
        }}
      >
        <h2 style={{ fontSize: "0.85rem", opacity: 0.65, margin: "0 0 0.5rem", fontWeight: 500 }}>
          FastAPI /health
        </h2>
        {health.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem", color: "#6ee7a8" }}>
            {health.status}
          </p>
        ) : (
          <p style={{ margin: 0, color: "#f0a8a8" }}>{health.error}</p>
        )}
      </section>

      <section
        style={{
          border: "1px solid #2a3540",
          borderRadius: 12,
          padding: "1.25rem 1.35rem",
          background: "#161d24",
        }}
      >
        <h2 style={{ fontSize: "0.85rem", opacity: 0.65, margin: "0 0 0.5rem", fontWeight: 500 }}>
          Mystique power
        </h2>
        {power.ok ? (
          <p style={{ margin: 0, fontSize: "1.35rem" }}>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{power.power_w}</span>
            <span style={{ opacity: 0.65, fontSize: "1rem", marginLeft: 6 }}>W</span>
          </p>
        ) : (
          <p style={{ margin: 0, color: "#f0a8a8" }}>{power.error}</p>
        )}
      </section>
    </main>
  );
}
