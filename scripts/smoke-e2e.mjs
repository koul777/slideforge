#!/usr/bin/env node
/**
 * SlideForge API 스모크 테스트 (OpenAI 키 없이도 라우트·빌드 검증)
 * 사용: node scripts/smoke-e2e.mjs [baseUrl]
 */
const baseUrl = process.argv[2]?.replace(/\/$/, "") || "http://localhost:3000";

const checks = [];

async function check(name, fn) {
  try {
    await fn();
    checks.push({ name, ok: true });
    console.log(`✓ ${name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    checks.push({ name, ok: false, message });
    console.error(`✗ ${name}: ${message}`);
  }
}

await check("GET / (200)", async () => {
  const res = await fetch(`${baseUrl}/`);

  if (!res.ok) {
    throw new Error(`status ${res.status}`);
  }
});

await check("GET /api/brand-library (200)", async () => {
  const res = await fetch(`${baseUrl}/api/brand-library`);

  if (!res.ok) {
    throw new Error(`status ${res.status}`);
  }

  const data = await res.json();

  if (!Array.isArray(data.brands)) {
    throw new Error("brands array missing");
  }
});

await check("POST /api/parse-brand-pptx (no file → 400)", async () => {
  const res = await fetch(`${baseUrl}/api/parse-brand-pptx`, {
    method: "POST",
    body: new FormData(),
  });

  if (res.status !== 400) {
    throw new Error(`expected 400, got ${res.status}`);
  }
});

await check("POST /api/extract-source (invalid URL → 400)", async () => {
  const res = await fetch(`${baseUrl}/api/extract-source`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "not-a-valid-url" }),
  });

  if (res.status !== 400) {
    throw new Error(`expected 400, got ${res.status}`);
  }
});

await check("POST /api/fact-check (missing slide → 400)", async () => {
  const res = await fetch(`${baseUrl}/api/fact-check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  if (res.status !== 400) {
    throw new Error(`expected 400, got ${res.status}`);
  }
});

await check("POST /api/generate-slides (empty body → 400)", async () => {
  const res = await fetch(`${baseUrl}/api/generate-slides`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  if (res.status !== 400) {
    throw new Error(`expected 400, got ${res.status}`);
  }
});

const failed = checks.filter((item) => !item.ok);

console.log(`\n${checks.length - failed.length}/${checks.length} passed`);

if (failed.length > 0) {
  process.exit(1);
}
