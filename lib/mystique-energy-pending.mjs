/** v1.135 — read-only Mystique energy pending candidate (pure validator + own 60 s controller). Display only. */
// Display only. Input = GET /telemetry/mystique/energy/pending (magneto-api 0.135.0). No writes, no publish, no command path.

var MYSTIQUE_PENDING_POLL_MS = 60000;
var OPACITY_KEPT = 0.65;
var C_PRIMARY = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_SUBTLE = "#6b7280";
var PREFIX = "Energy pending";
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TOP_KEYS = [
  "schema_version", "pending", "meter_masked", "accepted_last_wh", "base_wh", "latest_wh",
  "delta_from_accepted_wh", "direction", "count", "confirm_min_count", "confirm_min_span_s",
  "carry_over_s", "first_t", "last_t", "span_s", "age_s", "idle_s", "confirm_span_remaining_s",
  "expire_remaining_s", "expired",
];
var DIRECTIONS = ["up", "down", "flat"];
var CANDIDATE_NULLABLE_WHEN_IDLE = [
  "base_wh", "latest_wh", "delta_from_accepted_wh", "direction", "first_t", "last_t",
  "span_s", "age_s", "idle_s", "confirm_span_remaining_s", "expire_remaining_s",
];
var BAD_REPLY = "bad reply from Magneto API";
var UNAUTH_FALLBACK = "unauthorized \u2014 check MAGNETO_API_TOKEN";
var TOKEN_UNSET = "API token not configured";
var NOTFOUND = "endpoint not found (FastAPI 404)";
var WAITING = "waiting (API 503)";
var OFFLINE = "Magneto API offline";
var FOOTER = "Read-only pending candidate \u2014 this view never expires, clears, or accepts a candidate.";

function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function safeInt(v) { return typeof v === "number" && Number.isSafeInteger(v); }
function finiteNum(v) { return typeof v === "number" && Number.isFinite(v); }
function nullOrSafeInt(v) { return v === null || safeInt(v); }
function nullOrFinite(v) { return v === null || finiteNum(v); }
function nullOrNonNeg(v) { return v === null || (finiteNum(v) && v >= 0); }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function fail() { return { ok: false }; }

function copyData(raw) {
  return {
    schema_version: raw.schema_version,
    pending: raw.pending,
    meter_masked: raw.meter_masked,
    accepted_last_wh: raw.accepted_last_wh,
    base_wh: raw.base_wh,
    latest_wh: raw.latest_wh,
    delta_from_accepted_wh: raw.delta_from_accepted_wh,
    direction: raw.direction,
    count: raw.count,
    confirm_min_count: raw.confirm_min_count,
    confirm_min_span_s: raw.confirm_min_span_s,
    carry_over_s: raw.carry_over_s,
    first_t: raw.first_t,
    last_t: raw.last_t,
    span_s: raw.span_s,
    age_s: raw.age_s,
    idle_s: raw.idle_s,
    confirm_span_remaining_s: raw.confirm_span_remaining_s,
    expire_remaining_s: raw.expire_remaining_s,
    expired: raw.expired,
  };
}

function normalizeMystiqueEnergyPending(raw) {
  if (!exactKeys(raw, TOP_KEYS)) return fail();
  if (raw.schema_version !== 1) return fail();
  if (typeof raw.pending !== "boolean") return fail();
  if (typeof raw.meter_masked !== "boolean") return fail();
  if (typeof raw.expired !== "boolean") return fail();
  if (!nullOrSafeInt(raw.accepted_last_wh)) return fail();
  if (!nullOrSafeInt(raw.base_wh)) return fail();
  if (!nullOrSafeInt(raw.latest_wh)) return fail();
  if (!nullOrSafeInt(raw.delta_from_accepted_wh)) return fail();
  if (!(raw.direction === null || DIRECTIONS.indexOf(raw.direction) >= 0)) return fail();
  if (!safeInt(raw.count) || raw.count < 0) return fail();
  if (!safeInt(raw.confirm_min_count) || raw.confirm_min_count < 1) return fail();
  if (!finiteNum(raw.confirm_min_span_s) || raw.confirm_min_span_s < 0) return fail();
  if (!finiteNum(raw.carry_over_s) || raw.carry_over_s < 0) return fail();
  if (!nullOrFinite(raw.first_t)) return fail();
  if (!nullOrFinite(raw.last_t)) return fail();
  if (!nullOrNonNeg(raw.span_s)) return fail();
  if (!nullOrNonNeg(raw.age_s)) return fail();
  if (!nullOrNonNeg(raw.idle_s)) return fail();
  if (!nullOrNonNeg(raw.confirm_span_remaining_s)) return fail();
  if (!nullOrNonNeg(raw.expire_remaining_s)) return fail();

  if (raw.pending === false) {
    if (raw.meter_masked !== false) return fail();
    if (raw.count !== 0) return fail();
    if (raw.expired !== false) return fail();
    for (var i = 0; i < CANDIDATE_NULLABLE_WHEN_IDLE.length; i++) {
      if (raw[CANDIDATE_NULLABLE_WHEN_IDLE[i]] !== null) return fail();
    }
  }

  if (raw.pending === true) {
    if (raw.count < 1) return fail();
    if (raw.base_wh === null || raw.latest_wh === null) return fail();
    if (raw.first_t === null || raw.last_t === null) return fail();
    if (raw.span_s === null || raw.age_s === null || raw.idle_s === null) return fail();
    if (raw.confirm_span_remaining_s === null || raw.expire_remaining_s === null) return fail();
    if (!(raw.latest_wh >= raw.base_wh)) return fail();
    if (!(raw.last_t >= raw.first_t)) return fail();
    if (!(raw.confirm_span_remaining_s <= raw.confirm_min_span_s)) return fail();
    if (!(raw.expire_remaining_s <= raw.carry_over_s)) return fail();
  }

  if (raw.meter_masked !== (raw.pending === true && raw.accepted_last_wh !== null)) return fail();

  if (raw.pending === true && raw.accepted_last_wh !== null) {
    if (raw.delta_from_accepted_wh !== raw.base_wh - raw.accepted_last_wh) return fail();
    var dlt = raw.delta_from_accepted_wh;
    var wantDir = dlt > 0 ? "up" : dlt < 0 ? "down" : "flat";
    if (raw.direction !== wantDir) return fail();
  } else {
    if (raw.delta_from_accepted_wh !== null || raw.direction !== null) return fail();
  }

  if (raw.expired === true) {
    if (raw.pending !== true) return fail();
    if (raw.expire_remaining_s !== 0) return fail();
  }

  return { ok: true, data: copyData(raw) };
}

function detailOf(body) {
  if (obj(body) && typeof body.detail === "string" && body.detail.length > 0) return body.detail;
  return null;
}

function mapMystiqueEnergyPendingHttp(status, body) {
  if (status === 200) {
    var n = normalizeMystiqueEnergyPending(body);
    if (n.ok) return { ok: true, data: n.data };
    return { ok: false, kind: "bad_reply", detail: BAD_REPLY };
  }
  if (status === 401 || status === 403) {
    return { ok: false, kind: "unauthorized", detail: detailOf(body) || UNAUTH_FALLBACK };
  }
  if (status === 404) return { ok: false, kind: "notfound", detail: NOTFOUND };
  if (status === 500) return { ok: false, kind: "token", detail: TOKEN_UNSET };
  if (status === 503) return { ok: false, kind: "waiting", detail: WAITING };
  return { ok: false, kind: "offline", detail: OFFLINE };
}

function catchMystiqueEnergyPending(err) {
  void err;
  return { ok: false, kind: "offline", detail: OFFLINE };
}

function createMystiqueEnergyPendingState() {
  return { data: null, err: null, kept: false, updatedAt: null, seen: false };
}

function stepMystiqueEnergyPending(prev, input, now) {
  var p = prev || createMystiqueEnergyPendingState();
  var t = typeof now === "number" ? now : Date.now();
  if (input && input.ok === true && input.data) {
    return { data: input.data, err: null, kept: false, updatedAt: t, seen: true };
  }
  var kind = input && typeof input.kind === "string" ? input.kind : "offline";
  var detail = input && typeof input.detail === "string" ? input.detail : OFFLINE;
  if (p.data !== null) {
    return { data: p.data, err: { kind: kind, detail: detail }, kept: true, updatedAt: p.updatedAt, seen: true };
  }
  return { data: null, err: { kind: kind, detail: detail }, kept: false, updatedAt: p.updatedAt, seen: true };
}

function shortReason(err) {
  if (!err) return "error";
  if (err.kind === "waiting") return "waiting";
  if (err.kind === "unauthorized") return "unauthorized";
  if (err.kind === "token") return "token";
  if (err.kind === "notfound") return "not found";
  if (err.kind === "bad_reply") return "bad reply";
  return "offline";
}

function fmtSec(v) {
  if (v === null || v === undefined) return DASH;
  var s = Number(v).toFixed(3);
  while (s.indexOf(".") >= 0 && s.charAt(s.length - 1) === "0" && s.split(".")[1].length > 1) {
    s = s.slice(0, -1);
  }
  if (s.indexOf(".") < 0) s = s + ".0";
  return s + " s";
}

function fmtWh(v) {
  if (v === null || v === undefined) return DASH;
  return v + " Wh";
}

function fmtDelta(v) {
  if (v === null || v === undefined) return DASH;
  if (v > 0) return "+" + v + " Wh";
  return v + " Wh";
}

function signedDeltaWh(v) {
  if (v > 0) return "+" + v;
  return String(v);
}

function summaryForData(d) {
  var text = PREFIX;
  if (d.pending === false) {
    text += SEP + "idle";
    if (d.accepted_last_wh === null) text += SEP + "no accepted baseline";
    else text += SEP + "accepted " + d.accepted_last_wh + " Wh";
    return text;
  }
  text += SEP + d.count + "/" + d.confirm_min_count;
  if (d.accepted_last_wh === null) {
    text += SEP + "no accepted baseline";
  } else {
    text += SEP + d.direction + " " + signedDeltaWh(d.delta_from_accepted_wh) + " Wh";
  }
  if (d.meter_masked === true) text += SEP + "meter masked";
  if (d.expired === true) text += SEP + "expired";
  else if (d.count >= d.confirm_min_count && d.confirm_span_remaining_s > 0) text += SEP + "waiting span";
  return text;
}

function yn(v) { return v ? "yes" : "no"; }

function rowsForData(d) {
  if (!d) return [];
  return [
    { label: "Pending", value: yn(d.pending) },
    { label: "Meter masked", value: yn(d.meter_masked) },
    { label: "Accepted", value: fmtWh(d.accepted_last_wh) },
    { label: "Candidate base", value: fmtWh(d.base_wh) },
    { label: "Candidate latest", value: fmtWh(d.latest_wh) },
    { label: "Delta from accepted", value: fmtDelta(d.delta_from_accepted_wh) },
    { label: "Direction", value: d.direction === null ? DASH : d.direction },
    { label: "Confirmations", value: d.count + " of " + d.confirm_min_count },
    { label: "Span", value: d.span_s === null ? DASH : fmtSec(d.span_s) + " of " + fmtSec(d.confirm_min_span_s) },
    { label: "Confirm span remaining", value: d.confirm_span_remaining_s === null ? DASH : fmtSec(d.confirm_span_remaining_s) },
    { label: "Age", value: d.age_s === null ? DASH : fmtSec(d.age_s) },
    { label: "Idle", value: d.idle_s === null ? DASH : fmtSec(d.idle_s) },
    { label: "Carry-over", value: fmtSec(d.carry_over_s) },
    { label: "Expire remaining", value: d.expire_remaining_s === null ? DASH : fmtSec(d.expire_remaining_s) },
    { label: "Expired", value: yn(d.expired) },
  ];
}

function buildMystiqueEnergyPendingView(state) {
  var s = state || createMystiqueEnergyPendingState();
  var view = {
    summary: PREFIX + " \u2026",
    rows: [],
    footer: FOOTER,
    kept: false,
    loading: !s.seen,
    error: null,
    opacity: 1,
    data: s.data,
    pending: false,
  };
  if (!s.seen) return view;
  if (s.data) {
    view.summary = summaryForData(s.data);
    view.rows = rowsForData(s.data);
    view.pending = s.data.pending === true;
  }
  if (s.err) {
    view.error = s.err;
    if (s.kept && s.data) {
      view.kept = true;
      view.opacity = OPACITY_KEPT;
      view.summary = summaryForData(s.data) + SEP + "kept (" + shortReason(s.err) + ")";
    } else if (s.err.kind === "waiting") {
      view.summary = PREFIX + SEP + WAITING;
    } else {
      view.summary = PREFIX + SEP + "unavailable (" + s.err.detail + ")";
    }
  }
  return view;
}

function createMystiqueEnergyPendingController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var nowFn = opts.nowFn || function () { return Date.now(); };
  var state = createMystiqueEnergyPendingState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () {
    if (!doc) return false;
    if (doc.visibilityState === "hidden") return true;
    if (doc.hidden === true) return true;
    return false;
  };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = catchMystiqueEnergyPending(e); }
    if (id !== seq || stopped) return;
    var now = nowFn();
    state = stepMystiqueEnergyPending(state, input, now);
    opts.onView(buildMystiqueEnergyPendingView(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, MYSTIQUE_PENDING_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { stopped = false; if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export {
  MYSTIQUE_PENDING_POLL_MS,
  OPACITY_KEPT,
  C_PRIMARY,
  C_MUTED,
  C_SUBTLE,
  PREFIX,
  SEP,
  DASH,
  TOP_KEYS,
  DIRECTIONS,
  CANDIDATE_NULLABLE_WHEN_IDLE,
  FOOTER,
  exactKeys,
  normalizeMystiqueEnergyPending,
  mapMystiqueEnergyPendingHttp,
  catchMystiqueEnergyPending,
  createMystiqueEnergyPendingState,
  stepMystiqueEnergyPending,
  buildMystiqueEnergyPendingView,
  createMystiqueEnergyPendingController,
};
