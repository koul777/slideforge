import fs from "node:fs";
import { loadEnvFiles } from "./lib/load-env.mjs";

for (const file of [".env", ".env.local"]) {
  const raw = fs.readFileSync(file, "utf8");
  const hasBom = raw.charCodeAt(0) === 0xfeff;
  const line = raw.split(/\r?\n/).find((l) => l.replace(/^\uFEFF/, "").startsWith("OPENAI_API_KEY="));

  if (!line) {
    console.log(file, "no OPENAI_API_KEY line");
    continue;
  }

  const val = line.slice("OPENAI_API_KEY=".length);

  console.log(file, {
    len: val.length,
    hasBom,
    hasQuotes: /^["']/.test(val),
    hasTrailingSpace: /\s$/.test(val),
    endsWithChars: [...val.slice(-2)].map((c) => c.charCodeAt(0)),
  });
}

loadEnvFiles();
console.log("effective (Next.js: .env.local > .env):", {
  len: process.env.OPENAI_API_KEY?.length ?? 0,
  prefix: process.env.OPENAI_API_KEY?.slice(0, 7) ?? "(none)",
});
