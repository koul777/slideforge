import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// reports는 로컬 작업물 폴더라 새로 받은 저장소에는 없다.
const roots = ["src", "scripts", "e2e", "reports"].filter((root) => existsSync(root));
const textExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".json", ".md"]);
const skipDirs = new Set([".git", ".next", ".tmp", "node_modules", "playwright-report", "test-results"]);

const forbiddenFragments = [
  "\uFFFD",
  "洹",
  "異",
  "媛",
  "寃",
  "諛",
  "留",
  "臾",
  "蹂",
  "移",
  "肄",
  "쨌",
  "?덈",
  "?쒖",
  "?먮",
  "?щ",
  "?명",
  "?낅",
  "?꾨",
  "?곗",
  "?섏",
  "?대",
  "?",
  "?쏀",
  "?띿",
  "?뺤",
];
const mojibakeQuestionPrefix = /\?(?=[\u3130-\u318F\uAC00-\uD7AF\u4E00-\u9FFF\uF900-\uFAFF])/gu;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (skipDirs.has(entry)) {
      continue;
    }

    const fullPath = path.join(dir, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      walk(fullPath, files);
      continue;
    }

    if (stats.isFile() && textExtensions.has(path.extname(entry))) {
      files.push(fullPath);
    }
  }

  return files;
}

const violations = [];

for (const root of roots) {
  for (const file of walk(path.resolve(root))) {
    if (path.relative(process.cwd(), file) === path.join("scripts", "smoke-encoding.mjs")) {
      continue;
    }

    const text = readFileSync(file, "utf8");

    for (const fragment of forbiddenFragments) {
      const index = text.indexOf(fragment);

      if (index === -1) {
        continue;
      }

      const line = text.slice(0, index).split(/\r?\n/).length;
      violations.push(`${path.relative(process.cwd(), file)}:${line} contains ${JSON.stringify(fragment)}`);
    }

    mojibakeQuestionPrefix.lastIndex = 0;
    const questionPrefixMatch = mojibakeQuestionPrefix.exec(text);

    if (questionPrefixMatch) {
      const line = text.slice(0, questionPrefixMatch.index).split(/\r?\n/).length;
      violations.push(`${path.relative(process.cwd(), file)}:${line} contains suspicious ?+Korean mojibake`);
    }
  }
}

if (violations.length > 0) {
  console.error("Detected likely mojibake or replacement characters:");
  for (const violation of violations.slice(0, 40)) {
    console.error(`- ${violation}`);
  }

  if (violations.length > 40) {
    console.error(`...and ${violations.length - 40} more`);
  }

  process.exit(1);
}

console.log(JSON.stringify({ ok: true, scannedRoots: roots }, null, 2));
