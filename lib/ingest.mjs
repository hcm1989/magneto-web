/** v0.83 — pure ingest-health line model (web + shared with check-ingest). */

export const INGEST_POLL_MS = 30_000;
export const LIVE_STALE_S = 30;
export const UPTIME_CAP_DAYS = 9999;
export const C_AMBER = "#f0d78c";
export const C_MUTED = "#9ca3af";
export const UNAVAILABLE = "health unavailable";

/** @typedef {{ text: string, amber: boolean }} Token */
/** @typedef {{ ok: true, tokens: Token[], plain: string } | { ok: false, plain: string, tokens: Token[] }} LineModel */

/**
 * Floor seconds so text and amber agree (30.4 → "live 30 s", no amber).
 * @param {number|null|undefined} age
 * @returns {Token}
 */
export function formatLiveAge(age) {
  if (age == null || typeof age !== "number" || !Number.isFinite(age)) {
    return { text: "live —", amber: false };
  }
  const a = Math.max(0, age);
  if (a < 60) {
    const sec = Math.floor(a);
    return { text: `live ${sec} s`, amber: sec > LIVE_STALE_S };
  }
  const mins = Math.floor(a / 60);
  return { text: `live ${mins} m`, amber: true }; // ≥60 s ⇒ stale vs 30 s TTL
}

/**
 * @param {Record<string, unknown>|null|undefined} rejects
 * @returns {Token}
 */
export function formatRejects(rejects) {
  let n = 0;
  if (rejects && typeof rejects === "object") {
    for (const v of Object.values(rejects)) {
      if (typeof v === "number" && Number.isFinite(v)) n += Math.max(0, Math.floor(v));
    }
  }
  return { text: `rejects ${n}`, amber: n > 0 };
}

/**
 * @param {unknown} episodes
 * @returns {Token}
 */
export function formatHolds(episodes) {
  const n =
    typeof episodes === "number" && Number.isFinite(episodes)
      ? Math.max(0, Math.floor(episodes))
      : 0;
  return { text: `holds ${n}`, amber: n > 0 };
}

/**
 * @param {unknown} count
 * @returns {Token}
 */
export function formatRebases(count) {
  const n =
    typeof count === "number" && Number.isFinite(count)
      ? Math.max(0, Math.floor(count))
      : 0;
  return { text: `rebases ${n}`, amber: n > 0 };
}

/**
 * Cap absurd uptime: above 9999 d → "up —".
 * @param {unknown} uptimeS
 * @returns {Token}
 */
export function formatUptime(uptimeS) {
  const s =
    typeof uptimeS === "number" && Number.isFinite(uptimeS) ? Math.max(0, uptimeS) : 0;
  const daysTotal = Math.floor(s / 86400);
  if (daysTotal > UPTIME_CAP_DAYS) {
    return { text: "up —", amber: false };
  }
  if (s < 3600) {
    return { text: `up ${Math.floor(s / 60)} m`, amber: false };
  }
  const days = daysTotal;
  const hours = Math.floor((s % 86400) / 3600);
  if (days > 0) {
    if (hours > 0) return { text: `up ${days} d ${hours} h`, amber: false };
    return { text: `up ${days} d`, amber: false };
  }
  return { text: `up ${hours} h`, amber: false };
}

/**
 * Build display model from API body, or unavailable.
 * @param {Record<string, unknown>|null|undefined} body
 * @param {{ unavailable?: boolean }} [opts]
 * @returns {LineModel}
 */
export function buildIngestLine(body, opts = {}) {
  if (opts.unavailable || body == null || typeof body !== "object") {
    return {
      ok: false,
      plain: UNAVAILABLE,
      tokens: [{ text: UNAVAILABLE, amber: false }],
    };
  }
  const ages = body.live_age_s && typeof body.live_age_s === "object" ? body.live_age_s : {};
  const energyAge = /** @type {Record<string, unknown>} */ (ages).energy_wh;
  const ageNum =
    typeof energyAge === "number" && Number.isFinite(energyAge) ? energyAge : null;

  const coarse =
    body.coarse_hold && typeof body.coarse_hold === "object" ? body.coarse_hold : {};
  const reb =
    body.rebaseline && typeof body.rebaseline === "object" ? body.rebaseline : {};

  const tokens = [
    formatLiveAge(ageNum),
    formatRejects(/** @type {Record<string, unknown>} */ (body.nonfinite_rejects)),
    formatHolds(/** @type {Record<string, unknown>} */ (coarse).episodes),
    formatRebases(/** @type {Record<string, unknown>} */ (reb).count),
    formatUptime(body.uptime_s),
  ];
  return {
    ok: true,
    tokens,
    plain: tokens.map((t) => t.text).join(" · "),
  };
}

/**
 * Monotonic gate: only the latest start() may apply().
 * Used to ignore stale in-flight responses.
 */
export function createApplyGate() {
  let seq = 0;
  return {
    /** @returns {number} */
    start() {
      seq += 1;
      return seq;
    },
    /**
     * @param {number} id
     * @returns {boolean}
     */
    isCurrent(id) {
      return id === seq;
    },
  };
}

/**
 * 30 s setTimeout chain (no 12 s coupling). Testable with fake timers.
 * @param {{
 *   fetchFn: () => Promise<void>,
 *   intervalMs?: number,
 *   isHidden?: () => boolean,
 *   setTimeoutFn?: typeof setTimeout,
 *   clearTimeoutFn?: typeof clearTimeout,
 * }} opts
 */
export function createIngestPoller(opts) {
  const intervalMs = opts.intervalMs ?? INGEST_POLL_MS;
  const isHidden = opts.isHidden ?? (() => false);
  const setTimeoutFn = opts.setTimeoutFn ?? setTimeout;
  const clearTimeoutFn = opts.clearTimeoutFn ?? clearTimeout;
  let timer = /** @type {ReturnType<typeof setTimeout>|undefined} */ (undefined);
  let stopped = false;

  const schedule = () => {
    clearTimeoutFn(timer);
    if (stopped || isHidden()) return;
    timer = setTimeoutFn(async () => {
      if (stopped || isHidden()) return;
      await opts.fetchFn();
      schedule();
    }, intervalMs);
  };

  return {
    /** Initial fetch at t=0, then schedule next. */
    async start() {
      if (stopped) return;
      await opts.fetchFn();
      schedule();
    },
    schedule,
    stop() {
      stopped = true;
      clearTimeoutFn(timer);
    },
  };
}
