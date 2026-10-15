/** v0.87 — calm offline banner (pure model + own 30 s poll controller). Display only. */

import { createNearState, stepNear, withNearLimit } from "./nearlimit.mjs";

export const OFFLINE_POLL_MS = 30000;
export const RAISE_S = 120;
export const CLEAR_S = 60;
export const RAISE_POLLS = 2;
export const C_AMBER = "#f0d78c";
export const C_MUTED = "#9ca3af";
export const UNAVAILABLE = "status unavailable";
const SEP = " · ";
export const MYSTIQUE_LEAVES = ["power_w", "voltage_v", "current_a", "frequency_hz", "energy_wh"];

function finiteAge(v) {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : null;
}

/** Benje v0.87: FRESHEST Mystique leaf (min of non-null ages); all null → null. */
export function mystiqueAge(liveAges) {
  var best = null;
  if (!liveAges || typeof liveAges !== "object") return null;
  for (var i = 0; i < MYSTIQUE_LEAVES.length; i++) {
    var a = finiteAge(liveAges[MYSTIQUE_LEAVES[i]]);
    if (a != null && (best == null || a < best)) best = a;
  }
  return best;
}

export function sabretoothAge(liveAges) {
  return liveAges && typeof liveAges === "object" ? finiteAge(liveAges.dht) : null;
}

export function formatOfflineFor(ageS) {
  if (ageS == null) return "offline";
  var mins = Math.floor(ageS / 60);
  if (mins < 1) return "offline";
  if (mins < 60) return "offline " + mins + " min";
  return "offline " + Math.floor(mins / 60) + " h";
}

function newDevice() {
  return { offline: false, streak: 0, age: null };
}

export function createOfflineState() {
  return { mystique: newDevice(), sabretooth: newDevice(), unavailable: false, seen: false };
}

/** bad → streak++ (raise at RAISE_POLLS); good → clear at once; otherwise hold. */
function stepDevice(prev, age, bad, good) {
  var d = { offline: prev.offline, streak: prev.streak, age: age };
  if (bad) {
    d.streak = prev.streak + 1;
    if (d.streak >= RAISE_POLLS) d.offline = true;
  } else {
    d.streak = 0;
    if (good) d.offline = false;
  }
  return d;
}

/**
 * One poll. input: {ok:true, live_age_s:{...}, sabretooth_status:"online"|"offline"|null} | {ok:false}
 * Error/401 → frozen state + unavailable (no flip, no streak change).
 */
export function stepOffline(state, input) {
  if (!input || input.ok !== true) {
    return {
      mystique: state.mystique,
      sabretooth: state.sabretooth,
      unavailable: true,
      seen: true,
    };
  }
  var ages = input.live_age_s;
  var mAge = mystiqueAge(ages);
  var sAge = sabretoothAge(ages);
  var st = input.sabretooth_status;
  var m = stepDevice(
    state.mystique,
    mAge,
    mAge != null && mAge >= RAISE_S,
    mAge != null && mAge < CLEAR_S,
  );
  var s = stepDevice(
    state.sabretooth,
    sAge,
    st === "offline" || (sAge != null && sAge >= RAISE_S),
    (st === "online" && (sAge == null || sAge < CLEAR_S)) ||
      (st !== "offline" && sAge != null && sAge < CLEAR_S),
  );
  return { mystique: m, sabretooth: s, unavailable: false, seen: true };
}

/** {tokens:[{text, amber}], visible} — names muted, "offline N" amber, never red. */
export function buildOfflineLine(state) {
  var tokens = [];
  var parts = [
    ["Mystique", state.mystique],
    ["Sabretooth", state.sabretooth],
  ];
  for (var i = 0; i < parts.length; i++) {
    var d = parts[i][1];
    if (!d.offline) continue;
    if (tokens.length) tokens.push({ text: SEP, amber: false });
    tokens.push({ text: parts[i][0] + " ", amber: false });
    tokens.push({ text: formatOfflineFor(d.age), amber: true });
  }
  if (state.unavailable) {
    if (tokens.length) tokens.push({ text: SEP, amber: false });
    tokens.push({ text: UNAVAILABLE, amber: false });
  }
  var text = tokens.map(function (t) { return t.text; }).join("");
  return { tokens: tokens, visible: tokens.length > 0, text: text };
}

/**
 * v0.88: props for the always-mounted live region above the device groups.
 * Empty → zero space (no height / margin / padding: no layout shift). Same keys every time.
 * @param {{ visible: boolean } | null | undefined} line
 */
export function bannerHostProps(line) {
  const visible = !!(line && line.visible);
  return {
    role: "status",
    "aria-live": "polite",
    "aria-atomic": "true",
    "aria-label": "Device status",
    "data-offline-banner": "1",
    "data-empty": visible ? undefined : "1",
    style: visible
      ? { margin: "-0.25rem 0 0.75rem", padding: 0, fontSize: "0.8rem", fontVariantNumeric: "tabular-nums" }
      : { margin: 0, padding: 0, height: 0, minHeight: 0, overflow: "hidden", border: 0, fontSize: "0.8rem" },
  };
}

/**
 * Own setTimeout chain (never the 12 s AutoRefresh tick). Initial fetch at start, then every
 * OFFLINE_POLL_MS; paused while hidden; fetch now on visible. Stale responses are dropped.
 * @param {{
 *   fetchFn: () => Promise<unknown>,
 *   onModel: (line: ReturnType<typeof buildOfflineLine>) => void,
 *   doc?: { hidden: boolean, addEventListener: Function, removeEventListener: Function },
 *   setTimeoutFn?: typeof setTimeout,
 *   clearTimeoutFn?: typeof clearTimeout,
 * }} opts
 */
export function createOfflineController(opts) {
  const doc = opts.doc ?? null;
  const setTimeoutFn = opts.setTimeoutFn ?? setTimeout;
  const clearTimeoutFn = opts.clearTimeoutFn ?? clearTimeout;
  let state = createOfflineState();
  let near = createNearState(); // v0.92: near-limit rides the same poll (no new timer)
  let timer;
  let seq = 0;
  let stopped = false;
  const hidden = () => !!(doc && doc.hidden);

  const poll = async () => {
    const id = ++seq;
    let input;
    try {
      input = await opts.fetchFn();
    } catch {
      input = { ok: false };
    }
    if (id !== seq || stopped) return;
    state = stepOffline(state, input);
    near = stepNear(near, input && input.ok === true ? input.near : null);
    opts.onModel(withNearLimit(buildOfflineLine(state), near, state.mystique.offline));
  };

  const schedule = () => {
    clearTimeoutFn(timer);
    if (stopped || hidden()) return;
    timer = setTimeoutFn(async () => {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, OFFLINE_POLL_MS);
  };

  const kick = async () => {
    clearTimeoutFn(timer);
    await poll();
    schedule();
  };

  const onVis = () => {
    clearTimeoutFn(timer);
    if (!hidden()) void kick();
  };

  return {
    async start() {
      if (doc) doc.addEventListener("visibilitychange", onVis);
      await kick();
    },
    /** For tests / a future Refresh button: fetch now and reset the chain. */
    refresh: kick,
    stop() {
      stopped = true;
      clearTimeoutFn(timer);
      if (doc) doc.removeEventListener("visibilitychange", onVis);
    },
    getState: () => state,
    getNear: () => near,
  };
}
