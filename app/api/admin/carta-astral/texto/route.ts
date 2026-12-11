import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminSession";
import { leerEntrada } from "@/lib/astro/entrada";
import { fichaDe, generarTextoGratis } from "@/lib/astro/generarGratis";

// Carta astral (vista previa en Admin, 2026-12-10): texto del resultado gratis.
// Cada llamada usa IA (≈ US$0,015). Solo Admin; no escribe en la base.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false }, { status: 401 });
  const entrada = leerEntrada(await req.json().catch(() => null));
  if (typeof entrada === "string") return NextResponse.json({ ok: false, error: entrada }, { status: 400 });

  try {
    const { ficha } = fichaDe(entrada.datos);
    const texto = await generarTextoGratis(ficha, entrada.trato);
    return NextResponse.json({ ok: true, texto });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
