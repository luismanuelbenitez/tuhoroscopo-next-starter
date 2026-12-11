import { NextResponse } from "next/server";
import { cartaPorId } from "@/lib/tarotGratis/sorteo";
import { generarTiradaGratis, type Trato } from "@/lib/tarotGratis/texto";
import { TEMAS_GRATIS, type TemaGratis } from "@/lib/tarotGratis/temas";
import { tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";
import { guardarTexto, identidad, tiradaPropia } from "@/lib/tarotGratis/registro";

// Tirada gratis (2026-12-10): texto de la carta (IA, ≈ US$0,008). Se genera
// UNA vez por tirada (y hay una tirada por IP); si ya existe, se devuelve el mismo.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!tiradaGratisHabilitada()) return NextResponse.json({ ok: false }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const limpiar = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "") || null;

  try {
    const yo = identidad(req);
    const tirada = typeof b.tiradaId === "string" ? await tiradaPropia(b.tiradaId, yo.ipHash, yo.dispHash) : null;
    if (!tirada) return NextResponse.json({ ok: false, error: "No encontramos tu tirada. Recargá la página." }, { status: 404 });
    if (tirada.texto) {
      return NextResponse.json({ ok: true, resultado: { ok: tirada.texto_ok ?? true, texto: tirada.texto, intentos: [], costo: 0, ms: 0, modelo: null, version: "guardado" } });
    }
    const carta = await cartaPorId(tirada.carta_id);
    if (!carta) throw new Error("carta guardada que no está en el mazo");

    const r = await generarTiradaGratis({
      carta,
      invertida: tirada.invertida,
      tema: (TEMAS_GRATIS.some((t) => t.value === tirada.tema) ? tirada.tema : "general") as TemaGratis,
      consulta: limpiar(b.consulta, 200),
      nombre: limpiar(b.nombre, 40),
      trato: (tirada.trato === "femenino" || tirada.trato === "masculino" ? tirada.trato : null) as Trato,
    });
    // Se guarda siempre (también si no pasó el control, marcado): así nunca se
    // vuelve a pagar IA por la misma tirada.
    if (r.texto) await guardarTexto(tirada.id, r);
    // En la prueba se devuelve aunque no pase el control (la página lo marca).
    // Al publicar: si !r.ok, mostrar un texto de respaldo fijo.
    return NextResponse.json({ ok: true, resultado: r });
  } catch (e) {
    console.error("[tirada-gratis/texto]", e);
    return NextResponse.json({ ok: false, error: "No pudimos interpretar tu carta. Probá de nuevo." }, { status: 502 });
  }
}
