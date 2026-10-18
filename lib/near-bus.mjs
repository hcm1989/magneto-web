/**
 * v1.25: in-page store for the banner's near-limit state so the Mystique power card can show the
 * same warning with ZERO extra requests. Pure: no fetch, no timer. The banner (its own 10 s chain)
 * is the only publisher; the card line is the only subscriber.
 */
var cur = { near: null, mystiqueOffline: false };
var subs = new Set();

function publishNear(near, mystiqueOffline) {
  cur = { near: near || null, mystiqueOffline: mystiqueOffline === true };
  subs.forEach(function (f) { f(); });
}

function getNear() {
  return cur;
}

function subscribeNear(f) {
  subs.add(f);
  return function () { subs.delete(f); };
}

export { publishNear, getNear, subscribeNear };
