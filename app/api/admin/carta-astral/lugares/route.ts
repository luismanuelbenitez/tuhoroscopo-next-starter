import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminSession";
import { buscarLugares } from "@/lib/astro/lugares";

// Carta astral (vista previa en Admin, 2026-12-10): buscador de lugares de nacimiento.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return NextResponse.json({ ok: true, lugares: buscarLugares(q.slice(0, 80), 8) });
}
