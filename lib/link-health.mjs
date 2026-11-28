/** v1.45 — read-only Sabretooth link-health card: pure model + own 30 s controller. Display only.
 * Source: GET /telemetry/sabretooth/link-health (magneto-api 0.111.0 @ 006c67dc, schema_version 1;
 * app/sabretooth_link.py:305-354, route app/main.py:516-533). Always 200 when authorized.
 * Read-only: GET only through /api/link-health (token stays server-side). No command path, no write
 * route, no topic strings, no MQTT. Not consumed on purpose: topic, last_live_message_at (a retained
 * replay delivered with retain=0 is stamped as live), repeat_online / repeat_offline (not a reconnect count).
 * Every string shown is built here from fixed texts, numbers and HH:MM cut from the API's ISO strings. */
import { TOKEN_UNSET, isTimeout, isTokenUnset } from "./errtext.mjs";
var LINK_HEALTH_POLL_MS = 30000; // own setTimeout chain: never the 12 s tick, never magneto-refresh
var KEEP_FAILS = 3; // failed polls: keep the last good card dimmed for up to 3 polls (90 s), then the error only
var C_ONLINE = "#6ee7a8"; // same as the Sabretooth status card (app/page.tsx)
var C_OFFLINE = "#f0a8a8";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_ACCENT = "#7dd3fc";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var ARROW = "\u2192";
var TITLE = "Sabretooth link";
var UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
var E_OLD_API = "link health needs magneto-api 0.111.0";
var E_BAD = "link health unavailable (bad payload)";
var E_SCHEMA = "link health: unsupported schema";
var E_TIMEOUT = "link health timeout";
var E_UNREACH = "link health unreachable";
var TOOLTIP_A = "Sabretooth link health from the API's memory (read-only). Counts reset when the API restarts. " +
  "A lost link can take about 75 s to show (MQTT LWT about 45 s, plus up to 30 s poll delay).";
var TOOLTIP_B = "Baselines (retained or first message after an API reconnect) are never counted.";
var TOOLTIP_T = "Time rows: online + offline + unknown = the window, each rounded down to the minute; unknown includes time before the API " +
  "started and while its broker link was down. API link down usually overlaps unknown and is not added.";
var TOOLTIP = TOOLTIP_A + " " + TOOLTIP_B;
var STATES = ["online", "offline", "stale", "unknown"];
var REASONS = ["never_seen", "api_mqtt_link_down", "not_seen_since_reconnect"];
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var LH_SUM_TOL_S = 0.1; // = lib/continuity.mjs SUM_TOLERANCE_S (one 1-dp display step)
var LH_SUM_EPS = 1e-9; // = lib/continuity.mjs SUM_EPS
var SUM_NOTE_T = "sum check: online + offline + unknown differs from the window";
var TIME_KEYS = [["online_s", "onS"], ["offline_s", "offS"], ["unknown_s", "unkS"], ["api_link_down_s", "downS"]];
var SES_MAX_S = 315360000; // 3650 days: a session is <= API uptime (memory only); above this is a bad payload, never exponent text
var BAD = {}; // sentinel: present but invalid
var ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/;

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function cnt(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function finOrNull(v) { return v === null || fin(v); }
function strOrNull(v) { return v === null || typeof v === "string"; }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

/** API ISO string (MAGNETO_TZ, or UTC if the API's zone failed) → {date, day, hm, off} | null. Strict. */
function parseIso(s) {
  if (typeof s !== "string" || s.length > 40) return null;
  var m = ISO_RE.exec(s);
  if (!m) return null;
  var mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  if (Number(m[4]) > 23 || Number(m[5]) > 59) return null; // n3: hour 0-23, minute 0-59
  return { date: m[1] + "-" + m[2] + "-" + m[3], day: Number(m[3]) + " " + MONTHS[mo - 1], hm: m[4] + ":" + m[5],
    off: m[6] === undefined ? null : m[6] === "Z" ? "+00:00" : m[6] };
}

/** HH:MM of an API time; adds the day when it is not the as_of day. "—" when unparseable. */
function fmtTime(s, asOf) {
  var t = parseIso(s);
  if (!t) return DASH;
  var a = parseIso(asOf);
  return a && a.date !== t.date ? t.day + " " + t.hm : t.hm;
}

/** v1.68: seconds -> "0m" | "under 1m" | "Nm" | "Nh Nm", floored to the minute, no days; else "—". */
function fmtSpan(s) {
  if (!fin(s) || s < 0) return DASH;
  if (s === 0) return "0m";
  if (s < 60) return "under 1m"; // not "<1m": X1 (check-link-health.mjs:217) bans "<" and ">" in the card model
  var m = Math.floor(s / 60), h = Math.floor(m / 60), mi = m - h * 60;
  return h === 0 ? mi + "m" : h + "h " + mi + "m";
}
function fmtSpanSpoken(s) {
  if (!fin(s) || s < 0) return "no data";
  if (s === 0) return "0 minutes";
  if (s < 60) return "less than 1 minute";
  var m = Math.floor(s / 60), h = Math.floor(m / 60), mi = m - h * 60;
  var u = function (k, w) { return k + " " + w + (k === 1 ? "" : "s"); };
  return h === 0 ? u(mi, "minute") : u(h, "hour") + " " + u(mi, "minute");
}

function plural(nm, one, many) { return nm + " " + (nm === 1 ? one : many); }

function fmtDur(s) {
  if (!fin(s) || s < 0) return DASH;
  if (s < 60) return Math.round(s) + " s";
  if (s < 3600) return Math.round(s / 60) + " min";
  var h = Math.floor(s / 3600), mi = Math.round((s - h * 3600) / 60);
  if (mi === 60) { h += 1; mi = 0; }
  return h + " h" + (mi ? " " + (mi < 10 ? "0" : "") + mi + " min" : "");
}

/** v1.68: absent key -> null; present: finite, >= 0 and (when cap given) <= cap, else BAD. -0 counts as 0. */
function durAt(o, k, cap) {
  if (!(k in o)) return null;
  var v = o[k];
  if (!fin(v) || v < 0 || (cap !== null && v > cap)) return BAD;
  return v === 0 ? 0 : v;
}
/** v1.68: sessions value. null -> null; absent -> null (last_s/min_s) or BAD (median_s/max_s, required since v1.45);
 * present: finite, >= 0 and <= SES_MAX_S, else BAD. */
function sesAt(o, k, required) {
  if (!(k in o)) return required ? BAD : null;
  var v = o[k];
  if (v === null) return null;
  return fin(v) && v >= 0 && v <= SES_MAX_S ? (v === 0 ? 0 : v) : BAD;
}

function normWindow(w, withSessions) {
  if (!obj(w) || !cnt(w.window_s) || !fin(w.covered_s) || typeof w.complete !== "boolean" ||
    !cnt(w.online_to_offline) || !cnt(w.offline_to_online)) return null;
  // N-G1 (Teca r2): pin 1h to 3600 and 24h to 86400. The 12 recorded fixtures already use those values.
  if (w.window_s !== (withSessions ? 86400 : 3600)) return null;
  var out = { windowS: w.window_s, coveredS: w.covered_s, complete: w.complete, o2f: w.online_to_offline, f2o: w.offline_to_online };
  var cap = w.window_s + LH_SUM_TOL_S + LH_SUM_EPS, time = {};
  for (var i = 0; i < TIME_KEYS.length; i++) {
    var v = durAt(w, TIME_KEYS[i][0], cap);
    if (v === BAD) return null;
    time[TIME_KEYS[i][1]] = v;
  }
  time.sumNote = time.onS !== null && time.offS !== null && time.unkS !== null &&
    Math.abs(time.onS + time.offS + time.unkS - w.window_s) > LH_SUM_TOL_S + LH_SUM_EPS ? SUM_NOTE_T : null;
  out.time = time;
  if (withSessions) {
    var se = w.sessions;
    if (!obj(se) || !cnt(se.complete)) return null;
    var md = sesAt(se, "median_s", true), mx = sesAt(se, "max_s", true), ls = sesAt(se, "last_s", false), mn = sesAt(se, "min_s", false);
    if (md === BAD || mx === BAD || ls === BAD || mn === BAD) return null;
    out.sessions = { complete: se.complete, medianS: md, maxS: mx, lastS: ls, minS: mn };
  }
  return out;
}

/** API body → {ok:true, ...} or {ok:false, code:200, error}. Strict on every consumed field (paper §3.2). */
function normalizeLinkHealth(body) {
  if (!obj(body)) return { ok: false, code: 200, error: E_BAD };
  if (body.schema_version !== 1) return { ok: false, code: 200, error: E_SCHEMA };
  var w = body.windows, c = body.counter, t = body.totals, a = body.api_mqtt, r = body.ring;
  if (typeof body.state !== "string" || !strOrNull(body.stale_reason) ||
    !strOrNull(body.last_known_state) || !strOrNull(body.since) || !strOrNull(body.observed_since) ||
    !obj(w) || !obj(c) || !obj(t) || !obj(a) || !obj(r)) return { ok: false, code: 200, error: E_BAD };
  var w1 = normWindow(w["1h"], false), w24 = normWindow(w["24h"], true);
  if (!w1 || !w24 || typeof c.start !== "string" || typeof c.memory_only !== "boolean" ||
    !cnt(t.baseline_messages) || !cnt(t.changed_across_api_gap) ||
    ("rejected_payloads" in t && !cnt(t.rejected_payloads)) ||
    (a.link !== "up" && a.link !== "down") || !finOrNull(a.down_for_s) ||
    !cnt(a.disconnects_total) || !cnt(a.disconnects_24h) || typeof r.truncated_24h !== "boolean") {
    return { ok: false, code: 200, error: E_BAD };
  }
  var lk = body.last_known_state === "online" || body.last_known_state === "offline" ? body.last_known_state : null;
  return {
    ok: true,
    state: STATES.indexOf(body.state) >= 0 ? body.state : "other",
    reason: body.stale_reason === null ? null : REASONS.indexOf(body.stale_reason) >= 0 ? body.stale_reason : "other",
    lastKnown: lk,
    since: body.since,
    observedSince: body.observed_since,
    asOf: typeof body.as_of === "string" ? body.as_of : null,
    start: c.start,
    memoryOnly: c.memory_only,
    w1: w1,
    w24: w24,
    baselines: t.baseline_messages,
    gap: t.changed_across_api_gap,
    rejected: "rejected_payloads" in t ? t.rejected_payloads : null, // v1.77: absent -> null; invalid already returned E_BAD
    linkDown: a.link === "down",
    downForS: a.down_for_s,
    discTotal: a.disconnects_total,
    disc24: a.disconnects_24h,
    truncated: r.truncated_24h,
    kept: cnt(r.kept) ? r.kept : null,
    cap: cnt(r.cap) ? r.cap : null,
  };
}

/** The consumed fields of a raw API body, in the API's own shape (the server sends only these to the browser,
 * and the client re-validates them with normalizeLinkHealth). */
function copyIf(o, x, keys) { for (var i = 0; i < keys.length; i++) if (keys[i] in x) o[keys[i]] = x[keys[i]]; }
function pickLinkHealth(body) {
  var w = body.windows, c = body.counter, t = body.totals, a = body.api_mqtt, r = body.ring;
  var win = function (x, withSessions) {
    var o = { window_s: x.window_s, covered_s: x.covered_s, complete: x.complete, online_to_offline: x.online_to_offline, offline_to_online: x.offline_to_online };
    copyIf(o, x, ["online_s", "offline_s", "unknown_s", "api_link_down_s"]); // v1.68: absent stays absent (normalize shows "—")
    if (withSessions) { o.sessions = { complete: x.sessions.complete, median_s: x.sessions.median_s, max_s: x.sessions.max_s };
      copyIf(o.sessions, x.sessions, ["last_s", "min_s"]); }
    return o;
  };
  return {
    schema_version: body.schema_version, as_of: body.as_of, state: body.state, stale_reason: body.stale_reason,
    last_known_state: body.last_known_state, since: body.since, observed_since: body.observed_since,
    windows: { "1h": win(w["1h"], false), "24h": win(w["24h"], true) },
    counter: { start: c.start, memory_only: c.memory_only },
    totals: (function () {
      var o = { baseline_messages: t.baseline_messages, changed_across_api_gap: t.changed_across_api_gap };
      copyIf(o, t, ["rejected_payloads"]); // v1.77: absent stays absent
      return o;
    })(),
    api_mqtt: { link: a.link, down_for_s: a.down_for_s, disconnects_total: a.disconnects_total, disconnects_24h: a.disconnects_24h },
    ring: { truncated_24h: r.truncated_24h, kept: r.kept, cap: r.cap },
  };
}

/** v1.54 (paper §5 F6): the server fetcher's catch (lib/magneto.ts) → a fixed text, in this order: timeout, then
 * bad payload when a response had arrived (responded), then the missing-token text, then unreachable.
 * Never the thrown message. */
function catchLinkHealth(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/** Error texts the card may show: fixed strings only (a proxy body can never inject text). */
function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (code === 401) return UNAUTH;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET) return e; // v1.54: + TOKEN_UNSET
  if (/^link health unavailable \(HTTP [1-5]\d\d\)$/.test(e)) return e;
  return E_UNREACH;
}

function createLinkHealthState() {
  return { data: null, error: null, code: null, fails: 0, seen: false };
}

/** input: the /api/link-health result ({ok:true, body} or {ok:false, code, error}) or null
 * (fetch threw / bad JSON). An ok body is re-validated here with the same normalizeLinkHealth (n4).
 * A failure keeps the last good data for up to KEEP_FAILS polls. */
function stepLinkHealth(prev, input) {
  var p = prev || createLinkHealthState();
  if (input && input.ok === true) input = normalizeLinkHealth(input.body);
  if (!input || input.ok !== true) {
    var fails = p.fails + 1;
    return { data: fails > KEEP_FAILS ? null : p.data, error: safeError(input), code: input && fin(input.code) ? input.code : 0, fails: fails, seen: true };
  }
  return { data: input, error: null, code: 200, fails: 0, seen: true };
}

function timeRow(label, w) {
  var t = w.time;
  return { label: label, text: "online " + fmtSpan(t.onS) + SEP + "offline " + fmtSpan(t.offS) + SEP + "unknown " + fmtSpan(t.unkS) + SEP +
    "API link down " + fmtSpan(t.downS), note: t.sumNote };
}
function timeSpoken(name, w) {
  var t = w.time;
  return "time " + name + " online " + fmtSpanSpoken(t.onS) + ", offline " + fmtSpanSpoken(t.offS) + ", unknown " + fmtSpanSpoken(t.unkS) +
    ", API link down " + fmtSpanSpoken(t.downS);
}

function windowRow(label, w, d) {
  var text = "on" + ARROW + "off " + w.o2f + SEP + "off" + ARROW + "on " + w.f2o;
  var note = null;
  if (!w.complete) {
    // Truncation (sabretooth_link.py:245) is independent of covered time: check it first.
    if (d.truncated) note = "at least (memory cap reached)";
    else note = "since " + fmtTime(d.start, d.asOf) + ", building " + label;
  }
  return { label: label, text: text, note: note };
}

/**
 * state → card model. Never an alarm colour for a count; ONLINE/OFFLINE use the status colours,
 * everything else is grey. No raw API string is ever returned.
 */
function buildLinkHealthCard(state) {
  var s = state || createLinkHealthState();
  var d = s.data;
  if (!d) {
    return { title: TITLE, empty: true, greyed: false, stateKey: "none", word: "", tone: "grey", sub: "",
      rows: [], sessions: "", api: "", apiDown: false, gap: null, rejected: null, footer: "", error: s.seen ? (s.error || E_UNREACH) : null,
      loading: !s.seen, tooltip: TOOLTIP, aria: TITLE + ": " + (s.seen ? (s.error || E_UNREACH) : "loading") };
  }
  var lk = d.lastKnown ? "last known " + d.lastKnown : null;
  var word, tone, sub, ariaState;
  if (d.state === "online" || d.state === "offline") {
    word = d.state.toUpperCase();
    tone = d.state;
    sub = d.since !== null ? "since " + fmtTime(d.since, d.asOf)
      : d.observedSince !== null ? "seen since " + fmtTime(d.observedSince, d.asOf) + SEP + "start not known"
      : "since " + DASH;
    ariaState = d.state + " " + sub;
  } else if (d.state === "stale") {
    word = "STALE";
    tone = "grey";
    var why = d.reason === "api_mqtt_link_down" ? "API broker link down" + (d.downForS !== null ? " " + fmtDur(d.downForS) : "")
      : d.reason === "not_seen_since_reconnect" ? "waiting for first status after API reconnect"
      : "stale";
    sub = why + (lk ? SEP + lk : "");
    ariaState = "stale, " + sub;
  } else if (d.state === "unknown") {
    word = "UNKNOWN";
    tone = "grey";
    sub = d.reason === "never_seen" ? "no status seen since API start " + fmtTime(d.start, d.asOf) : "state not reported";
    ariaState = "unknown, " + sub;
  } else {
    word = "UNKNOWN";
    tone = "grey";
    sub = "state not recognised";
    ariaState = "unknown, " + sub;
  }
  var r1 = windowRow("1 h", d.w1, d), r24 = windowRow("24 h", d.w24, d);
  var t1 = timeRow("Time 1 h", d.w1), t24 = timeRow("Time 24 h", d.w24);
  var se = d.w24.sessions;
  var sessions = se.complete === 0 ? "none complete yet"
    : se.complete + " complete" + SEP + "min " + fmtSpan(se.minS) + SEP + "median " + fmtSpan(se.medianS) + SEP + "max " + fmtSpan(se.maxS) + SEP + "last " + fmtSpan(se.lastS);
  var sessionsSpoken = se.complete === 0 ? "none complete yet"
    : se.complete + " complete, min " + fmtSpanSpoken(se.minS) + ", median " + fmtSpanSpoken(se.medianS) + ", max " + fmtSpanSpoken(se.maxS) + ", last " + fmtSpanSpoken(se.lastS);
  var d24 = (d.truncated ? "at least " : "") + plural(d.disc24, "disconnect", "disconnects") + " in 24 h" + (d.truncated ? " (memory cap reached)" : "");
  var api = (d.linkDown ? "down" + (d.downForS !== null ? " " + fmtDur(d.downForS) : "") : "up") + SEP + d24 + SEP + d.discTotal + " since API start";
  var gap = d.gap > 0 ? "changed across an API gap: at least " + d.gap : null;
  var rejected = d.rejected >= 1 ? "bad status payloads ignored: " + d.rejected + " since API start" : null;
  var footer = (d.memoryOnly ? "memory only" + SEP : "") + "since " + fmtTime(d.start, d.asOf);
  var off = (parseIso(d.since) || parseIso(d.observedSince) || parseIso(d.start) || parseIso(d.asOf) || {}).off;
  var tooltip = TOOLTIP_A + " Times: API clock, UTC" + (off || DASH) + " (offset from the API string). " + TOOLTIP_B + " " + TOOLTIP_T +
    " Baselines so far: " + d.baselines + "." +
    (d.kept !== null && d.cap !== null ? " Memory ring: " + d.kept + "/" + d.cap + "." : "");
  var error = s.error ? s.error + SEP + "last update " + fmtTime(d.asOf, null) : null;
  function ariaWin(name, w, row) {
    return name + " " + plural(w.o2f, "drop", "drops") + " and " + plural(w.f2o, "return", "returns") + (row.note ? ", " + row.note : "");
  }
  // v1.68 Q4 = B (Helder 18:08 WET): the time rows come first, in rows and in aria, then the count rows
  var aria = TITLE + " " + ariaState + "; " + timeSpoken("last hour", d.w1) + "; " + timeSpoken("last 24 hours", d.w24) + "; " +
    ariaWin("last hour", d.w1, r1) + "; " + ariaWin("last 24 hours", d.w24, r24) + "; sessions " + sessionsSpoken + "; API broker link " + api + (gap ? "; " + gap : "") + (rejected ? "; " + rejected : "") + (error ? "; " + error : "");
  return { title: TITLE, empty: false, greyed: !!s.error, stateKey: d.state, word: word, tone: tone, sub: sub,
    rows: [t1, t24, r1, r24], sessions: sessions, api: api, apiDown: d.linkDown, gap: gap, rejected: rejected, footer: footer, error: error,
    loading: false, tooltip: tooltip, aria: aria };
}

function wordColor(tone) {
  return tone === "online" ? C_ONLINE : tone === "offline" ? C_OFFLINE : C_GREY;
}

/** Own setTimeout chain (never the 12 s tick): fetch at start, then every LINK_HEALTH_POLL_MS; paused
 * while hidden; one fetch on visible; out-of-order replies dropped. */
function createLinkHealthController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createLinkHealthState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    state = stepLinkHealth(state, input);
    opts.onCard(buildLinkHealthCard(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, LINK_HEALTH_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export { LINK_HEALTH_POLL_MS, KEEP_FAILS, C_ONLINE, C_OFFLINE, C_NUM, C_MUTED, C_GREY, C_ACCENT, OPACITY_STALE, TITLE, UNAUTH,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, TOOLTIP, parseIso, fmtTime, fmtDur, fmtSpan, fmtSpanSpoken, LH_SUM_TOL_S, LH_SUM_EPS, SUM_NOTE_T, SES_MAX_S, normalizeLinkHealth, pickLinkHealth, safeError, catchLinkHealth,
  createLinkHealthState, stepLinkHealth, buildLinkHealthCard, wordColor, createLinkHealthController };
