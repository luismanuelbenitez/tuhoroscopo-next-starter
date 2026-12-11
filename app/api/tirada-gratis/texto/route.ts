import { NextResponse } from "next/server";
import { cartaPorId } from "@/lib/tarotGratis/sorteo";
import { generarTiradaGratis, TEMAS_GRATIS, type TemaGratis, type Trato } from "@/lib/tarotGratis/texto";
import { dentroDelTope, ipDe, tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";

// Tirada gratis (2026-12-10): texto de la carta (IA, ≈ US$0,005 por tirada).
// No escribe en la base ni manda nada a nadie.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!tiradaGratisHabilitada()) return NextResponse.json({ ok: false }, { status: 404 });
  if (!dentroDelTope(ipDe(req))) {
    return NextResponse.json({ ok: false, error: "Ya sacaste varias cartas en la última hora. Volvé a probar más tarde." }, { status: 429 });
  }

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const carta = typeof b.cartaId === "string" ? await cartaPorId(b.cartaId).catch(() => null) : null;
  if (!carta) return NextResponse.json({ ok: false, error: "Carta no válida." }, { status: 400 });
  const tema = TEMAS_GRATIS.some((t) => t.value === b.tema) ? (b.tema as TemaGratis) : "general";
  const trato: Trato = b.trato === "femenino" || b.trato === "masculino" ? b.trato : null;
  const limpiar = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "") || null;

  try {
    const r = await generarTiradaGratis({
      carta,
      invertida: b.invertida === true,
      tema,
      consulta: limpiar(b.consulta, 200),
      nombre: limpiar(b.nombre, 40),
      trato,
    });
    // En la prueba se devuelve aunque no pase el control (la página lo marca).
    // Al publicar: si !r.ok, mostrar un texto de respaldo fijo.
    return NextResponse.json({ ok: true, resultado: r });
  } catch (e) {
    console.error("[tirada-gratis/texto]", e);
    return NextResponse.json({ ok: false, error: "No pudimos interpretar tu carta. Probá de nuevo." }, { status: 502 });
  }
}
