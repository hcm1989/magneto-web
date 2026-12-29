/** v1.138 — read-only load-shed DRY-RUN active would-shed set (pure validator + own 60 s controller). Display only. */
// Display only. Input = GET /loadshed/dryrun/active (magneto-api 0.136.0). No writes, no publish, no command path.

var LOADSHED_ACTIVE_POLL_MS = 60000;
var OPACITY_KEPT = 0.65;
var C_PRIMARY = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_SUBTLE = "#6b7280";
var PREFIX = "Load-shed active (dry run)";
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TOP_KEYS = [
  "schema_version", "mode", "config_error", "table_n", "gate", "held_reason", "dryrun", "as_of",
  "active_n", "settle_s", "restore_cooldown_s", "clear_hold_s", "max_gap_s", "last_shed_age_s",
  "last_restore_age_s", "next_restore_k", "restore_blockers", "restore_ready", "min_on_blocked", "active",
];
var ENTRY_KEYS = [
  "shed_seq", "shed_order", "slot", "k", "label", "min_off_s", "min_on_s", "shed_at", "dwell_s",
  "min_off_remaining_s", "min_off_met", "next_restore",
];
var BLOCK_KEYS = ["k", "shed_order", "restored_at", "since_restore_s", "min_on_s", "min_on_remaining_s"];
var BLOCKER_ORDER = ["gate", "raised", "clear_run", "restore_cooldown", "settle", "min_off"];
var MODES = ["off", "dryrun"];
var CONFIG_ERRORS = ["bad_mode", "bad_table"];
var BAD_REPLY = "bad reply from Magneto API";
var UNAUTH_FALLBACK = "unauthorized \u2014 check MAGNETO_API_TOKEN";
var TOKEN_UNSET = "API token not configured";
var NOTFOUND = "endpoint not found (FastAPI 404)";
var WAITING = "waiting (API 503)";
var OFFLINE = "Magneto API offline";
var FOOTER = "Read-only dry-run would-shed set \u2014 this view never sheds, restores, or commands a relay.";
var EMPTY_NOTE = "No loads are currently in the dry-run would-shed set.";
var NO_TABLE_NOTE = "No priority table is loaded; the dry-run would-shed set is empty.";

function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function safeInt(v) { return typeof v === "number" && Number.isSafeInteger(v); }
function finiteNum(v) { return typeof v === "number" && Number.isFinite(v); }
function nonEmptyStr(v) { return typeof v === "string" && v.length > 0; }
function nullOrNonEmpty(v) { return v === null || nonEmptyStr(v); }
function nullOrNonNeg(v) { return v === null || (finiteNum(v) && v >= 0); }
function nonNegNum(v) { return finiteNum(v) && v >= 0; }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function fail() { return { ok: false }; }

function copyEntry(row) {
  return {
    shed_seq: row.shed_seq,
    shed_order: row.shed_order,
    slot: row.slot,
    k: row.k,
    label: row.label,
    min_off_s: row.min_off_s,
    min_on_s: row.min_on_s,
    shed_at: row.shed_at,
    dwell_s: row.dwell_s,
    min_off_remaining_s: row.min_off_remaining_s,
    min_off_met: row.min_off_met,
    next_restore: row.next_restore,
  };
}

function copyBlock(row) {
  return {
    k: row.k,
    shed_order: row.shed_order,
    restored_at: row.restored_at,
    since_restore_s: row.since_restore_s,
    min_on_s: row.min_on_s,
    min_on_remaining_s: row.min_on_remaining_s,
  };
}

function copyData(raw, active, blocked) {
  return {
    schema_version: raw.schema_version,
    mode: raw.mode,
    config_error: raw.config_error,
    table_n: raw.table_n,
    gate: raw.gate,
    held_reason: raw.held_reason,
    dryrun: true,
    as_of: raw.as_of,
    active_n: raw.active_n,
    settle_s: raw.settle_s,
    restore_cooldown_s: raw.restore_cooldown_s,
    clear_hold_s: raw.clear_hold_s,
    max_gap_s: raw.max_gap_s,
    last_shed_age_s: raw.last_shed_age_s,
    last_restore_age_s: raw.last_restore_age_s,
    next_restore_k: raw.next_restore_k,
    restore_blockers: raw.restore_blockers.slice(),
    restore_ready: raw.restore_ready,
    min_on_blocked: blocked,
    active: active,
  };
}

function normalizeEntry(row) {
  if (!exactKeys(row, ENTRY_KEYS)) return null;
  if (!safeInt(row.shed_seq) || row.shed_seq < 1) return null;
  if (!safeInt(row.shed_order) || row.shed_order < 1) return null;
  if (!safeInt(row.slot) || row.slot < 1) return null;
  if (!nonEmptyStr(row.k)) return null;
  if (typeof row.label !== "string") return null;
  if (!safeInt(row.min_off_s) || row.min_off_s < 0) return null;
  if (!safeInt(row.min_on_s) || row.min_on_s < 0) return null;
  if (!finiteNum(row.shed_at)) return null;
  if (!nonNegNum(row.dwell_s)) return null;
  if (!nonNegNum(row.min_off_remaining_s)) return null;
  if (typeof row.min_off_met !== "boolean") return null;
  if (typeof row.next_restore !== "boolean") return null;
  return copyEntry(row);
}

function normalizeBlock(row) {
  if (!exactKeys(row, BLOCK_KEYS)) return null;
  if (!nonEmptyStr(row.k)) return null;
  if (!safeInt(row.shed_order) || row.shed_order < 1) return null;
  if (!nonNegNum(row.restored_at)) return null;
  if (!nonNegNum(row.since_restore_s)) return null;
  if (!safeInt(row.min_on_s) || row.min_on_s < 0) return null;
  if (!finiteNum(row.min_on_remaining_s) || !(row.min_on_remaining_s > 0)) return null;
  return copyBlock(row);
}

function blockersOk(list) {
  if (!Array.isArray(list)) return false;
  var prev = -1;
  var exclusive = 0;
  for (var i = 0; i < list.length; i++) {
    if (typeof list[i] !== "string") return false;
    var at = BLOCKER_ORDER.indexOf(list[i]);
    if (at < 0) return false;
    if (!(at > prev)) return false;
    prev = at;
    if (list[i] === "gate" || list[i] === "raised" || list[i] === "clear_run") exclusive += 1;
  }
  if (exclusive > 1) return false;
  return true;
}

function normalizeLoadshedDryrunActive(raw) {
  if (!exactKeys(raw, TOP_KEYS)) return fail();
  if (raw.schema_version !== 1) return fail();
  if (MODES.indexOf(raw.mode) < 0) return fail();
  if (!(raw.config_error === null || CONFIG_ERRORS.indexOf(raw.config_error) >= 0)) return fail();
  if (!safeInt(raw.table_n) || raw.table_n < 0) return fail();
  if (!nonEmptyStr(raw.gate)) return fail();
  if (!nullOrNonEmpty(raw.held_reason)) return fail();
  if (raw.dryrun !== true) return fail();
  if (!finiteNum(raw.as_of)) return fail();
  if (!safeInt(raw.active_n) || raw.active_n < 0) return fail();
  if (!nonNegNum(raw.settle_s)) return fail();
  if (!nonNegNum(raw.restore_cooldown_s)) return fail();
  if (!nonNegNum(raw.clear_hold_s)) return fail();
  if (!nonNegNum(raw.max_gap_s)) return fail();
  if (!nullOrNonNeg(raw.last_shed_age_s)) return fail();
  if (!nullOrNonNeg(raw.last_restore_age_s)) return fail();
  if (!nullOrNonEmpty(raw.next_restore_k)) return fail();
  if (!blockersOk(raw.restore_blockers)) return fail();
  if (typeof raw.restore_ready !== "boolean") return fail();
  if (!Array.isArray(raw.min_on_blocked)) return fail();
  if (!Array.isArray(raw.active)) return fail();

  var active = [];
  var seenK = {};
  for (var i = 0; i < raw.active.length; i++) {
    var e = normalizeEntry(raw.active[i]);
    if (!e) return fail();
    if (seenK[e.k]) return fail();
    seenK[e.k] = true;
    active.push(e);
  }
  var blocked = [];
  var seenB = {};
  for (var j = 0; j < raw.min_on_blocked.length; j++) {
    var b = normalizeBlock(raw.min_on_blocked[j]);
    if (!b) return fail();
    if (seenB[b.k] || seenK[b.k]) return fail();
    seenB[b.k] = true;
    blocked.push(b);
  }

  if (raw.active_n !== active.length) return fail();
  if (raw.active_n > raw.table_n) return fail();
  for (var s = 0; s < active.length; s++) {
    if (active[s].shed_seq !== s + 1) return fail();
    var wantNext = s === active.length - 1;
    if (active[s].next_restore !== wantNext) return fail();
  }
  if (active.length === 0) {
    if (raw.next_restore_k !== null) return fail();
  } else if (raw.next_restore_k !== active[active.length - 1].k) {
    return fail();
  }

  var wantReady = raw.active_n > 0 && raw.restore_blockers.length === 0;
  if (raw.restore_ready !== wantReady) return fail();
  if (raw.active_n === 0 && raw.restore_blockers.length !== 0) return fail();

  var tailMinOff = active.length > 0 && active[active.length - 1].min_off_met === false;
  var hasMinOff = raw.restore_blockers.indexOf("min_off") >= 0;
  if (hasMinOff !== tailMinOff) return fail();

  if (raw.mode !== "dryrun") {
    if (raw.gate !== "off") return fail();
    if (raw.held_reason !== null) return fail();
    if (active.length !== 0 || blocked.length !== 0) return fail();
    if (raw.active_n !== 0) return fail();
    if (raw.next_restore_k !== null) return fail();
    if (raw.restore_blockers.length !== 0) return fail();
    if (raw.restore_ready !== false) return fail();
    if (raw.last_shed_age_s !== null || raw.last_restore_age_s !== null) return fail();
  }

  return { ok: true, data: copyData(raw, active, blocked) };
}

function detailOf(body) {
  if (obj(body) && typeof body.detail === "string" && body.detail.length > 0) return body.detail;
  return null;
}

function mapLoadshedDryrunActiveHttp(status, body) {
  if (status === 200) {
    var n = normalizeLoadshedDryrunActive(body);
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

function catchLoadshedDryrunActive(err) {
  void err;
  return { ok: false, kind: "offline", detail: OFFLINE };
}

function createLoadshedDryrunActiveState() {
  return { data: null, err: null, kept: false, updatedAt: null, seen: false };
}

function stepLoadshedDryrunActive(prev, input, now) {
  var p = prev || createLoadshedDryrunActiveState();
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

function yn(v) { return v ? "yes" : "no"; }

function summaryForData(d) {
  var text = PREFIX;
  if (d.mode === "off") {
    text += SEP + "off" + SEP + "0 active";
    if (d.config_error) text += SEP + "config error: " + d.config_error;
    return text;
  }
  text += SEP + d.active_n + " active";
  if (d.next_restore_k !== null) text += SEP + "next restore " + d.next_restore_k;
  if (d.restore_blockers.length) text += SEP + "blocked: " + d.restore_blockers.join(", ");
  if (d.restore_ready === true) text += SEP + "restore ready";
  if (d.min_on_blocked.length) text += SEP + d.min_on_blocked.length + " min-on blocked";
  if (d.active_n === 0 && d.mode === "dryrun") text += SEP + "gate " + d.gate;
  if (d.held_reason !== null) text += SEP + "held: " + d.held_reason;
  if (d.config_error) text += SEP + "config error: " + d.config_error;
  return text;
}

function rowsForData(d) {
  if (!d) return [];
  return [
    { label: "Mode", value: d.mode },
    { label: "Gate", value: d.gate },
    { label: "Held", value: d.held_reason === null ? DASH : d.held_reason },
    { label: "Config error", value: d.config_error === null ? DASH : d.config_error },
    { label: "Loaded", value: String(d.table_n) },
    { label: "Active", value: String(d.active_n) },
    { label: "Next restore", value: d.next_restore_k === null ? DASH : d.next_restore_k },
    { label: "Restore blockers", value: d.restore_blockers.length ? d.restore_blockers.join(", ") : DASH },
    { label: "Restore ready", value: yn(d.restore_ready) },
    { label: "Last shed age", value: d.last_shed_age_s === null ? DASH : fmtSec(d.last_shed_age_s) },
    { label: "Last restore age", value: d.last_restore_age_s === null ? DASH : fmtSec(d.last_restore_age_s) },
    { label: "Settle", value: fmtSec(d.settle_s) },
    { label: "Restore cooldown", value: fmtSec(d.restore_cooldown_s) },
    { label: "Clear hold", value: fmtSec(d.clear_hold_s) },
    { label: "Max gap", value: fmtSec(d.max_gap_s) },
    { label: "As of", value: String(d.as_of) },
  ];
}

function tableRows(d) {
  if (!d) return [];
  return d.active.map(function (e) {
    return {
      shed_seq: e.shed_seq,
      shed_order: e.shed_order,
      slot: e.slot,
      k: e.k,
      label: e.label === "" ? DASH : e.label,
      dwell: fmtSec(e.dwell_s),
      min_off: fmtSec(e.min_off_s),
      min_off_remaining: fmtSec(e.min_off_remaining_s),
      min_off_met: yn(e.min_off_met),
      next_restore: e.next_restore ? "yes" : DASH,
    };
  });
}

function minOnLines(d) {
  if (!d) return [];
  return d.min_on_blocked.map(function (b) {
    return b.k + SEP + "restored " + fmtSec(b.since_restore_s) + " ago" + SEP + fmtSec(b.min_on_remaining_s) + " of " + fmtSec(b.min_on_s) + " remaining";
  });
}

function emptyNote(d) {
  if (!d || d.active.length !== 0) return "";
  if (d.gate === "no_table") return NO_TABLE_NOTE;
  return EMPTY_NOTE;
}

function buildLoadshedDryrunActiveView(state) {
  var s = state || createLoadshedDryrunActiveState();
  var view = {
    summary: PREFIX + " \u2026",
    rows: [],
    table: [],
    minOn: [],
    emptyNote: "",
    footer: FOOTER,
    kept: false,
    loading: !s.seen,
    error: null,
    opacity: 1,
    data: s.data,
    activeN: 0,
  };
  if (!s.seen) return view;
  if (s.data) {
    view.summary = summaryForData(s.data);
    view.rows = rowsForData(s.data);
    view.table = tableRows(s.data);
    view.minOn = minOnLines(s.data);
    view.emptyNote = emptyNote(s.data);
    view.activeN = s.data.active_n;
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

function createLoadshedDryrunActiveController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var nowFn = opts.nowFn || function () { return Date.now(); };
  var state = createLoadshedDryrunActiveState();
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
    try { input = await opts.fetchFn(); } catch (e) { input = catchLoadshedDryrunActive(e); }
    if (id !== seq || stopped) return;
    var now = nowFn();
    state = stepLoadshedDryrunActive(state, input, now);
    opts.onView(buildLoadshedDryrunActiveView(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, LOADSHED_ACTIVE_POLL_MS);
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
  LOADSHED_ACTIVE_POLL_MS,
  OPACITY_KEPT,
  C_PRIMARY,
  C_MUTED,
  C_SUBTLE,
  PREFIX,
  SEP,
  DASH,
  TOP_KEYS,
  ENTRY_KEYS,
  BLOCK_KEYS,
  BLOCKER_ORDER,
  MODES,
  CONFIG_ERRORS,
  FOOTER,
  exactKeys,
  normalizeLoadshedDryrunActive,
  mapLoadshedDryrunActiveHttp,
  catchLoadshedDryrunActive,
  createLoadshedDryrunActiveState,
  stepLoadshedDryrunActive,
  buildLoadshedDryrunActiveView,
  createLoadshedDryrunActiveController,
};
