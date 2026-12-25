// 고치기 전과 후를 번갈아 재서 가운데 값을 낸다. node tests/measure/compare-speed.mjs --base .base --work . --port 4284 --rounds 7 --out .tmp/speed.json
import fs from "node:fs";
import path from "node:path";
import { post, startApp } from "./lib/server.mjs";
import { decks } from "./cases.dev.mjs";
import { partSpeed } from "./measure-ui.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((a) => a.trim().split(/\s+/)));
const port = Number(args.port ?? 4284);
const rounds = Number(args.rounds ?? 7);
const deckBody = (deck) => ({ slides: deck.slides, theme: deck.theme, font: deck.font, title: deck.name, slideSize: "wide", includeNotes: true, embedFonts: true, deckRenderMode: "editable" });
const median = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const runs = { base: [], work: [] };
const apps = { base: await startApp({ root: path.resolve(args.base ?? ".base"), port }), work: await startApp({ root: path.resolve(args.work ?? "."), port: port + 1 }) };
// 맥이 붐비면 한 번에 다 못 재므로 잰 값을 --log에 이어 쌓고, 가운데 값은 쌓인 전체로 낸다.
const log = args.log ?? ".tmp/speed.jsonl";
fs.mkdirSync(path.dirname(log), { recursive: true });
try {
  for (let i = 0; i <= rounds; i += 1) {
    const pair = {};
    for (const key of i % 2 ? ["base", "work"] : ["work", "base"]) pair[key] = (await partSpeed({ app: apps[key], decks, deckBody, post })).summary;
    if (i > 0) fs.appendFileSync(log, `${JSON.stringify(pair)}\n`); // 첫 바퀴는 준비 운동이라 버린다
  }
} finally { await Promise.all([apps.base.stop(), apps.work.stop()]); }
for (const line of fs.readFileSync(log, "utf8").trim().split("\n")) { const pair = JSON.parse(line); runs.base.push(pair.base); runs.work.push(pair.work); }
const out = {};
for (const metric of Object.keys(runs.base[0])) out[metric] = { base: median(runs.base.map((r) => r[metric])), work: median(runs.work.map((r) => r[metric])), baseAll: runs.base.map((r) => r[metric]), workAll: runs.work.map((r) => r[metric]) };
if (args.out) fs.writeFileSync(args.out, `${JSON.stringify({ rounds: runs.base.length, at: new Date().toISOString(), metrics: out }, null, 2)}\n`);
for (const [k, v] of Object.entries(out)) console.log(k, `가운데 값: 기준 ${v.base} / 지금 ${v.work}`, `가장 빠른 값: 기준 ${Math.min(...v.baseAll)} / 지금 ${Math.min(...v.workAll)}`);
process.exit(0);
