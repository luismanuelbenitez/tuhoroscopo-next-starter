import { NextResponse } from "next/server";
import { sortearCarta } from "@/lib/tarotGratis/sorteo";
import { tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";

// Tirada gratis (2026-12-10): sortea una carta. Sin IA, sin costo, sin escribir en la base.
export const dynamic = "force-dynamic";

export async function POST() {
  if (!tiradaGratisHabilitada()) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    return NextResponse.json({ ok: true, carta: await sortearCarta() });
  } catch (e) {
    console.error("[tirada-gratis/carta]", e);
    return NextResponse.json({ ok: false, error: "No pudimos sacar tu carta. Probá de nuevo." }, { status: 502 });
  }
}
