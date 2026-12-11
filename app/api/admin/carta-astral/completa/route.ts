import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminSession";
import { leerEntrada } from "@/lib/astro/entrada";
import { fichaDe } from "@/lib/astro/generarGratis";
import { generarCartaCompleta } from "@/lib/astro/generarCompleta";

// Carta astral (vista previa en Admin, 2026-12-11): carta COMPLETA (la paga).
// Cada llamada usa IA (≈ US$0,04–0,06). Solo Admin; no escribe en la base.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false }, { status: 401 });
  const entrada = leerEntrada(await req.json().catch(() => null));
  if (typeof entrada === "string") return NextResponse.json({ ok: false, error: entrada }, { status: 400 });
  try {
    const { carta, ficha } = fichaDe(entrada.datos);
    const texto = await generarCartaCompleta(ficha, carta, entrada.trato);
    return NextResponse.json({ ok: true, texto });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
