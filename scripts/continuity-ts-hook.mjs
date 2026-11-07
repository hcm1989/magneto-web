/**
 * Resolve @/ and transpile .ts/.tsx so the continuity behaviour check can call the real
 * fetchMystiqueContinuity and render the card. Not used by Next or CI typecheck.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const abs = path.join(root, specifier.slice(2));
    return nextResolve(pathToFileURL(abs).href, context);
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".ts") || url.endsWith(".tsx")) {
    const file = fileURLToPath(url);
    const source = fs.readFileSync(file, "utf8");
    const jsx = url.endsWith(".tsx");
    const out = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: jsx ? ts.JsxEmit.ReactJSX : ts.JsxEmit.Preserve,
      },
      fileName: file,
    }).outputText;
    return { format: "module", source: out, shortCircuit: true };
  }
  return nextLoad(url, context);
}
