import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminSession";
import { leerEntrada } from "@/lib/astro/entrada";
import { fichaDe } from "@/lib/astro/generarGratis";

// Carta astral (vista previa en Admin, 2026-12-10): cálculo instantáneo, sin IA y sin costo.
// Devuelve la ficha y lo que hace falta para dibujar la rueda.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false }, { status: 401 });
  const entrada = leerEntrada(await req.json().catch(() => null));
  if (typeof entrada === "string") return NextResponse.json({ ok: false, error: entrada }, { status: 400 });

  try {
    const { carta, ficha } = fichaDe(entrada.datos);
    const posiciones = Object.values(carta.posiciones)
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .map((p) => ({ punto: p.punto, longitud: p.longitud, signo: p.signo, grado: p.grado, casa: p.casa, retrogrado: p.retrogrado }));
    return NextResponse.json({
      ok: true,
      ficha,
      rueda: { posiciones, casas: carta.casas, aspectos: ficha.aspectosPrincipales.slice(0, 10) },
      avisos: { horaAmbigua: carta.horaAmbigua, horaInexistente: carta.horaInexistente },
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
