/** v1.28 (R1-web) — read-only relay state card: pure model + own 10 s controller. Display only. */
// Source: GET /telemetry/sabretooth/relays (magneto-api 0.107.0 @ 05af175; main.py:821-828,
// mqtt_cache.py:655-689). Always 200 when authorized: {status, status_link_down,
// echo_only_arming_unconfirmed: true, relays: [16 x {id, name, state, last_seen_t, from_retained, stale}]}.
// "state" is what the board REPORTS (an unarmed live16 board echoes in dry-run): never shown as verified.
// Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
var RELAYS_POLL_MS = 10000; // own setTimeout chain: never the 12 s tick, never magneto-refresh
var RELAY_IDS = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15"];
var C_ON = "#e5e7eb";
var C_ACCENT = "#7dd3fc";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_AMBER = "#f0d78c";
var OPACITY_STALE = 0.6;
var DASH = "\u2014";
var SEP = " \u00b7 ";
var HONEST = "Reported by board" + SEP + "coil not verified";
var SRC_LIVE = "live";
var SRC_RETAINED = "last known (retained)";
var UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
var TOOLTIP = "Relay state as reported by Sabretooth over MQTT (read-only). The API cannot see whether the board is armed, so ON/OFF is the board's report, not a measured coil.";

function fin(v) { return typeof v === "number" && Number.isFinite(v); }

/** API body → {ok:true, status, linkDown, relays[16]} or {ok:false, error}. Strict: 16 ids in order. */
function normalizeRelays(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.relays) || body.relays.length !== 16) {
    return { ok: false, code: 200, error: "relay state unavailable (bad payload)" };
  }
  var out = [];
  for (var i = 0; i < 16; i++) {
    var e = body.relays[i];
    if (!e || e.id !== RELAY_IDS[i] || typeof e.name !== "string") {
      return { ok: false, code: 200, error: "relay state unavailable (bad payload)" };
    }
    var st = e.state === "ON" || e.state === "OFF" ? e.state : "unknown";
    out.push({ id: e.id, name: e.name.slice(0, 24), state: st, lastSeenT: fin(e.last_seen_t) ? e.last_seen_t : null,
      retained: e.from_retained === true, stale: e.stale !== false || st === "unknown" });
  }
  var status = body.status === "online" || body.status === "offline" ? body.status : null;
  return { ok: true, status: status, linkDown: body.status_link_down === true, relays: out };
}

function createRelaysState() {
  return { data: null, error: null, code: null, seen: false };
}

/** input: normalized result ({ok:true,...} | {ok:false, code, error}) or null (fetch threw). */
function stepRelays(prev, input) {
  var p = prev || createRelaysState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : (input && typeof input.error === "string" ? input.error : "relay state unreachable");
    return { data: p.data, error: err, code: code, seen: true };
  }
  return { data: input, error: null, code: 200, seen: true };
}

function fmtAge(s) {
  if (!fin(s) || s < 0) return null;
  if (s < 60) return Math.floor(s) + " s";
  if (s < 3600) return Math.floor(s / 60) + " min";
  if (s < 86400) return Math.floor(s / 3600) + " h";
  return Math.floor(s / 86400) + " d";
}

/**
 * → {title, honest, banner:{text, tone:"amber"|"muted"}|null, summary, cells[16], greyed, empty}.
 * cell: {id, name, state, word, src, age, stale, aria}. Never "confirmed"/"verified"-positive wording.
 */
function buildRelayCard(state, nowS) {
  var s = state || createRelaysState();
  var d = s.data;
  var banner = null;
  if (!d) {
    var text = s.seen ? (s.error || "relay state unavailable") : "relay state …";
    return { title: "Relays", honest: HONEST, banner: { text: text, tone: s.error ? "amber" : "muted" }, summary: "", cells: [], greyed: false, empty: true };
  }
  var forceStale = !!s.error || d.linkDown || d.status !== "online";
  if (s.error) banner = { text: s.error + SEP + "showing last known", tone: "amber" };
  else if (d.linkDown) banner = { text: "API link to broker down" + SEP + "last known, all stale", tone: "amber" };
  else if (d.status === "offline") banner = { text: "Sabretooth offline" + SEP + "last known, all stale", tone: "amber" };
  else if (d.status == null) banner = { text: "Sabretooth status unknown" + SEP + "all stale", tone: "muted" };
  var on = 0, off = 0, unk = 0, stale = 0, unverified = 0;
  var cells = d.relays.map(function (r) {
    var st = forceStale || r.stale;
    if (r.state === "ON") on++; else if (r.state === "OFF") off++; else unk++;
    if (st) stale++;
    if (!forceStale && r.stale && r.state !== "unknown") unverified++;
    var known = r.state !== "unknown";
    var src = known ? (r.retained ? SRC_RETAINED : SRC_LIVE) : null;
    var age = known && r.lastSeenT != null ? fmtAge(nowS - r.lastSeenT) : null;
    var word = known ? r.state : DASH;
    var aria = r.name + ": " + (known ? r.state : "unknown") + (src ? ", " + src : "") + (age ? ", seen " + age + " ago" : "") + (st ? ", stale" : "") + ", reported by board";
    return { id: r.id, name: r.name, state: r.state, word: word, src: src, age: age, stale: st, aria: aria };
  });
  if (!banner && unk === 16) banner = { text: "no relay state reported yet", tone: "muted" };
  else if (!banner && unverified > 0) banner = { text: unverified + " not re-reported since reconnect" + SEP + "stale until the board republishes", tone: "muted" };
  var summary = on + " ON" + SEP + off + " OFF" + (unk ? SEP + unk + " unknown" : "") + (stale ? SEP + stale + " stale" : "");
  return { title: "Relays", honest: HONEST, banner: banner, summary: summary, cells: cells, greyed: forceStale, empty: false };
}

/** Own setTimeout chain (never the 12 s tick): fetch at start, then every RELAYS_POLL_MS; paused while hidden. */
function createRelaysController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var now = opts.nowFn || function () { return Date.now() / 1000; };
  var state = createRelaysState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    state = stepRelays(state, input);
    opts.onCard(buildRelayCard(state, now()), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, RELAYS_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export { RELAYS_POLL_MS, RELAY_IDS, C_ON, C_ACCENT, C_MUTED, C_GREY, C_AMBER, OPACITY_STALE, HONEST, SRC_LIVE, SRC_RETAINED, UNAUTH, TOOLTIP,
  normalizeRelays, createRelaysState, stepRelays, fmtAge, buildRelayCard, createRelaysController };
