import { NextResponse } from "next/server";
import { cartaParaMostrar, cartaPorId, sortearCarta } from "@/lib/tarotGratis/sorteo";
import { tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";
import { normalizarEmail, problemaEmail } from "@/lib/tarotGratis/email";
import {
  COOKIE_DISPOSITIVO, REGLAS, cartasDeIpHoy, cartasTotalesHoy, identidad, registrarTirada, tiradaPorDispositivo, tiradaPorEmail,
  type TiradaGuardada,
} from "@/lib/tarotGratis/registro";
import { TEMAS_GRATIS } from "@/lib/tarotGratis/temas";

// Tirada gratis (2026-12-10): saca la carta. Reglas en lib/tarotGratis/registro.ts:
// 1 por email, 1 por dispositivo, pocas por conexión por día; la ya sacada se
// muestra solo con el mismo email + misma conexión o mismo navegador.
// Sin IA, sin costo. No manda nada a nadie.
export const dynamic = "force-dynamic";

const UN_ANIO = 60 * 60 * 24 * 365;

export async function POST(req: Request) {
  if (!tiradaGratisHabilitada()) return NextResponse.json({ ok: false }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const yo = identidad(req);
  const responder = (cuerpo: unknown, status = 200) => {
    const r = NextResponse.json(cuerpo, { status });
    r.cookies.set(COOKIE_DISPOSITIVO, yo.dispositivo, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: UN_ANIO, path: "/",
    });
    return r;
  };

  const email = typeof b.email === "string" ? b.email : "";
  const problema = await problemaEmail(email);
  if (problema) return responder({ ok: false, motivo: "email", error: problema }, 400);
  const emailNorm = normalizarEmail(email);

  try {
    // 1) Este email ya sacó su carta.
    const porEmail = await tiradaPorEmail(emailNorm);
    if (porEmail) {
      if (porEmail.ip_hash === yo.ipHash || porEmail.dispositivo_hash === yo.dispHash) return responder(await respuesta(porEmail, true));
      return responder({ ok: false, motivo: "email_usado", error: "Con este email ya se sacó una carta gratis. Para volver a verla, entrá desde el mismo celular o computadora donde la sacaste." }, 409);
    }
    // 2) Este navegador ya sacó una carta (con otro email).
    if (await tiradaPorDispositivo(yo.dispHash)) {
      return responder({ ok: false, motivo: "dispositivo", error: "Ya sacaste tu carta gratis en este dispositivo. Para volver a verla, escribí el mismo email que usaste." }, 409);
    }
    // 3) Muchas cartas desde esta conexión hoy.
    if ((await cartasDeIpHoy(yo.ipHash)) >= REGLAS.maxPorIpDia) {
      return responder({ ok: false, motivo: "conexion", error: "Desde esta conexión ya se sacaron cartas gratis hoy. Probá de nuevo mañana." }, 429);
    }

    // 4) Tope total del día (freno contra robots: limita el gasto de IA).
    if ((await cartasTotalesHoy()) >= REGLAS.maxTotalDia) {
      console.warn("[tirada-gratis] tope diario total alcanzado");
      return responder({ ok: false, motivo: "conexion", error: "Hoy ya se repartieron todas las cartas gratis. Volvé mañana." }, 429);
    }

    const tema = TEMAS_GRATIS.some((t) => t.value === b.tema) ? String(b.tema) : "general";
    const trato = b.trato === "femenino" || b.trato === "masculino" ? b.trato : null;
    const { carta, invertida } = await sortearCarta();
    const tirada = await registrarTirada({
      ipHash: yo.ipHash, dispHash: yo.dispHash, email, emailNorm, aceptaMarketing: b.aceptaMarketing === true,
      cartaId: carta.id, invertida, tema, trato,
    });
    if (!tirada) return responder({ ok: false, motivo: "email_usado", error: "Con este email ya se sacó una carta gratis." }, 409);
    return responder(await respuesta(tirada, false));
  } catch (e) {
    console.error("[tirada-gratis/carta]", e);
    return responder({ ok: false, error: "No pudimos sacar tu carta. Probá de nuevo." }, 502);
  }
}

async function respuesta(t: TiradaGuardada, previa: boolean) {
  const c = await cartaPorId(t.carta_id);
  if (!c) throw new Error("carta guardada que no está en el mazo");
  return { ok: true, previa, tiradaId: t.id, tema: t.tema, carta: await cartaParaMostrar(c, t.invertida), texto: t.texto ?? null, textoOk: t.texto_ok };
}
