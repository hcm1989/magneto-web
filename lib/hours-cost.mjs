/** v1.129 Mystique energy hours cost. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
 * Validator uses exactKeys at every object level (order-free key-set equality).
 * Zero tariff arithmetic: energy_eur and prices are displayed verbatim from the API.
 * Keep-last-known-dimmed on every fetch error, including 401/403, both 503s and 504.
 * Own 30 s setTimeout chain, paused while hidden. Generation + abort: a superseded abort is never a timeout.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset, httpText } from "./errtext.mjs";
import { isWaiting } from "./waiting.mjs";

var HOURS_COST_POLL_MS = 30000;
var CLIENT_TIMEOUT_MS = 10000;
var LISBON = "Europe/Lisbon";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_AMBER = "#f0d78c";
var C_ACCENT = "#7dd3fc";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Mystique energy hours \u00b7 cost \u00b7 read-only";
var CAPTION = "EUR per Europe/Lisbon hour at the energy price served by magneto-api (energy only; the standing charge is per day, so the daily cost cards stay authoritative for daily totals).";
var LOADING = "loading\u2026";
var LABEL = "hours cost";
var WAITING_WH = "no energy_wh yet (FastAPI 503)";
var WAITING_HOURS = "no energy hours yet (FastAPI 503)";
var STALE = "hours cost stale";
var LOWER_BOUND = "lower bound: some hours are partial or unmeasured";
var NO_YESTERDAY = "no yesterday data";
var NOT_MEASURED = "not measured";
var E_OLD_API = "hours cost needs magneto-api 0.133.0";
var E_BAD = "hours cost unavailable (bad payload)";
var E_SCHEMA = "hours cost: unsupported schema";
var E_TIMEOUT = "hours cost timeout";
var E_UNREACH = "hours cost unreachable";
var HTTP_RE = /^hours cost unavailable \(HTTP ([1-5][0-9][0-9])\)$/;
var ISO_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[+-][0-9]{2}:[0-9]{2}$/;
var DAY_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
var SINCE_RE = /^[0-9]{2}:[0-9]{2}$/;
var TOP_KEYS = ["schema_version", "tz", "as_of", "prices", "today", "yesterday"];
var PRICES_KEYS = ["energy_eur_per_kwh", "power_eur_per_day", "source", "vat_included", "rounding"];
var DAY_KEYS = ["day", "day_start", "total", "partial", "since", "hours_priced", "hours_unpriced", "hours_partial", "energy_eur", "lower_bound", "buckets"];
var BUCKET_KEYS = ["start", "kwh", "wh", "partial", "in_progress", "energy_eur"];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function finGe0(v) { return fin(v) && v >= 0; }
function finGt0(v) { return fin(v) && v > 0; }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function isoOk(s) {
  return typeof s === "string" && ISO_RE.test(s);
}

function cents(v) {
  if (!fin(v) || v < 0) return null;
  var c = Math.round(v * 100);
  return Math.abs(v * 100 - c) < 1e-6 ? c : null;
}

function formatEur(v) {
  if (v === null) return DASH;
  if (!fin(v)) return DASH;
  return "\u20ac" + v.toFixed(2);
}

function hourParts(start) {
  var s = String(start);
  var hh = s.length >= 13 ? s.slice(11, 13) : "";
  var off = (s.match(/([+-]\d{2}:\d{2})$/) || [])[1] || "";
  return { hh: hh, off: off };
}

function needsOffset(buckets) {
  if (!Array.isArray(buckets)) return false;
  if (buckets.length === 23 || buckets.length === 25) return true;
  var seen = {};
  var i, hh;
  for (i = 0; i < buckets.length; i++) {
    hh = hourParts(buckets[i] && buckets[i].start).hh;
    if (seen[hh]) return true;
    seen[hh] = true;
  }
  return false;
}

function hourLabel(start, showOffset) {
  var p = hourParts(start);
  var t = p.hh + ":00";
  if (showOffset && p.off) t += " (" + p.off + ")";
  return t;
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function normBucket(row, isToday, isLast) {
  if (!exactKeys(row, BUCKET_KEYS)) return null;
  if (!isoOk(row.start)) return null;
  if (!finGe0(row.kwh)) return null;
  if (!intGe0(row.wh)) return null;
  if (typeof row.partial !== "boolean" || typeof row.in_progress !== "boolean") return null;
  var unmeasured = row.wh === 0 && row.partial === true;
  if (unmeasured) {
    if (row.energy_eur !== null) return null;
  } else {
    if (!finGe0(row.energy_eur)) return null;
    if (row.wh === 0 && row.partial === false && row.energy_eur !== 0) return null;
  }
  if (row.in_progress === true) {
    if (!isToday || !isLast) return null;
  }
  return {
    start: row.start,
    kwh: row.kwh,
    wh: row.wh,
    partial: row.partial,
    in_progress: row.in_progress,
    energy_eur: row.energy_eur,
  };
}

function normDay(day, isToday) {
  if (typeof day.day !== "string" || !DAY_RE.test(day.day)) return null;
  if (!isoOk(day.day_start)) return null;
  if (!finGe0(day.total)) return null;
  if (typeof day.partial !== "boolean") return null;
  if (!(day.since === null || (typeof day.since === "string" && SINCE_RE.test(day.since)))) return null;
  if (!intGe0(day.hours_priced) || !intGe0(day.hours_unpriced) || !intGe0(day.hours_partial)) return null;
  if (!(day.energy_eur === null || finGe0(day.energy_eur))) return null;
  if (typeof day.lower_bound !== "boolean") return null;
  if (!Array.isArray(day.buckets)) return null;
  var n = day.buckets.length;
  if (isToday) {
    if (n < 1 || n > 25) return null;
  } else {
    if (n < 23 || n > 25) return null;
  }
  var out = [], i, row, priced = 0, partialN = 0, sumC = 0, c;
  for (i = 0; i < n; i++) {
    row = normBucket(day.buckets[i], isToday, i === n - 1);
    if (!row) return null;
    if (!isToday && row.in_progress === true) return null;
    if (row.energy_eur !== null) {
      priced += 1;
      c = cents(row.energy_eur);
      if (c === null) return null;
      sumC += c;
    }
    if (row.partial === true) partialN += 1;
    out.push(row);
  }
  if (day.hours_priced !== priced) return null;
  if (day.hours_unpriced !== n - priced) return null;
  if (day.hours_partial !== partialN) return null;
  if (day.lower_bound !== (day.hours_unpriced > 0 || day.hours_partial > 0)) return null;
  if ((day.energy_eur === null) !== (priced === 0)) return null;
  if (priced > 0) {
    c = cents(day.energy_eur);
    if (c === null || c !== sumC) return null;
  }
  return {
    day: day.day,
    day_start: day.day_start,
    total: day.total,
    partial: day.partial,
    since: day.since,
    hours_priced: day.hours_priced,
    hours_unpriced: day.hours_unpriced,
    hours_partial: day.hours_partial,
    energy_eur: day.energy_eur,
    lower_bound: day.lower_bound,
    buckets: out,
  };
}

function normalizeHoursCost(body) {
  if (!obj(body)) return bad();
  if (!Number.isInteger(body.schema_version)) return bad();
  if (body.schema_version !== 1) return schema();
  if (!exactKeys(body, TOP_KEYS)) return bad();
  if (body.tz !== LISBON) return bad();
  if (!isoOk(body.as_of)) return bad();
  if (!exactKeys(body.prices, PRICES_KEYS)) return bad();
  var pr = body.prices;
  if (!finGt0(pr.energy_eur_per_kwh) || !finGt0(pr.power_eur_per_day)) return bad();
  if (pr.source !== "bill_check" || pr.vat_included !== false) return bad();
  if (typeof pr.rounding !== "string" || pr.rounding.length === 0) return bad();
  if (!exactKeys(body.today, DAY_KEYS)) return bad();
  var today = normDay(body.today, true);
  if (!today) return bad();
  var yesterday = null;
  if (body.yesterday !== null) {
    if (!exactKeys(body.yesterday, DAY_KEYS)) return bad();
    yesterday = normDay(body.yesterday, false);
    if (!yesterday) return bad();
  }
  return {
    ok: true,
    body: {
      schema_version: 1,
      tz: LISBON,
      as_of: body.as_of,
      prices: {
        energy_eur_per_kwh: pr.energy_eur_per_kwh,
        power_eur_per_day: pr.power_eur_per_day,
        source: pr.source,
        vat_included: pr.vat_included,
        rounding: pr.rounding,
      },
      today: today,
      yesterday: yesterday,
    },
  };
}

function mapHoursCostHttp(status, detail) {
  if (status === 401 || status === 403) return { ok: false, code: 401, error: UNAUTH };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 503 && detail === "no energy_wh yet") return { ok: false, code: 503, error: WAITING_WH };
  if (status === 503 && detail === "no energy hours yet") return { ok: false, code: 503, error: WAITING_HOURS };
  if (status === 504) return { ok: false, code: 504, error: STALE, stale: true };
  if (typeof status === "number" && status !== 200) return { ok: false, code: status, error: httpText("hours cost", status) };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchHoursCost(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (input && input.kind === "token_unset") return TOKEN_UNSET;
  if (code === 401) return UNAUTH;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET || e === UNAUTH || e === WAITING_WH || e === WAITING_HOURS || e === STALE) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function createHoursCostState() {
  return { data: null, error: null, code: null, seen: false, kept: false, stale: false };
}

function stepHoursCost(prev, input) {
  var p = prev || createHoursCostState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : safeError(input);
    if (input && input.kind === "token_unset") err = TOKEN_UNSET;
    return { data: p.data, error: err, code: code, seen: true, kept: !!p.data, stale: !!(input && input.stale) };
  }
  var n = normalizeHoursCost(input.body);
  if (!n.ok) {
    return { data: p.data, error: n.error, code: n.code, seen: true, kept: !!p.data, stale: false };
  }
  return { data: n.body, error: null, code: 200, seen: true, kept: false, stale: false };
}

function rowView(bucket, showOffset, maxEur) {
  var label = hourLabel(bucket.start, showOffset);
  var eur = formatEur(bucket.energy_eur);
  var chips = [];
  if (bucket.partial) chips.push("partial");
  if (bucket.in_progress) chips.push("in progress");
  var unmeasured = bucket.energy_eur === null;
  var measuredZero = bucket.energy_eur === 0;
  var pct = 0;
  if (!unmeasured && fin(maxEur) && maxEur > 0) pct = Math.round((bucket.energy_eur / maxEur) * 100);
  if (pct > 100) pct = 100;
  var aria = unmeasured ? (label + ", " + NOT_MEASURED) : (label + ", " + bucket.wh + " Wh, " + eur);
  var text = label + SEP + bucket.wh + " Wh" + SEP + eur + (chips.length ? SEP + chips.join(SEP) : "");
  return {
    start: bucket.start,
    label: label,
    wh: bucket.wh,
    energy_eur: bucket.energy_eur,
    eur: eur,
    chips: chips,
    unmeasured: unmeasured,
    measuredZero: measuredZero,
    pct: pct,
    dashed: unmeasured,
    text: text,
    aria: aria,
  };
}

function dayView(id, day) {
  if (!day) {
    return {
      id: id,
      missing: true,
      summary: NO_YESTERDAY,
      note: null,
      lowerBound: false,
      rows: [],
      bars: [],
    };
  }
  var showOffset = needsOffset(day.buckets);
  var maxEur = 0, i, v;
  for (i = 0; i < day.buckets.length; i++) {
    v = day.buckets[i].energy_eur;
    if (v !== null && fin(v) && v > maxEur) maxEur = v;
  }
  var rows = [];
  for (i = 0; i < day.buckets.length; i++) rows.push(rowView(day.buckets[i], showOffset, maxEur));
  var summary = day.day + SEP + "energy " + formatEur(day.energy_eur) + SEP +
    day.hours_priced + " priced" + SEP +
    day.hours_unpriced + " unpriced" + SEP +
    day.hours_partial + " partial";
  if (day.since) summary += SEP + "since " + day.since;
  var note = null;
  if (day.buckets.length === 25) note = "25 h day (clocks back)";
  if (day.buckets.length === 23) note = "23 h day (clocks forward)";
  return {
    id: id,
    missing: false,
    day: day.day,
    summary: summary,
    note: note,
    lowerBound: day.lower_bound === true,
    lowerBoundText: day.lower_bound === true ? LOWER_BOUND : null,
    rows: rows,
    bars: rows,
    energy: formatEur(day.energy_eur),
  };
}

function priceLine(prices) {
  return "energy " + prices.energy_eur_per_kwh + " \u20ac/kWh" + SEP +
    "standing charge " + prices.power_eur_per_day + " \u20ac/day (not per hour)" + SEP +
    "no VAT";
}

function collectStrings(card) {
  var bits = [card.title, card.caption, card.price, card.message, card.error, card.aria, card.today && card.today.summary, card.yesterday && card.yesterday.summary];
  var i, j, day;
  if (card.badges) for (i = 0; i < card.badges.length; i++) bits.push(card.badges[i].text);
  var days = [card.today, card.yesterday];
  for (i = 0; i < days.length; i++) {
    day = days[i];
    if (!day) continue;
    bits.push(day.note, day.lowerBoundText, day.summary);
    if (day.rows) for (j = 0; j < day.rows.length; j++) bits.push(day.rows[j].text, day.rows[j].aria, day.rows[j].label, day.rows[j].eur);
  }
  return bits;
}

function buildHoursCostCard(state) {
  var s = state || createHoursCostState();
  var d = s.data;
  var base = {
    title: TITLE,
    caption: CAPTION,
    price: null,
    badges: [],
    today: null,
    yesterday: null,
    message: null,
    error: null,
    kept: false,
    dim: false,
    loading: false,
    empty: true,
    waiting: false,
    stale: false,
    stateKey: "loading",
    aria: TITLE,
  };
  if (!d) {
    if (!s.seen) {
      base.loading = true;
      base.message = LOADING;
      base.stateKey = "loading";
      base.aria = TITLE + SEP + LOADING;
      base.badges = [{ id: "loading", text: "loading" }];
      return base;
    }
    base.error = s.error || E_UNREACH;
    base.message = base.error;
    base.waiting = isWaiting(base.error);
    base.stale = !!s.stale || base.error === STALE;
    base.stateKey = base.waiting ? "waiting" : base.stale ? "stale" : "error";
    base.badges = [{ id: base.stateKey, text: base.stateKey }];
    base.aria = TITLE + SEP + base.error;
    return base;
  }
  var badges = [];
  if (s.kept) badges.push({ id: "kept", text: "kept" });
  if (s.error) {
    var bid = isWaiting(s.error) ? "waiting" : (s.stale || s.error === STALE) ? "stale" : "error";
    badges.push({ id: bid, text: bid });
  }
  var today = dayView("today", d.today);
  var yesterday = d.yesterday === null ? dayView("yesterday", null) : dayView("yesterday", d.yesterday);
  if (today.lowerBound) badges.push({ id: "today_lower_bound", text: LOWER_BOUND });
  var error = s.error || null;
  var waiting = isWaiting(error);
  var stale = !!s.stale || error === STALE;
  var stateKey = s.error ? (s.kept ? "kept" : waiting ? "waiting" : stale ? "stale" : "error") : "ok";
  var price = priceLine(d.prices);
  var aria = TITLE + SEP + today.summary + SEP + yesterday.summary + (error ? SEP + error : "");
  return {
    title: TITLE,
    caption: CAPTION,
    price: price,
    badges: badges,
    today: today,
    yesterday: yesterday,
    message: null,
    error: error,
    kept: !!s.kept,
    dim: !!s.error,
    loading: false,
    empty: false,
    waiting: waiting,
    stale: stale,
    stateKey: stateKey,
    aria: aria,
  };
}

function createHoursCostPoller(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createHoursCostState();
  var timer;
  var gen = 0;
  var current = null;
  var inflight = false;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };

  function emit() { opts.onCard(buildHoursCostCard(state), state); }

  async function issue() {
    if (stopped) return;
    if (inflight) return;
    inflight = true;
    var id = ++gen;
    if (current) current.abort();
    var ac = new AbortController();
    current = ac;
    var timedOut = false;
    var timeoutSignal = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
    var onTimeout = function () { timedOut = true; ac.abort(); };
    if (timeoutSignal.aborted) onTimeout();
    else timeoutSignal.addEventListener("abort", onTimeout);
    var input = null;
    var threw = null;
    try {
      input = await opts.fetchFn(ac.signal);
    } catch (e) {
      threw = e;
    }
    timeoutSignal.removeEventListener("abort", onTimeout);
    inflight = false;
    if (id !== gen || stopped) return;
    if (threw) {
      if (timedOut || (threw && threw.name === "TimeoutError")) input = { ok: false, code: 0, error: E_TIMEOUT };
      else if (threw && threw.name === "AbortError") input = { ok: false, code: 0, error: E_UNREACH };
      else input = { ok: false, code: 0, error: catchHoursCost(threw, false) };
    }
    state = stepHoursCost(state, input);
    emit();
  }

  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await issue();
      schedule();
    }, HOURS_COST_POLL_MS);
  };

  var kick = async function () { clearT(timer); await issue(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };

  return {
    start: async function () {
      stopped = false;
      if (doc) doc.addEventListener("visibilitychange", onVis);
      await kick();
    },
    stop: function () {
      stopped = true;
      gen += 1;
      clearT(timer);
      if (current) current.abort();
      inflight = false;
      if (doc) doc.removeEventListener("visibilitychange", onVis);
    },
    getState: function () { return state; },
    get gen() { return gen; },
  };
}

export {
  HOURS_COST_POLL_MS, CLIENT_TIMEOUT_MS, LISBON, C_NUM, C_MUTED, C_GREY, C_AMBER, C_ACCENT,
  OPACITY_STALE, TITLE, CAPTION, LOADING, LABEL, WAITING_WH, WAITING_HOURS, STALE, LOWER_BOUND,
  NO_YESTERDAY, NOT_MEASURED, UNAUTH, TOKEN_UNSET, E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH,
  TOP_KEYS, PRICES_KEYS, DAY_KEYS, BUCKET_KEYS,
  exactKeys, formatEur, normalizeHoursCost, mapHoursCostHttp, catchHoursCost, safeError,
  createHoursCostState, stepHoursCost, buildHoursCostCard, createHoursCostPoller, collectStrings,
};
