/** v1.132 — read-only load-shed DRY-RUN priority table (pure validator + own 60 s controller). Display only. */
// Display only. Input = GET /loadshed/dryrun/table (magneto-api 0.134.0). No writes, no publish, no command path.

var LOADSHED_TABLE_POLL_MS = 60000;
var OPACITY_KEPT = 0.65;
var C_PRIMARY = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_SUBTLE = "#6b7280";
var PREFIX = "Load-shed table (dry run)";
var SEP = " \u00b7 ";
var DASH = "\u2014";
var ARROW = " \u2192 ";
var TOP_KEYS = ["mode", "config_error", "table_n", "held_reason", "dryrun", "entries"];
var ENTRY_KEYS = ["shed_order", "slot", "k", "label", "min_off_s", "min_on_s"];
var MODES = ["off", "dryrun"];
var BAD_REPLY = "bad reply from Magneto API";
var UNAUTH_FALLBACK = "unauthorized \u2014 check MAGNETO_API_TOKEN";
var TOKEN_UNSET = "API token not configured";
var NOTFOUND = "endpoint not found (FastAPI 404)";
var WAITING = "waiting (API 503)";
var OFFLINE = "Magneto API offline";
var FOOTER = "Read-only dry-run priority table \u2014 never-shed loads are omitted; no relays are toggled.";

function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function safeInt(v) { return typeof v === "number" && Number.isSafeInteger(v); }
function nonEmptyStr(v) { return typeof v === "string" && v.length > 0; }
function nullOrNonEmpty(v) { return v === null || nonEmptyStr(v); }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function fail() { return { ok: false }; }

function normalizeEntry(row) {
  if (!exactKeys(row, ENTRY_KEYS)) return null;
  if (!safeInt(row.shed_order) || row.shed_order < 1) return null;
  if (!safeInt(row.slot) || row.slot < 1) return null;
  if (!nonEmptyStr(row.k)) return null;
  if (typeof row.label !== "string") return null;
  if (!safeInt(row.min_off_s) || row.min_off_s < 0) return null;
  if (!safeInt(row.min_on_s) || row.min_on_s < 0) return null;
  return {
    shed_order: row.shed_order,
    slot: row.slot,
    k: row.k,
    label: row.label,
    min_off_s: row.min_off_s,
    min_on_s: row.min_on_s,
  };
}

function normalizeLoadshedDryrunTable(raw) {
  if (!exactKeys(raw, TOP_KEYS)) return fail();
  if (MODES.indexOf(raw.mode) < 0) return fail();
  if (raw.dryrun !== true) return fail();
  if (!nullOrNonEmpty(raw.config_error)) return fail();
  if (!nullOrNonEmpty(raw.held_reason)) return fail();
  if (!safeInt(raw.table_n) || raw.table_n < 0) return fail();
  if (!Array.isArray(raw.entries)) return fail();
  if (raw.mode === "off") {
    if (raw.entries.length !== 0 || raw.table_n !== 0) return fail();
  }
  if (raw.mode === "dryrun") {
    if (raw.entries.length !== raw.table_n) return fail();
  }
  var entries = [];
  var seenK = {};
  for (var i = 0; i < raw.entries.length; i++) {
    var e = normalizeEntry(raw.entries[i]);
    if (!e) return fail();
    if (i > 0 && !(e.shed_order > entries[i - 1].shed_order)) return fail();
    if (seenK[e.k]) return fail();
    seenK[e.k] = true;
    entries.push(e);
  }
  return {
    ok: true,
    data: {
      mode: raw.mode,
      config_error: raw.config_error,
      table_n: raw.table_n,
      held_reason: raw.held_reason,
      dryrun: true,
      entries: entries,
    },
  };
}

function detailOf(body) {
  if (obj(body) && typeof body.detail === "string" && body.detail.length > 0) return body.detail;
  return null;
}

function mapLoadshedDryrunTableHttp(status, body) {
  if (status === 200) {
    var n = normalizeLoadshedDryrunTable(body);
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

function catchLoadshedDryrunTable(err) {
  void err;
  return { ok: false, kind: "offline", detail: OFFLINE };
}

function createLoadshedTableState() {
  return { data: null, err: null, kept: false, updatedAt: null, seen: false };
}

function stepLoadshedTable(prev, input, now) {
  var p = prev || createLoadshedTableState();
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

function kUpper(k) {
  return typeof k === "string" ? k.toUpperCase() : "";
}

function heldDisplay(reason) {
  if (reason == null) return "none";
  if (reason === "mode_manual") return "mode manual";
  if (reason === "no_table") return "no table";
  return String(reason).replace(/_/g, " ");
}

function relayChain(entries) {
  var bits = [];
  for (var i = 0; i < entries.length; i++) bits.push(kUpper(entries[i].k));
  return bits.join(ARROW);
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

function summaryForData(d) {
  var text = PREFIX;
  if (d.mode === "off") {
    if (d.config_error) text += SEP + "off" + SEP + "config error: " + d.config_error;
    else text += SEP + "off (0 loads)";
  } else if (d.entries.length === 0) {
    text += SEP + "0 loads";
    if (d.config_error) text += SEP + "config error: " + d.config_error;
    if (d.held_reason) text += SEP + "held: " + heldDisplay(d.held_reason);
  } else {
    text += SEP + d.entries.length + " loads (" + relayChain(d.entries) + ")";
    if (d.held_reason) text += SEP + "held: " + heldDisplay(d.held_reason);
    if (d.config_error) text += SEP + "config error: " + d.config_error;
  }
  return text;
}

function emptyNote(d) {
  if (!d) return "";
  if (d.mode === "off" && d.config_error === "bad_mode") return "Invalid MAGNETO_LOADSHED mode; the dry-run priority table is empty.";
  if (d.mode === "off") return "Load-shed is off; the dry-run priority table is empty.";
  if (d.config_error === "bad_table") return "The priority table could not be parsed; no sheddable loads are shown.";
  if (d.held_reason === "no_table") return "No priority table is loaded.";
  return "The dry-run priority table is empty.";
}

function detailLine(d) {
  if (!d) return "";
  var line = "Mode: " + d.mode + SEP + "Dry-run: yes" + SEP + "Loaded: " + d.table_n + SEP + "Held: " + heldDisplay(d.held_reason);
  if (d.config_error) line += SEP + "Config error: " + d.config_error;
  return line;
}

function buildLoadshedTableView(state) {
  var s = state || createLoadshedTableState();
  var view = {
    summary: PREFIX + " \u2026",
    detail: "",
    emptyNote: "",
    footer: FOOTER,
    rows: [],
    kept: false,
    loading: !s.seen,
    error: null,
    opacity: 1,
    data: s.data,
  };
  if (!s.seen) return view;
  if (s.data) {
    view.summary = summaryForData(s.data);
    view.detail = detailLine(s.data);
    view.emptyNote = s.data.entries.length === 0 ? emptyNote(s.data) : "";
    view.rows = s.data.entries.map(function (e) {
      return {
        shed_order: e.shed_order,
        slot: e.slot,
        relay: kUpper(e.k),
        label: e.label === "" ? DASH : e.label,
        min_off: e.min_off_s + " s",
        min_on: e.min_on_s + " s",
      };
    });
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

function createLoadshedTableController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var nowFn = opts.nowFn || function () { return Date.now(); };
  var state = createLoadshedTableState();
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
    try { input = await opts.fetchFn(); } catch (e) { input = catchLoadshedDryrunTable(e); }
    if (id !== seq || stopped) return;
    var now = nowFn();
    state = stepLoadshedTable(state, input, now);
    opts.onView(buildLoadshedTableView(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, LOADSHED_TABLE_POLL_MS);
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
  LOADSHED_TABLE_POLL_MS,
  OPACITY_KEPT,
  C_PRIMARY,
  C_MUTED,
  C_SUBTLE,
  PREFIX,
  SEP,
  DASH,
  TOP_KEYS,
  ENTRY_KEYS,
  FOOTER,
  exactKeys,
  normalizeLoadshedDryrunTable,
  mapLoadshedDryrunTableHttp,
  catchLoadshedDryrunTable,
  createLoadshedTableState,
  stepLoadshedTable,
  buildLoadshedTableView,
  createLoadshedTableController,
};
