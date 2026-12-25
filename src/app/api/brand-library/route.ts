import fs from "node:fs";
import path from "node:path";

import { NextResponse } from "next/server";

import type { BrandPreset } from "@/lib/brand-presets";
import { rejectForeignRequest } from "@/lib/local-auth-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATA_DIR = path.join(process.cwd(), "data");
const BRANDS_FILE = path.join(DATA_DIR, "team-brands.json");

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(BRANDS_FILE)) {
    fs.writeFileSync(BRANDS_FILE, JSON.stringify({ brands: [] }, null, 2), "utf8");
  }
}

function readBrands(): BrandPreset[] {
  ensureDataFile();
  const raw = JSON.parse(fs.readFileSync(BRANDS_FILE, "utf8")) as { brands?: BrandPreset[] };

  return Array.isArray(raw.brands) ? raw.brands : [];
}

function writeBrands(brands: BrandPreset[]) {
  ensureDataFile();
  fs.writeFileSync(BRANDS_FILE, JSON.stringify({ brands: brands.slice(0, 50) }, null, 2), "utf8");
}

export async function GET(request: Request) {
  const foreign = rejectForeignRequest(request);

  if (foreign) {
    return foreign;
  }

  try {
    return NextResponse.json({ brands: readBrands() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "브랜드 목록 읽기 실패";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const foreign = rejectForeignRequest(request);

  if (foreign) {
    return foreign;
  }

  try {
    const body = (await request.json()) as { preset?: BrandPreset };

    if (!body.preset?.id || !body.preset.name) {
      return NextResponse.json({ error: "preset 객체가 필요합니다." }, { status: 400 });
    }

    const existing = readBrands().filter((item) => item.id !== body.preset!.id);
    const next = [body.preset, ...existing].slice(0, 50);

    writeBrands(next);

    return NextResponse.json({ brands: next });
  } catch (error) {
    const message = error instanceof Error ? error.message : "브랜드 저장 실패";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const foreign = rejectForeignRequest(request);

  if (foreign) {
    return foreign;
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "id가 필요합니다." }, { status: 400 });
    }

    const next = readBrands().filter((item) => item.id !== id);

    writeBrands(next);

    return NextResponse.json({ brands: next });
  } catch (error) {
    const message = error instanceof Error ? error.message : "브랜드 삭제 실패";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
