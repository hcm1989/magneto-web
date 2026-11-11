/**
 * v1.65 r3.2: pure label plan for the monthly energy card.
 * No DOM. Widths are fixed budgets; the browser probe is the real fit check.
 */
export const GAP_PX = 4;
export const SLOTS = 12;
export const CLEAR_PX = 2;
export const VALUE_FONT_PX = 9.92;
export const TICK_FONT_PX = 9.6;
export const TICK_TRACK_EM = 0.04;
export const STAGGER_OFFSET_EM = 1.5;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EM_DASH = "\u2014";

function classEm(ch) {
  if (ch === EM_DASH) return 1;
  if (ch === " " || ch === ".") return 0.3;
  if (ch >= "0" && ch <= "9") return 0.6;
  return 0.8;
}

/** Font px times the character-class budget, plus tracking on every character. */
export function labelPx(text, fontPx, trackEm) {
  const s = typeof text === "string" ? text : "";
  let acc = 0;
  for (let i = 0; i < s.length; i++) acc = acc + classEm(s[i]) + trackEm;
  return acc * fontPx;
}

/** Slot width, or null when the list is not a usable measurement. */
export function slotPx(w) {
  if (typeof w !== "number" || !Number.isFinite(w) || w <= GAP_PX * (SLOTS - 1)) return null;
  return (w - GAP_PX * (SLOTS - 1)) / SLOTS;
}

function monthNumber(ym) {
  if (typeof ym !== "string" || ym.length < 7) return 0;
  const n = Number(ym.slice(5, 7));
  return Number.isInteger(n) ? n : 0;
}

function tickOf(ym) {
  const n = monthNumber(ym);
  const name = MONTH_NAMES[n - 1] || "";
  if (n === 1 && typeof ym === "string") return `${name} ${ym.slice(2, 4)}`;
  return name;
}

function rowOf(i) {
  return (11 - i) % 2;
}

function neighboursFit(widths, indexes, pitch) {
  for (let k = 1; k < indexes.length; k++) {
    const i = indexes[k - 1];
    const j = indexes[k];
    const need = (widths[i] + widths[j]) / 2 + CLEAR_PX;
    const have = (j - i) * pitch;
    if (need > have) return false;
  }
  return true;
}

function tickIndexes(months, mode) {
  const indexes = [];
  for (let i = 0; i < SLOTS; i++) {
    const n = monthNumber(months[i]);
    const odd = n % 2 === 1;
    const quarter = n === 1 || n === 4 || n === 7 || n === 10;
    if (mode === "all" || (mode === "odd" && odd) || (mode === "quarter" && quarter)) indexes.push(i);
  }
  return indexes;
}

function tickShownFor(months, ticks) {
  const shown = [];
  for (let i = 0; i < SLOTS; i++) {
    const n = monthNumber(months[i]);
    if (ticks === "all") shown.push(true);
    else if (ticks === "odd") shown.push(n % 2 === 1);
    else if (ticks === "quarter") shown.push(n === 1 || n === 4 || n === 7 || n === 10);
    else shown.push(false);
  }
  return shown;
}

function valueRowFor(values) {
  const rows = [];
  for (let i = 0; i < SLOTS; i++) rows.push(values === "stagger" ? rowOf(i) : 0);
  return rows;
}

/**
 * listWidthPx null (SSR, or not measured yet) is stagger/odd.
 * Values: row, else stagger, else hidden. Ticks: all, else odd, else quarter, else hidden.
 */
export function labelPlan(listWidthPx, marks, months) {
  const markList = Array.isArray(marks) ? marks : [];
  const monthList = Array.isArray(months) ? months : [];
  const slot = slotPx(listWidthPx);
  if (slot == null) {
    return {
      slot: null,
      values: "stagger",
      ticks: "odd",
      valueRow: valueRowFor("stagger"),
      tickShown: tickShownFor(monthList, "odd"),
      key: "stagger/odd",
    };
  }
  const valueWidths = [];
  const tickWidths = [];
  for (let i = 0; i < SLOTS; i++) {
    valueWidths.push(labelPx(markList[i] == null ? "" : String(markList[i]), VALUE_FONT_PX, 0));
    tickWidths.push(labelPx(tickOf(monthList[i]), TICK_FONT_PX, TICK_TRACK_EM));
  }
  const pitch = slot + GAP_PX;
  const every = [];
  for (let i = 0; i < SLOTS; i++) every.push(i);
  let values = "hidden";
  if (neighboursFit(valueWidths, every, pitch)) values = "row";
  else {
    const row0 = [];
    const row1 = [];
    for (let i = 0; i < SLOTS; i++) {
      if (rowOf(i) === 0) row0.push(i);
      else row1.push(i);
    }
    if (neighboursFit(valueWidths, row0, pitch) && neighboursFit(valueWidths, row1, pitch)) values = "stagger";
  }
  let ticks = "hidden";
  if (neighboursFit(tickWidths, tickIndexes(monthList, "all"), pitch)) ticks = "all";
  else if (neighboursFit(tickWidths, tickIndexes(monthList, "odd"), pitch)) ticks = "odd";
  else if (neighboursFit(tickWidths, tickIndexes(monthList, "quarter"), pitch)) ticks = "quarter";
  return {
    slot,
    values,
    ticks,
    valueRow: valueRowFor(values),
    tickShown: tickShownFor(monthList, ticks),
    key: `${values}/${ticks}`,
  };
}
