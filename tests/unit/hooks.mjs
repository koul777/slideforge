// 단위 시험에서 "@/..." 경로와 확장자 없는 경로를 src의 ts 파일로 이어 준다.
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = path.resolve(import.meta.dirname, "../../src");

registerHooks({
  resolve(specifier, context, next) {
    const base = specifier.startsWith("@/")
      ? path.join(src, specifier.slice(2))
      : specifier.startsWith(".") && context.parentURL?.startsWith("file:") && fileURLToPath(context.parentURL).startsWith(src)
        ? path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
        : null;
    const file = base && [base, `${base}.ts`, path.join(base, "index.ts")].find((name) => fs.existsSync(name) && fs.statSync(name).isFile());
    const found = next(file ? pathToFileURL(file).href : specifier, context);
    return found.url.endsWith(".ts") ? { ...found, format: "module-typescript" } : found;
  },
});
