/** v0.92 — calm near-limit warning (pure model; shared with check-nearlimit). Display only: no relays, no Sentinel writes, no shedding. */
// EDP Simples 3.45 kVA, LV single phase (contracted power: magneto-api app/bill_check.py:3,
// README.md:11). Client constant, same precedent as 0.1638 in eurh (no API change).
var CONTRACTED_VA = 3450;
var WARN_W = 3105; // 90 %
var CLEAR_W = 2760; // 80 %
var HOLD_S = 10; // Benje v0.92: raise once >= WARN_W has been held 10 s (9.9 s does not)
var CLEAR_HOLD_S = 60; // clear once < CLEAR_W has been held 60 s; between = latched
var MAX_GAP_S = 6; // 3 x the ~2 s power_w cadence; a bigger gap breaks every run
var S_RAISE_POLLS = 2; // S = V*I fallback: 2 consecutive fresh polls >= WARN_W
// v0.92 (Benje review): near-limit has its OWN 10 s chain (the 30 s banner poll could show it ~40 s
// late). The 10 s request carries only the last NEAR_WINDOW_S of history: 90 s = the 60 s clear
// hold + one 10 s poll + a 6 s gap + slack, so a full clear run is always visible in one window.
// The latch outlives the window: stepNear seeds the scan with the previous raised state.
var NEAR_POLL_MS = 10000;
var NEAR_WINDOW_S = 90;
var LABEL = "Near limit ";
var OF_TEXT = " of 3.45 kVA";
var SEP = " \u00b7 ";

function fin(x) {
  return typeof x === "number" && Number.isFinite(x);
}

/**
 * Pure scan of the 2 s power_w history ([[t, w], ...], server wall-clock t; only differences are
 * used, never the client clock). Gap > MAX_GAP_S, time going back or a bad sample resets to
 * not-raised (never warn across missing data).
 */
function scanPower(samples, startRaised) {
  var raised = startRaised === true;
  var runStart = null;
  var lowStart = null;
  var prevT = null;
  var lastT = null;
  var lastW = null;
  if (!Array.isArray(samples)) return { raised: false, w: null, heldS: null };
  for (var k = 0; k < samples.length; k++) {
    var s = samples[k];
    var t = Array.isArray(s) ? s[0] : NaN;
    var w = Array.isArray(s) ? s[1] : NaN;
    if (!fin(t) || !fin(w) || w < 0) {
      raised = false; runStart = null; lowStart = null; prevT = null; lastW = null;
      continue;
    }
    if (prevT != null && (t - prevT > MAX_GAP_S || t < prevT)) {
      raised = false; runStart = null; lowStart = null;
    }
    prevT = t; lastT = t; lastW = w;
    if (w >= WARN_W) {
      if (runStart == null) runStart = t;
      lowStart = null;
      if (t - runStart >= HOLD_S) raised = true;
    } else {
      runStart = null;
      if (w < CLEAR_W) {
        if (lowStart == null) lowStart = t;
        if (raised && t - lowStart >= CLEAR_HOLD_S) raised = false;
      } else {
        lowStart = null;
      }
    }
  }
  return { raised: raised, w: lastW, heldS: raised && runStart != null ? lastT - runStart : null };
}

function createNearState() {
  return { raised: false, by: null, value: null, heldS: null, sStreak: 0, sRaised: false };
}

/**
 * One poll. input: {power_ok, now_w, samples, v_ok, voltage_v, i_ok, current_a} | null.
 * Not fresh (power 504/503/401/error, now_w null, no samples) → cleared, hold reset.
 */
function stepNear(prev, input) {
  var p0 = prev || createNearState();
  if (!input || input.power_ok !== true || !fin(input.now_w) ||
      !Array.isArray(input.samples) || input.samples.length === 0) {
    return createNearState();
  }
  var p = scanPower(input.samples, p0.raised === true && p0.by === "W");
  var sFresh = input.v_ok === true && input.i_ok === true && fin(input.voltage_v) &&
    fin(input.current_a) && input.voltage_v >= 0 && input.current_a >= 0;
  var s = sFresh ? input.voltage_v * input.current_a : null;
  var sStreak = s != null && s >= WARN_W ? p0.sStreak + 1 : 0;
  var sRaised;
  if (s == null) sRaised = false;
  else if (s >= WARN_W) sRaised = p0.sRaised || sStreak >= S_RAISE_POLLS;
  else if (s < CLEAR_W) sRaised = false;
  else sRaised = p0.sRaised;
  if (p.raised) {
    return { raised: true, by: "W", value: p.w, heldS: p.heldS, sStreak: sStreak, sRaised: sRaised };
  }
  if (sRaised) {
    return { raised: true, by: "VA", value: s, heldS: null, sStreak: sStreak, sRaised: true };
  }
  return { raised: false, by: null, value: null, heldS: null, sStreak: sStreak, sRaised: false };
}

function formatKilo(x) {
  return (Math.round(x / 100) / 10).toFixed(1);
}

function formatHeld(s) {
  var n = Math.floor(s);
  if (n < 60) return n + " s";
  return Math.floor(n / 60) + " min";
}

/** Tokens: label muted, the triggering number amber (unit W→kW or VA→kVA), never red. */
function buildNearTokens(st) {
  if (!st || !st.raised || !fin(st.value)) return [];
  var unit = st.by === "VA" ? " kVA" : " kW";
  var out = [
    { text: LABEL, amber: false },
    { text: formatKilo(st.value) + unit, amber: true },
    { text: OF_TEXT, amber: false },
  ];
  if (st.by === "W" && fin(st.heldS)) out.push({ text: SEP + formatHeld(st.heldS), amber: false });
  return out;
}

/** Join the v0.88 banner line: offline tokens first; Mystique offline → no near-limit tokens. */
function withNearLimit(line, st, mystiqueOffline) {
  var tokens = line && Array.isArray(line.tokens) ? line.tokens.slice() : [];
  var near = mystiqueOffline ? [] : buildNearTokens(st);
  if (near.length) {
    if (tokens.length) tokens.push({ text: SEP, amber: false });
    for (var k = 0; k < near.length; k++) tokens.push(near[k]);
  }
  var text = tokens.map(function (t) { return t.text; }).join("");
  return { tokens: tokens, visible: tokens.length > 0, text: text };
}

/**
 * Own setTimeout chain (never the 12 s AutoRefresh tick, never the 30 s banner poll). Fetch at
 * start, then every NEAR_POLL_MS; paused while hidden; one fetch on visible. Stale responses dropped.
 */
function createNearController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createNearState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    state = stepNear(state, input);
    opts.onState(state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, NEAR_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    refresh: kick,
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export { NEAR_POLL_MS, NEAR_WINDOW_S, createNearController, CONTRACTED_VA, WARN_W, CLEAR_W, HOLD_S, CLEAR_HOLD_S, MAX_GAP_S, S_RAISE_POLLS, scanPower, createNearState, stepNear, formatKilo, formatHeld, buildNearTokens, withNearLimit };
