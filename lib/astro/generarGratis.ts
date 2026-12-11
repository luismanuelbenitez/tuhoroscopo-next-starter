// Motor astral, capa 5 (2026-12-10): arma el resultado gratis de punta a punta.
// Pide el texto a la IA (vía ef_astro_laboratorio), lo pasa por el control
// y, si algún párrafo falla, lo hace reescribir (hasta 2 veces, solo lo que falló).
//
// SOLO SERVIDOR. No escribe en la base ni manda nada a nadie.

import { calcularCarta, type CartaCalculada, type DatosNacimiento } from "./calculo";
import { analizarCarta, type FichaAstral } from "./analisis";
import {
  pedidoGratis, pedidoReparacion, VERSION_GRATIS,
  type OpcionesPedido, type ResultadoGratisIA, type Trato,
} from "./resultadoGratis";
import { controlarGratis } from "./control";

export const MODELO_GRATIS = "claude-sonnet-5-5";
const PRECIO_POR_MILLON = { entrada: 2, salida: 10 }; // US$, Sonnet 5.5
const OPCIONES: OpcionesPedido = { forzarHerramienta: false, estricta: true, sinRazonar: true, maxTokens: 3000 };
const MAX_REPARACIONES = 2;

export function fichaDe(d: DatosNacimiento): { carta: CartaCalculada; ficha: FichaAstral } {
  const carta = calcularCarta(d);
  return { carta, ficha: analizarCarta(carta) };
}

export interface IntentoGratis {
  tipo: "completo" | "reparacion";
  ok: boolean;
  ms: number;
  costo: number;
  fallas: string[];
  error: string | null;
}

export interface TextoGratis {
  version: string;
  modelo: string | null;
  /** Pasó el control. Si no pasó, la página pública no debe mostrar el texto. */
  ok: boolean;
  resultado: ResultadoGratisIA | null;
  intentos: IntentoGratis[];
  costo: number;
  ms: number;
}

export async function llamar(cuerpo: Record<string, unknown>) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const secreta = process.env.SUPABASE_SECRET_KEY ?? "";
  const interna = process.env.TAROT_INTERNAL_KEY ?? "";
  if (!url || !secreta || !interna) throw new Error("faltan SUPABASE_URL, SUPABASE_SECRET_KEY o TAROT_INTERNAL_KEY");

  const t0 = Date.now();
  const r = await fetch(`${url}/functions/v1/ef_astro_laboratorio`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${secreta}`, "x-internal-key": interna },
    body: JSON.stringify({ model: MODELO_GRATIS, ...cuerpo }),
    cache: "no-store",
  });
  const j = (await r.json().catch(() => ({}))) as {
    ok?: boolean; status?: number;
    respuesta?: { model?: string; usage?: { input_tokens?: number; output_tokens?: number }; content?: { type: string; input?: unknown }[] };
  };
  const u = j.respuesta?.usage ?? {};
  const costo = ((u.input_tokens ?? 0) * PRECIO_POR_MILLON.entrada + (u.output_tokens ?? 0) * PRECIO_POR_MILLON.salida) / 1e6;
  const bloque = (j.respuesta?.content ?? []).find((b) => b.type === "tool_use");
  return {
    ok: !!j.ok,
    error: j.ok ? null : `status ${j.status ?? r.status}`,
    modelo: j.respuesta?.model ?? null,
    ms: Date.now() - t0,
    costo,
    resultado: (bloque?.input ?? null) as ResultadoGratisIA | null,
  };
}

export async function generarTextoGratis(ficha: FichaAstral, trato: Trato): Promise<TextoGratis> {
  const t0 = Date.now();
  const op = { ...OPCIONES, trato };
  const intentos: IntentoGratis[] = [];

  let g = await llamar(pedidoGratis(ficha, undefined, op));
  let actual = g.resultado;
  let control = g.ok ? controlarGratis(actual, ficha, trato) : null;
  intentos.push({ tipo: "completo", ok: !!control?.ok, ms: g.ms, costo: g.costo, fallas: control?.fallas ?? [], error: g.error });

  for (let k = 0; k < MAX_REPARACIONES && control && !control.ok && actual; k++) {
    g = await llamar(pedidoReparacion(ficha, actual, control.campos, control.fallas, op));
    if (g.ok && g.resultado) actual = { ...actual, ...g.resultado };
    control = g.ok ? controlarGratis(actual, ficha, trato) : null;
    intentos.push({ tipo: "reparacion", ok: !!control?.ok, ms: g.ms, costo: g.costo, fallas: control?.fallas ?? [], error: g.error });
  }

  const ok = !!control?.ok;
  return {
    version: VERSION_GRATIS,
    modelo: g.modelo,
    ok,
    // Se devuelve igual para revisarlo en el Admin; la página pública solo debe mostrarlo si ok.
    resultado: actual,
    intentos,
    costo: intentos.reduce((s, i) => s + i.costo, 0),
    ms: Date.now() - t0,
  };
}
