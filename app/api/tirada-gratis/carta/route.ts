import { NextResponse } from "next/server";
import { cartaParaMostrar, cartaPorId, sortearCarta } from "@/lib/tarotGratis/sorteo";
import { tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";
import { hashIp, ipDe, registrarTirada, tiradaDeIp } from "@/lib/tarotGratis/registro";
import { TEMAS_GRATIS } from "@/lib/tarotGratis/temas";

// Tirada gratis (2026-12-10): saca la carta. UNA por IP: si esa IP ya sacó la
// suya, devuelve la misma (con su texto si ya lo tiene). Sin IA, sin costo.
export const dynamic = "force-dynamic";

/** Solo consulta: ¿esta IP ya sacó su carta? (no sortea ni guarda nada). */
export async function GET(req: Request) {
  if (!tiradaGratisHabilitada()) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    const previa = await tiradaDeIp(hashIp(ipDe(req)));
    return NextResponse.json(previa ? await respuesta(previa, true) : { ok: true, previa: false, tiradaId: null });
  } catch (e) {
    console.error("[tirada-gratis/carta GET]", e);
    return NextResponse.json({ ok: true, previa: false, tiradaId: null });
  }
}

export async function POST(req: Request) {
  if (!tiradaGratisHabilitada()) return NextResponse.json({ ok: false }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ipHash = hashIp(ipDe(req));

  try {
    const previa = await tiradaDeIp(ipHash);
    if (previa) return NextResponse.json(await respuesta(previa, true));

    const tema = TEMAS_GRATIS.some((t) => t.value === b.tema) ? String(b.tema) : "general";
    const trato = b.trato === "femenino" || b.trato === "masculino" ? b.trato : null;
    const { carta, invertida } = await sortearCarta();
    const { tirada, nueva } = await registrarTirada({ ipHash, cartaId: carta.id, invertida, tema, trato });
    return NextResponse.json(await respuesta(tirada, !nueva));
  } catch (e) {
    console.error("[tirada-gratis/carta]", e);
    return NextResponse.json({ ok: false, error: "No pudimos sacar tu carta. Probá de nuevo." }, { status: 502 });
  }
}

async function respuesta(t: { id: string; carta_id: string; invertida: boolean; tema: string; texto: unknown; texto_ok: boolean | null }, previa: boolean) {
  const c = await cartaPorId(t.carta_id);
  if (!c) throw new Error("carta guardada que no está en el mazo");
  return { ok: true, previa, tiradaId: t.id, tema: t.tema, carta: await cartaParaMostrar(c, t.invertida), texto: t.texto ?? null, textoOk: t.texto_ok };
}
