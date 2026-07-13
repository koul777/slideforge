#!/usr/bin/env node

// Run against a separately started local server:
//   npm run dev
//   npm run smoke
const baseUrl = process.argv[2]?.replace(/\/$/, "") || "http://127.0.0.1:3000";
const checks = [];

async function check(name, fn) {
  try {
    await fn();
    checks.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    checks.push({ name, ok: false, message });
    console.error(`FAIL ${name}: ${message}`);
  }
}

await check("GET / returns 200", async () => {
  const response = await fetch(`${baseUrl}/`);
  if (!response.ok) throw new Error(`expected 200, got ${response.status}`);
});

await check("GET /api/brand-library returns brands", async () => {
  const response = await fetch(`${baseUrl}/api/brand-library`);
  if (!response.ok) throw new Error(`expected 200, got ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.brands)) throw new Error("brands array missing");
});

await check("POST /api/parse-brand-pptx rejects an empty form", async () => {
  const response = await fetch(`${baseUrl}/api/parse-brand-pptx`, {
    method: "POST",
    body: new FormData(),
  });
  if (response.status !== 400) {
    throw new Error(`expected 400, got ${response.status}`);
  }
});

await check("POST /api/extract-source rejects an invalid URL", async () => {
  const response = await fetch(`${baseUrl}/api/extract-source`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "not-a-valid-url" }),
  });
  if (response.status !== 400) {
    throw new Error(`expected 400, got ${response.status}`);
  }
});

await check("POST /api/fact-check rejects a missing slide", async () => {
  const response = await fetch(`${baseUrl}/api/fact-check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (response.status !== 400) {
    throw new Error(`expected 400, got ${response.status}`);
  }
});

await check("POST /api/generate-slides rejects an empty body", async () => {
  const response = await fetch(`${baseUrl}/api/generate-slides`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (response.status !== 400) {
    throw new Error(`expected 400, got ${response.status}`);
  }
});

const failed = checks.filter((item) => !item.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);

if (failed.length > 0) process.exit(1);
