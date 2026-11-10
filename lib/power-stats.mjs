/**
 * v1.62 — read-only Mystique power_w sample stats (magneto-api 0.116.0
 * GET /telemetry/mystique/power/stats). Schema 1 only. No MQTT. No writes.
 * The card shows the API's numbers. It does not recompute them.
 */
import { TOKEN_UNSET, httpText, isTimeout, isTokenUnset } from "./errtext.mjs";

/** Own setTimeout chain. Same period as continuity, not the 12 s page tick. */
export const POWER_STATS_POLL_MS = 30_000;
/** Monotonic age after which an accepted snapshot is marked old. Two poll periods. */
export const POWER_STATS_FRESH_MS = 60_000;
export const LABEL = "power stats";
export const E_SCHEMA = "power stats: unsupported schema";
export const E_BAD = "power stats unavailable (bad payload)";
export const E_TIMEOUT = "power stats timeout";
export const E_UNREACH = "power stats unreachable";
export const TITLE = "Mystique power stats \u00b7 read-only";
export const CAPTION =
  "Sample stats of received power_w readings in watts, not energy (kWh) and not time-weighted. " +
  "May include readings restored after an API restart; the origin of the latest reading is not known.";
export const TOPIC_FRESH = "Topic receive fresh at API snapshot";
export const TOPIC_STALE = "Topic receive not fresh at API snapshot";
export const STALE_NOTE = "snapshot older than 60 s (monotonic, this browser)";
export const REFRESHING = "refreshing\u2026";
export const WINDOWS = [900, 3600];

const DOT = " \u00b7 ";
const MINUS = "\u2212";
const EM = "\u2014";
const LINK_ARROW = "\u21c4";

function fin(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function obj(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function intIn(v, lo, hi) {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/**
 * Server and client catch. Same order as continuity: timeout, then bad payload when a
 * response had arrived, then the missing-token text, then unreachable. Never the thrown message.
 */
export function catchPowerStats(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/**
 * Non-2xx map. 401 is UNAUTH via httpText. No stale flag (the route has no 504).
 * The one empty-history 503 detail becomes the cockpit waiting string. Any other 503 is generic.
 */
export function mapPowerStatsHttp(status, detail) {
  if (status === 503 && detail === "no power_w history yet") {
    return { ok: false, error: "no power_w history yet (FastAPI 503)" };
  }
  return { ok: false, error: httpText(LABEL, status) };
}

/**
 * window_s query for the proxy. Missing means 3600. A repeated value, a non-integer,
 * or anything outside 60..3600 is null: the proxy answers 400 and does not call Magneto.
 * Copied from lib/continuity.mjs parseWindowS.
 */
export function parseWindowS(values) {
  if (!Array.isArray(values) || values.length > 1) return null;
  if (values.length === 0) return 3600;
  const raw = values[0];
  if (typeof raw !== "string" || !/^[0-9]+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 60 || n > 3600) return null;
  return n;
}

function bad() {
  return { ok: false, error: E_BAD };
}

/**
 * API body → view, or a fixed error. schema_version other than 1 yields E_SCHEMA and no numbers.
 * `requestedWindowS` is the window the proxy asked for; the body must echo it.
 * Extra fields are ignored. Failure of a type or invariant is a bad payload.
 */
export function normalizePowerStats(body, requestedWindowS) {
  if (!obj(body)) return bad();
  if (body.schema_version !== 1) return { ok: false, error: E_SCHEMA };
  if (typeof body.source !== "string" || typeof body.topic !== "string" || typeof body.as_of !== "string") return bad();
  if (!fin(body.as_of_t)) return bad();
  if (!intIn(body.window_s, 60, 3600)) return bad();
  if (body.window_s !== requestedWindowS) return bad();
  if (!(typeof body.samples === "number" && Number.isInteger(body.samples) && body.samples >= 1)) return bad();
  const cov = body.coverage;
  const w = body.w;
  const last = body.last;
  const mqtt = body.api_mqtt;
  const pers = body.persistence;
  if (!obj(cov) || !obj(w) || !obj(last) || !obj(mqtt) || !obj(pers)) return bad();
  if (!fin(cov.first_t) || !fin(cov.last_t) || !fin(cov.span_s)) return bad();
  if (cov.first_t > cov.last_t) return bad();
  const gap = cov.largest_gap_s;
  if (body.samples === 1) {
    if (gap !== null) return bad();
  } else if (!fin(gap)) return bad();
  if (!fin(w.min) || !fin(w.min_t) || !fin(w.max) || !fin(w.max_t)) return bad();
  if (!fin(w.mean) || !fin(w.median) || !fin(w.p95)) return bad();
  if (!(w.min <= w.median && w.median <= w.max)) return bad();
  if (!(w.min <= w.mean && w.mean <= w.max)) return bad();
  if (!(w.min <= w.p95 && w.p95 <= w.max)) return bad();
  if (!fin(last.w) || !fin(last.t) || !fin(last.age_s) || typeof last.live !== "boolean") return bad();
  if (mqtt.link !== "up" && mqtt.link !== "down") return bad();
  if (mqtt.link === "up") {
    if (mqtt.down_for_s !== null) return bad();
  } else if (!fin(mqtt.down_for_s)) return bad();
  if (typeof pers.ring_persist_capable !== "boolean") return bad();
  if (typeof pers.restored_samples_included !== "boolean") return bad();
  return {
    ok: true,
    schema_version: 1,
    source: body.source,
    topic: body.topic,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    window_s: body.window_s,
    samples: body.samples,
    coverage: {
      first_t: cov.first_t,
      last_t: cov.last_t,
      span_s: cov.span_s,
      largest_gap_s: body.samples === 1 ? null : gap,
    },
    w: {
      min: w.min,
      min_t: w.min_t,
      max: w.max,
      max_t: w.max_t,
      mean: w.mean,
      median: w.median,
      p95: w.p95,
    },
    last: { w: last.w, t: last.t, age_s: last.age_s, live: last.live },
    api_mqtt: { link: mqtt.link, down_for_s: mqtt.link === "up" ? null : mqtt.down_for_s },
    persistence: {
      ring_persist_capable: pers.ring_persist_capable,
      restored_samples_included: pers.restored_samples_included,
    },
  };
}

/** Watts at 0.1 W. Unicode minus. No clipping. Non-finite → null (caller keeps the row text out). */
export function formatWatts(n) {
  if (!fin(n)) return null;
  const s = n.toFixed(1);
  return s.startsWith("-") ? MINUS + s.slice(1) : s;
}

/**
 * Seconds: 1 decimal below 60, otherwise `Xm Ys` (Y is an integer when it lands on one).
 * The returned phrase includes its unit. Non-finite → null.
 */
export function formatSeconds(n) {
  if (!fin(n)) return null;
  const neg = n < 0;
  const a = Math.abs(n);
  let text;
  if (a < 60) {
    text = a.toFixed(1) + " s";
  } else {
    const m = Math.floor(a / 60);
    const rem = a - m * 60;
    const y = Number.isInteger(rem) ? String(rem) : rem.toFixed(1);
    text = `${m}m ${y}s`;
  }
  return neg ? MINUS + text : text;
}

/** Local 24 h HH:MM:SS from an epoch in seconds. */
export function formatLocalTime(epochS) {
  if (!fin(epochS)) return null;
  const d = new Date(epochS * 1000);
  if (Number.isNaN(d.getTime())) return null;
  const p = (x) => String(x).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/**
 * Range rail. Scale by s = max(|min|, |max|) before interpolating so ±MAX_VALUE stays finite.
 * s === 0 or non-finite → one centred tick. b === a → one tick. A non-finite position omits the rail.
 * Positions are clamped to [0, 100]. Omitting the rail never hides the text rows.
 */
export function railPositions(min, max, xs) {
  const s = Math.max(Math.abs(min), Math.abs(max));
  if (s === 0 || !Number.isFinite(s)) return { kind: "center", positions: [50] };
  const a = min / s;
  const b = max / s;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { kind: "omit", positions: [] };
  if (b === a) return { kind: "center", positions: [50] };
  const values = Array.isArray(xs) && xs.length ? xs : [min, max];
  const positions = [];
  for (const x of values) {
    if (!fin(x)) return { kind: "omit", positions: [] };
    const v = x / s;
    const pos = ((v - a) / (b - a)) * 100;
    if (!Number.isFinite(pos)) return { kind: "omit", positions: [] };
    positions.push(Math.min(100, Math.max(0, pos)));
  }
  return { kind: "ticks", positions };
}

/** Text rows for an ok view. Null when the view is not ok, so an error has no numbers. */
export function powerStatsLines(view) {
  if (!view || view.ok !== true) return null;
  const latestW = formatWatts(view.last.w);
  const age = formatSeconds(view.last.age_s);
  const latestT = formatLocalTime(view.last.t);
  const minW = formatWatts(view.w.min);
  const maxW = formatWatts(view.w.max);
  const minT = formatLocalTime(view.w.min_t);
  const maxT = formatLocalTime(view.w.max_t);
  const mean = formatWatts(view.w.mean);
  const median = formatWatts(view.w.median);
  const p95 = formatWatts(view.w.p95);
  const span = formatSeconds(view.coverage.span_s);
  const win = formatSeconds(view.window_s);
  const gap = view.coverage.largest_gap_s === null ? `${EM} s` : formatSeconds(view.coverage.largest_gap_s);
  const snap = formatLocalTime(view.as_of_t);
  const down = view.api_mqtt.link === "down" ? formatSeconds(view.api_mqtt.down_for_s) : "";
  if ([latestW, age, latestT, minW, maxW, minT, maxT, mean, median, p95, span, win, gap, snap, down].some((x) => x == null)) {
    return null;
  }
  const link = view.api_mqtt.link === "down"
    ? `API${LINK_ARROW}MQTT down ${down} at snapshot ${EM} API-side`
    : null;
  return {
    latest: `${latestW} W${DOT}${age} before API snapshot${DOT}${latestT}`,
    topic: view.last.live ? TOPIC_FRESH : TOPIC_STALE,
    topicLive: view.last.live,
    range: `${minW} \u2013 ${maxW} W`,
    rangeTitle: `${minT} \u2013 ${maxT}`,
    typical: `${mean}${DOT}${median}${DOT}${p95} W`,
    coverage: `${view.samples} samples${DOT}span ${span} of ${win}${DOT}largest gap ${gap}`,
    link,
    caption: CAPTION,
    footer: `API snapshot ${snap}${DOT}${view.source}`,
  };
}

function asProxyResult(data) {
  if (!data || typeof data !== "object") return { ok: false, error: E_BAD };
  if (data.ok === true) return data;
  if (typeof data.error === "string") return { ok: false, error: data.error };
  return { ok: false, error: E_BAD };
}

/**
 * Generation-identity scheduler from the v1.62 state table.
 * `gen` lives on the object the card keeps in a ref. Fetch runs only inside tryStart,
 * and tryStart runs only from requestLoad or from a settle finally.
 */
export function createPowerStatsScheduler(opts) {
  const state = {
    disabled: false,
    wanted: false,
    pending: null,
    gen: 0,
    timer: null,
    freshTimer: null,
    acceptedAt: null,
    live: 0,
    seq: 0,
    controllers: new Map(),
    fetchVia: null,
    fetchFrom: null,
    maxLive: 0,
  };

  const hidden = () => opts.hidden() === true;
  const onLine = () => opts.onLine() === true;
  const eligible = () => !state.disabled && !hidden() && onLine();

  function noteLive() {
    if (state.live > state.maxLive) state.maxLive = state.live;
    if (typeof opts.onPending === "function") opts.onPending(state.pending, state.live);
  }

  function invalidateFreshness() {
    if (state.freshTimer != null) {
      opts.clearTimeout(state.freshTimer);
      state.freshTimer = null;
    }
    state.acceptedAt = null;
    if (!state.disabled) opts.setView({ kind: "refreshing" });
  }

  function publishGen() {
    if (typeof opts.onGen === "function") opts.onGen(state.gen);
  }

  function bump() {
    state.gen += 1;
    publishGen();
    if (state.timer != null) {
      opts.clearTimeout(state.timer);
      state.timer = null;
    }
    if (state.pending != null) {
      const c = state.controllers.get(state.pending);
      if (c) c.abort();
    }
    invalidateFreshness();
  }

  function armPoll() {
    state.timer = opts.setTimeout(() => {
      state.timer = null;
      requestLoad();
    }, POWER_STATS_POLL_MS);
  }

  function armFresh(stamp) {
    if (state.freshTimer != null) opts.clearTimeout(state.freshTimer);
    state.freshTimer = opts.setTimeout(() => {
      state.freshTimer = null;
      if (state.disabled) return;
      if (state.acceptedAt !== stamp) return;
      opts.setView({ kind: "data", data: state.lastData, dim: true, staleNote: STALE_NOTE });
    }, POWER_STATS_FRESH_MS);
  }

  function apply(result) {
    if (result && result.ok === true) {
      const stamp = opts.now();
      state.acceptedAt = stamp;
      state.lastData = result;
      armFresh(stamp);
      opts.setView({ kind: "data", data: result, dim: false, staleNote: null });
      return;
    }
    state.acceptedAt = null;
    state.lastData = null;
    if (state.freshTimer != null) {
      opts.clearTimeout(state.freshTimer);
      state.freshTimer = null;
    }
    const error = result && typeof result.error === "string" ? result.error : E_BAD;
    opts.setView({ kind: "error", error });
  }

  function finish(captured, result) {
    const current = captured.gen === state.gen;
    try {
      if (current) apply(result);
    } finally {
      if (state.pending === captured.id) state.pending = null;
      state.live -= 1;
      state.controllers.delete(captured.id);
      noteLive();
      tryStart("settle");
      if (
        current &&
        !state.disabled &&
        eligible() &&
        !state.wanted &&
        state.pending === null &&
        state.timer == null
      ) {
        armPoll();
      }
    }
  }

  function consume(captured, promise) {
    void (async () => {
      let responded = false;
      let result = { ok: false, error: E_BAD };
      try {
        const res = await promise;
        responded = true;
        const data = await res.json();
        result = asProxyResult(data);
      } catch (e) {
        result = { ok: false, error: catchPowerStats(e, responded) };
      } finally {
        finish(captured, result);
      }
    })();
  }

  function tryStart(from) {
    state.fetchFrom = from;
    if (!(state.wanted && eligible() && state.pending === null)) return;
    const id = ++state.seq;
    state.pending = id;
    state.wanted = false;
    const captured = { id, gen: state.gen, windowS: opts.getWindow() };
    const controller = new AbortController();
    state.controllers.set(id, controller);
    state.live += 1;
    noteLive();
    const url = `/api/power-stats?window_s=${captured.windowS}`;
    let promise;
    state.fetchVia = "tryStart";
    state.fetchFrom = from;
    try {
      promise = opts.fetch(url, { cache: "no-store", signal: controller.signal });
    } catch (e) {
      promise = Promise.reject(e);
    } finally {
      state.fetchVia = null;
    }
    consume(captured, promise);
  }

  function requestLoad() {
    if (state.disabled) return;
    state.wanted = true;
    tryStart("requestLoad");
  }

  function changeWindow(next) {
    if (state.disabled) return;
    if (next !== 900 && next !== 3600) return;
    if (opts.getWindow() === next) return;
    opts.setWindow(next);
    bump();
    requestLoad();
  }

  function onHidden() {
    if (state.disabled) return;
    bump();
  }

  function onVisible() {
    requestLoad();
  }

  function onOffline() {
    if (state.disabled) return;
    bump();
  }

  function onOnline() {
    requestLoad();
  }

  function mount() {
    publishGen();
    requestLoad();
  }

  function unmount() {
    state.disabled = true;
    state.wanted = false;
    bump();
    if (typeof opts.removeListeners === "function") opts.removeListeners();
  }

  return {
    mount,
    unmount,
    requestLoad,
    changeWindow,
    onHidden,
    onVisible,
    onOffline,
    onOnline,
    get disabled() { return state.disabled; },
    get wanted() { return state.wanted; },
    get pending() { return state.pending; },
    get gen() { return state.gen; },
    get timer() { return state.timer; },
    get freshTimer() { return state.freshTimer; },
    get live() { return state.live; },
    get maxLive() { return state.maxLive; },
    get fetchVia() { return state.fetchVia; },
    get fetchFrom() { return state.fetchFrom; },
  };
}
