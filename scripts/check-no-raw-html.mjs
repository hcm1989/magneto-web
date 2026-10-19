#!/usr/bin/env node
/**
 * CI (v1.35, port of desktop v1.34): no raw-HTML sinks in shipped web source (app/**, lib/*, root *.ts / *.mjs; not
 * scripts/, docs/, node_modules/). Lexer only, no new deps:
 *   - a regex would hit the many "no innerHTML / no dangerouslySetInnerHTML" comments and strings, and an AST (acorn,
 *     @babel/parser) would be a new dependency, so the check lexes each file itself, like desktop's: comments,
 *     '…' / "…" strings, template literals with nested ${…}, regex literals (from the previous significant token) and,
 *     in .tsx, JSX: tags, attribute names, attribute strings, {…} expressions (recursively) and JSX text. JSX text and
 *     comments are never searched; a .tsx `<` opens JSX only where an expression may start (after `(`, `=`, `?`, `:`,
 *     `return`, `=>` …), so `a < b` and `useState<number>` stay operators. Every file must lex cleanly (L*, F2).
 * JSX spread attributes ({...x}) are pinned (J*): a spread can carry a computed ["dangerously" + "SetInnerHTML"] key.
 * Sinks (any reference, dot / bracket / string-named / JSX attribute): dangerouslySetInnerHTML, __html, innerHTML,
 *   outerHTML, insertAdjacentHTML, document.write / writeln, DOMParser / parseFromString, createContextualFragment,
 *   setHTML / setHTMLUnsafe / parseHTMLUnsafe, srcdoc / srcDoc, execCommand("insertHTML"), next/script, JSX <script>,
 *   <Script>, <iframe>, <object>, <embed>. <style> only with a module CSS constant (S*).
 * E (REAL app/page.tsx powerSparklineSvg, transpiled with the repo's own typescript, rendered with react-dom/server):
 *   same DOM as v1.31 (main 29e4bc6, frozen below), a React element and not a markup string, and a planted hostile
 *   value ('<img src=x onerror=alert(1)>') stays text.
 * Usage: node scripts/check-no-raw-html.mjs [repo-root]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const ok = (c, msg) => { n++; if (!c) fails.push(msg); };

const SINK_IDS = ["dangerouslySetInnerHTML", "__html", "innerHTML", "outerHTML", "insertAdjacentHTML", "DOMParser", "parseFromString",
  "createContextualFragment", "setHTML", "setHTMLUnsafe", "parseHTMLUnsafe", "srcdoc", "srcDoc"];
const SINK_STR = new Set([...SINK_IDS, "write", "writeln", "insertHTML", "next/script"]);
const BAD_TAGS = new Set(["script", "Script", "iframe", "object", "embed"]);
const KW_BEFORE_EXPR = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await", "default"]);

/** Lex JS / TS (and JSX when opts.jsx) into tokens {t, v, line, pos}. Returns {tokens, error}. */
export function lex(src, opts = {}) {
  const toks = [];
  let i = 0, line = 1;
  const fail = (m) => { throw new Error(m); };
  const push = (t, v, L = line, extra = {}) => toks.push({ t, v, line: L, pos: i, ...extra });
  const exprStart = () => {
    const p = toks[toks.length - 1];
    if (!p) return true;
    if (p.t === "id") return KW_BEFORE_EXPR.has(p.v);
    if (["num", "str", "tpl", "re", "jsx-end"].includes(p.t)) return false;
    return !(p.v === ")" || p.v === "]" || p.v === "}");
  };
  const ws = () => { while (i < src.length && /\s/.test(src[i])) { if (src[i] === "\n") line++; i++; } };
  const template = () => { // i is just after the opening `
    const L = line; let s = "", parts = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === "\\") { s += src[i + 1]; i += 2; continue; }
      if (c === "`") { i++; push("tpl", s, L, { whole: parts === 0 }); return; }
      if (c === "$" && src[i + 1] === "{") { push("tpl", s, L, { open: true }); s = ""; parts++; i += 2; js(true); continue; }
      if (c === "\n") line++;
      s += c; i++;
    }
    fail(`unterminated template at line ${L}`);
  };
  const element = () => { // i at <
    const L = line; i++;
    push("jsx-open", "<", L);
    if (src[i] === ">") { i++; return children("", L); }
    const m = /^[A-Za-z_$][\w$.:-]*/.exec(src.slice(i, i + 200));
    if (!m) fail(`bad JSX tag at line ${L}`);
    push("jsxtag", m[0]); i += m[0].length;
    for (;;) {
      ws();
      if (i >= src.length) fail(`unterminated JSX tag <${m[0]}> at line ${L}`);
      if (src.startsWith("/>", i)) { i += 2; push("jsx-end", m[0]); return; }
      if (src[i] === ">") { i++; return children(m[0], L); }
      if (src[i] === "{") { i++; const sp = /^\s*\.\.\.\s*([A-Za-z_$][\w$]*)?/.exec(src.slice(i, i + 100)); if (sp) push("jsxspread", sp[1] || "(expr)"); js(true); continue; }
      const a = /^[A-Za-z_$][\w$:-]*/.exec(src.slice(i, i + 200));
      if (!a) fail(`bad JSX attribute in <${m[0]}> at line ${line}`);
      push("jsxattr", a[0]); i += a[0].length; ws();
      if (src[i] !== "=") continue;
      i++; ws();
      if (src[i] === '"' || src[i] === "'") {
        const q = src[i], A = line, j = src.indexOf(q, i + 1);
        if (j < 0) fail(`unterminated JSX attribute string at line ${A}`);
        const v = src.slice(i + 1, j); line += (v.match(/\n/g) || []).length; push("str", v, A, { jsx: true }); i = j + 1;
      } else if (src[i] === "{") { i++; js(true); }
      else fail(`bad JSX attribute value at line ${line}`);
    }
  };
  const children = (name, L) => {
    for (;;) {
      if (i >= src.length) fail(`unterminated JSX element <${name}> from line ${L}`);
      if (src.startsWith("</", i)) {
        const j = src.indexOf(">", i);
        if (j < 0) fail(`unterminated closing tag at line ${line}`);
        const close = src.slice(i + 2, j).trim();
        if (close !== name) fail(`JSX </${close}> closes <${name}> (line ${L}) at line ${line}`);
        i = j + 1; push("jsx-end", name); return;
      }
      if (src[i] === "<") { element(); continue; }
      if (src[i] === "{") { i++; js(true); continue; }
      const A = line; let s = "";
      while (i < src.length && src[i] !== "<" && src[i] !== "{") { if (src[i] === "\n") line++; s += src[i++]; }
      if (s.trim()) push("jsxtext", s, A);
    }
  };
  const js = (embedded) => {
    let depth = 0; const L0 = line;
    while (i < src.length) {
      const c = src[i];
      if (c === "\n") { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") {
        const j = src.indexOf("*/", i + 2);
        if (j < 0) fail(`unterminated block comment at line ${line}`);
        line += (src.slice(i, j).match(/\n/g) || []).length; i = j + 2; continue;
      }
      if (c === "'" || c === '"') {
        const L = line, p = i; let s = ""; i++;
        while (i < src.length && src[i] !== c) {
          if (src[i] === "\n") fail(`unterminated string at line ${L}`);
          if (src[i] === "\\") { s += src[i + 1]; i += 2; continue; }
          s += src[i++];
        }
        if (i >= src.length) fail(`unterminated string at line ${L}`);
        i++; toks.push({ t: "str", v: s, line: L, pos: p }); continue;
      }
      if (c === "`") { i++; template(); continue; }
      if (c === "}") {
        if (embedded && depth === 0) { i++; return; }
        depth--; push("punc", c); i++; continue;
      }
      if (c === "{") { depth++; push("punc", c); i++; continue; }
      if (opts.jsx && c === "<" && exprStart() && /[A-Za-z_$>]/.test(src[i + 1] || "")) { element(); continue; }
      if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < src.length && /[\w$]/.test(src[j])) j++; push("id", src.slice(i, j)); i = j; continue; }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1]))) { let j = i + 1; while (j < src.length && /[\w.]/.test(src[j])) j++; push("num", src.slice(i, j)); i = j; continue; }
      if (c === "/" && exprStart()) {
        const L = line; let j = i + 1, cls = false;
        while (j < src.length) {
          const d = src[j];
          if (d === "\n") fail(`unterminated regex at line ${L}`);
          if (d === "\\") { j += 2; continue; }
          if (d === "[") cls = true; else if (d === "]") cls = false; else if (d === "/" && !cls) break;
          j++;
        }
        j++; while (j < src.length && /[a-z]/.test(src[j])) j++;
        push("re", src.slice(i, j), L); i = j; continue;
      }
      push("punc", c); i++;
    }
    if (embedded) fail(`unterminated { … } from line ${L0}`);
  };
  try { js(false); } catch (e) { return { tokens: toks, error: e.message }; }
  return { tokens: toks, error: null };
}

/** Raw-HTML sink hits in one token stream: [{kind, line}] */
export function sinks(toks) {
  const hits = [];
  for (let k = 0; k < toks.length; k++) {
    const x = toks[k], prev = toks[k - 1], prev2 = toks[k - 2];
    if (x.t === "id" && SINK_IDS.includes(x.v)) hits.push({ kind: x.v === "srcDoc" ? "srcdoc" : x.v, line: x.line });
    if (x.t === "jsxattr" && /^(dangerouslysetinnerhtml|srcdoc)$/i.test(x.v)) hits.push({ kind: x.v.toLowerCase() === "srcdoc" ? "srcdoc" : "dangerouslySetInnerHTML", line: x.line });
    if (x.t === "jsxtag" && BAD_TAGS.has(x.v)) hits.push({ kind: `<${x.v}>`, line: x.line });
    if (x.t === "id" && (x.v === "write" || x.v === "writeln") && prev && prev.v === "." && prev2 && prev2.v === "document") hits.push({ kind: "document." + x.v, line: x.line });
    if ((x.t === "str" || (x.t === "tpl" && x.whole)) && SINK_STR.has(x.v)) {
      const br = prev && prev.v === "[";
      if (x.v === "write" || x.v === "writeln") { if (br && prev2 && prev2.v === "document") hits.push({ kind: `document["${x.v}"]`, line: x.line }); }
      else if (x.v === "insertHTML") hits.push({ kind: 'execCommand("insertHTML")', line: x.line });
      else if (x.v === "next/script") hits.push({ kind: "next/script", line: x.line });
      else hits.push({ kind: br ? `["${x.v}"]` : `"${x.v}" (string-named)`, line: x.line });
    }
  }
  return hits;
}

// ---- L: lexer self-tests (comments, strings, regex, templates, JSX text are not code) ----
const T = (src, jsx = true) => { const r = lex(src, { jsx }); return r.error ? ["ERR " + r.error] : sinks(r.tokens).map((h) => h.kind); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok(same(T("// el.innerHTML = x\n/* dangerouslySetInnerHTML insertAdjacentHTML */ a = 1;"), []), "L1 comments are skipped");
ok(same(T('const s = "never innerHTML here"; const t = \'no dangerouslySetInnerHTML\';'), []), "L2 sink words inside longer strings are text, not code");
ok(same(T("const re = /innerHTML|dangerouslySetInnerHTML/g; x = a / b / c;"), []), "L3 regex literal skipped; division is not a regex");
ok(same(T("const t = `a ${ {b: 1}.b } innerHTML ${`x${y}`}`;"), []), "L4 template text (nested ${ { } } and templates) is not code");
ok(same(T("const e = <p title=\"no innerHTML\" className='x'>Don't use innerHTML // or /* this */ {/* outerHTML */ a < b ? 1 : 2}</p>;"), []), "L5 JSX text, attribute strings and {/* */} are not code; `a < b` inside {…} is an operator");
ok(same(T('const e = <div dangerouslySetInnerHTML={{ __html: s }} />;'), ["dangerouslySetInnerHTML", "__html"]), "L6 JSX dangerouslySetInnerHTML attribute found");
ok(same(T('el["innerHTML"] = s; el[`outerHTML`] = t; p = { ["dangerouslySetInnerHTML"]: x };'), ['["innerHTML"]', '["outerHTML"]', '["dangerouslySetInnerHTML"]']), "L7 bracket / computed-key form found");
ok(same(T('document.write(s); document["writeln"](s); w.write(s);'), ["document.write", 'document["writeln"]']), "L8 document.write / writeln found (other .write is not)");
ok(same(T("new DOMParser().parseFromString(s, 'text/html'); r.createContextualFragment(s); el.setHTML(s); const f = <iframe srcDoc={s} />; document.execCommand(\"insertHTML\", false, s);"), ["DOMParser", "parseFromString", "createContextualFragment", "setHTML", "<iframe>", "srcdoc", 'execCommand("insertHTML")']), "L9 DOMParser / parseFromString / createContextualFragment / setHTML / <iframe srcDoc> / execCommand found");
ok(same(T('import Script from "next/script";\nconst a = <Script id="x">{"alert(1)"}</Script>; const b = <><script>{s}</script></>;'), ["next/script", "<Script>", "<script>"]), "L10 next/script and JSX <Script> / <script> found");
ok(same(T("const [n, setN] = useState<number>(0); if (i < n && n > 2) f(x as Array<string>);"), []) && same(T("function f<T>(a: T): Map<string, T[]> { return a < 1 ? <b>x</b> : <i/>; }"), []), "L11 TS generics and comparisons are not JSX; JSX after return / ? / : is");
ok(same(T("x = 'unterminated"), ["ERR unterminated string at line 1"]) && same(T("const e = <div><span></div>;")[0].slice(0, 13), "ERR JSX </div"), "L12 lexer reports unterminated strings and mismatched JSX");
ok(same(T("el.innerHTML = s;", false), ["innerHTML"]) && same(T("const n = <T,>(x: T) => x;", false), []), "L13 .ts / .mjs mode: no JSX, sinks still found");

// ---- F: shipped source ----
const SKIP = new Set(["node_modules", ".next", ".git", "scripts", "docs", "out", "build", "coverage"]);
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const rel = d ? `${d}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.startsWith(".")) walk(rel); }
    else if (/\.(tsx?|mjs|cjs|jsx?)$/.test(e.name)) files.push(rel);
  }
};
walk("");
files.sort();
const MUST = ["app/page.tsx", "app/layout.tsx", "app/relay-state-card.tsx", "app/auto-refresh.tsx", "lib/magneto.ts", "lib/relays.mjs", "next.config.ts"];
ok(MUST.every((f) => files.includes(f)) && files.filter((f) => f.startsWith("app/")).length >= 25 && files.filter((f) => f.startsWith("lib/")).length >= 15, "F1 shipped source found (app/**, lib/*, root config): " + files.length);
const found = {};
const lexed = {};
for (const f of files) {
  const r = lex(fs.readFileSync(path.join(ROOT, f), "utf8"), { jsx: /\.[jt]sx$/.test(f) });
  ok(!r.error, `F2 ${f} lexes cleanly (${r.error})`);
  lexed[f] = r.tokens;
  for (const h of sinks(r.tokens)) (found[h.kind] ||= []).push(`${f}:${h.line}`);
}
const pub = fs.existsSync(path.join(ROOT, "public")) ? fs.readdirSync(path.join(ROOT, "public"), { recursive: true }).map(String) : [];
ok(!pub.some((f) => /\.(html?|svg|xml)$/i.test(f)), "F3 public/: no static .html / .svg / .xml markup, got " + pub.filter((f) => /\.(html?|svg|xml)$/i.test(f)));
ok(!fs.readdirSync(ROOT).some((f) => /^(middleware|instrumentation)\.[jt]s$/.test(f)) || files.some((f) => /^(middleware|instrumentation)\./.test(f)), "F4 middleware / instrumentation (if any) is scanned");

// ---- R: zero sinks, one assert per kind ----
const KINDS = ["dangerouslySetInnerHTML", "__html", "innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "document.writeln",
  "DOMParser", "parseFromString", "createContextualFragment", "setHTML", "setHTMLUnsafe", "parseHTMLUnsafe", "srcdoc",
  'execCommand("insertHTML")', "next/script", "<script>", "<Script>", "<iframe>", "<object>", "<embed>"];
for (const k of KINDS) ok(!found[k], `R ${k}: 0 in shipped source, found ${(found[k] || []).length} at ${(found[k] || []).join(" ")}`);
const other = Object.keys(found).filter((k) => !KINDS.includes(k));
ok(other.length === 0, "R bracket / string-named sinks: 0, found " + other.map((k) => `${k} at ${found[k].join(" ")}`).join("; "));

// ---- S: <style> carries only a module CSS constant with no "<" ----
const styles = [];
for (const [f, toks] of Object.entries(lexed)) toks.forEach((x, k) => {
  if (x.t === "jsxtag" && x.v === "style") styles.push({ f, line: x.line, kids: toks.slice(k + 1, k + 3).map((y) => `${y.t}:${y.v}`) });
});
ok(same(styles.map((s) => `${s.f}:${s.kids.join(",")}`), ["app/page.tsx:id:GRID_CSS,jsx-end:style", "app/relay-state-card.tsx:id:RELAY_CSS,jsx-end:style"]), "S1 exactly two <style>, children {GRID_CSS} / {RELAY_CSS} only, got " + JSON.stringify(styles));
for (const [f, name] of [["app/page.tsx", "GRID_CSS"], ["app/relay-state-card.tsx", "RELAY_CSS"]]) {
  const toks = lexed[f] || []; const k = toks.findIndex((x, j) => x.t === "id" && x.v === name && toks[j - 1] && toks[j - 1].v === "const");
  const end = k < 0 ? -1 : toks.findIndex((x, j) => j > k && x.v === ";");
  const strs = k < 0 ? [] : toks.slice(k, end).filter((x) => x.t === "str" || x.t === "tpl");
  ok(k >= 0 && strs.length > 3 && strs.every((x) => x.t === "str" && !x.v.includes("<")), `S2 ${name} is plain string literals without "<"`);
}

// ---- J: JSX spread attributes can carry a computed dangerouslySetInnerHTML key, so they are pinned ----
const spreads = [];
for (const [f, toks] of Object.entries(lexed)) for (const x of toks) if (x.t === "jsxspread") spreads.push(`${f}:{...${x.v}}`);
ok(same(spreads, ["app/bill-check-card.tsx:{...(expr)}", "app/offline-banner.tsx:{...props}"]), "J1 JSX spread attributes: only bill-check-card {...(hasBillAlert ? …)} and offline-banner {...props} (review any new one), got " + JSON.stringify(spreads));
{
  const t = lexed["lib/offline.mjs"] || []; const k = t.findIndex((x, j) => x.t === "id" && x.v === "bannerHostProps" && t[j - 1] && t[j - 1].v === "function");
  const end = k < 0 ? -1 : t.findIndex((x, j) => j > k && x.t === "id" && x.v === "function");
  const body = k < 0 ? [] : t.slice(k, end < 0 ? t.length : end);
  ok(k >= 0 && body.length > 20 && !body.some((x) => x.v === "[") && !body.some((x) => /html/i.test(x.v)), "J2 offline-banner {...props} = lib/offline.mjs bannerHostProps: plain keys (no computed key, no *html*)");
  const b = lexed["app/bill-check-card.tsx"] || []; const q = b.findIndex((x) => x.t === "jsxspread");
  ok(q >= 0 && b.slice(q + 1, q + 16).map((x) => x.v).join(" ") === '. . . ( hasBillAlert ? { data-bill-alert : 1 } : { } )', "J3 bill-check-card spread is exactly {...(hasBillAlert ? { \"data-bill-alert\": \"1\" } : {})}");
}

// ---- E: REAL powerSparklineSvg: same DOM as v1.31, a React element, hostile values stay text ----
const V131 = { // recorded on main 29e4bc6 (the old markup string) with this harness; self-closing SVG tags are empty elements
  live: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 32" width="100%" height="32" aria-hidden="true"><path d="M2.0,25.5 L29.6,2.0 L57.2,14.3" fill="none" stroke="#6ee7a8" stroke-width="1"/><circle cx="278.0" cy="30.0" r="1.5" fill="#6ee7a8"/></svg>',
  muted: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 32" width="100%" height="32" aria-hidden="true"><path d="M2.0,25.5 L29.6,2.0 L57.2,14.3" fill="none" stroke="#6b7280" stroke-width="1"/><circle cx="278.0" cy="30.0" r="1.5" fill="#6b7280"/></svg>',
  label: "min 2398 W · max 2410.5 W · now 2398 W",
};
const expand = (s) => s.replace(/<(\w+)([^<>]*?)\/>/g, "<$1$2></$1>");
const SAMPLES = [[0, 2400], [10, 2410.5], [20, 2405], [100, 2398]];
const HOSTILE = "<img src=x onerror=alert(1)>";
async function loadSpark(mutate = (s) => s) {
  const req = createRequire(path.join(ROOT, "package.json"));
  const ts = req("typescript"); const React = req("react"); const { renderToStaticMarkup } = req("react-dom/server");
  const src = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
  const toks = lexed["app/page.tsx"] || [];
  const k = toks.findIndex((x, j) => x.t === "id" && x.v === "powerSparklineSvg" && toks[j - 1] && toks[j - 1].v === "function");
  if (k < 0) throw new Error("powerSparklineSvg not found in app/page.tsx");
  let j = k + 1, d = 0;
  for (; j < toks.length; j++) { const v = toks[j].v; if (v === "(") d++; if (v === ")" && --d === 0) break; }
  let b = j + 1;
  for (; b < toks.length; b++) if (toks[b].v === "{" && toks[b].t === "punc" && ![":", "|", "&", "<", ",", "(", "="].includes(toks[b - 1].v)) break;
  let e = b; d = 0;
  for (; e < toks.length; e++) { if (toks[e].t !== "punc") continue; if (toks[e].v === "{") d++; if (toks[e].v === "}" && --d === 0) break; }
  const fn = mutate(src.slice(toks[k - 1].pos, toks[e].pos + 1));
  const out = ts.transpileModule(`import * as React from "react";\nexport ${fn}`, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", out)(req, mod, mod.exports);
  const render = (sp) => (sp && React.isValidElement(sp.svg) ? renderToStaticMarkup(sp.svg) : sp && String(sp.svg));
  return { f: mod.exports.powerSparklineSvg, render, React };
}
let S = null;
try { S = await loadSpark(); } catch (err) { ok(false, "E0 load REAL powerSparklineSvg: " + (err && err.message)); }
if (S) {
  const live = S.f(SAMPLES, false, 2398), muted = S.f(SAMPLES, true, 2398);
  ok(S.render(live) === expand(V131.live) && S.render(muted) === expand(V131.muted), "E1 sparkline DOM === v1.31 (live + muted): got " + JSON.stringify(S.render(live)));
  ok(live && live.label === V131.label && S.f([], false, null) === null, "E2 label text unchanged; no samples → null");
  ok(live && typeof live.svg !== "string" && S.React.isValidElement(live.svg), "E3 powerSparklineSvg returns a React element, not a markup string (got " + typeof (live && live.svg) + ")");
  const typed = S.render(S.f([[0, HOSTILE], [10, HOSTILE]], false, null));
  ok(typed && !/<img|onerror/.test(typed), "E4 hostile string in samples: coerced to numbers, no markup: got " + JSON.stringify(typed));
}
let P = null; // planted: hostile value in an interpolated attribute (stroke) of the REAL function
try { P = await loadSpark((fn) => fn.replace(/const stroke = [^;]+;/, `const stroke = ${JSON.stringify('#6ee7a8">' + HOSTILE + '<x y="')};`)); } catch (err) { ok(false, "E5 planted load: " + (err && err.message)); }
if (P) {
  const m = P.render(P.f(SAMPLES, false, 2398)) || "";
  ok(m.includes('stroke="#6ee7a8&quot;&gt;&lt;img src=x onerror=alert(1)&gt;&lt;x y=&quot;"') && !/<img/i.test(m), "E5 planted hostile stroke stays an escaped attribute value, no <img>: got " + JSON.stringify(m.slice(0, 260)));
}

// ---- W: wired into CI ----
const ci = fs.existsSync(path.join(ROOT, ".github/workflows/ci.yml")) ? fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8") : "";
ok(/^\s*- run: node scripts\/check-no-raw-html\.mjs\s*$/m.test(ci), "W1 ci.yml runs node scripts/check-no-raw-html.mjs");

if (fails.length) { for (const f of fails) console.log("FAIL " + f); console.log(`check-no-raw-html: ${n - fails.length}/${n}`); process.exit(1); }
console.log(`check-no-raw-html: ${n}/${n}`);
