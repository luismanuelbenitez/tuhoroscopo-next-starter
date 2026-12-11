// Carta astral PAGA (2026-12-11): arma la carta completa de punta a punta.
// Pide las 2 partes en paralelo (vía ef_astro_laboratorio), las une, pasa el
// control y, si alguna sección falla, la hace reescribir (hasta 2 veces,
// solo lo que falló).
//
// SOLO SERVIDOR. No escribe en la base ni manda nada a nadie.

import type { CartaCalculada } from "./calculo";
import type { FichaAstral } from "./analisis";
import { llamar, MODELO_GRATIS } from "./generarGratis";
import { pedidoCompleta, pedidoReparacionCompleta, VERSION_COMPLETA, type CartaCompletaIA } from "./cartaCompleta";
import { controlarCompleta } from "./controlCompleta";
import type { OpcionesPedido, Trato } from "./resultadoGratis";

export const MODELO_COMPLETA = MODELO_GRATIS;
const OPCIONES: OpcionesPedido = { forzarHerramienta: false, estricta: true, sinRazonar: true, maxTokens: 4000 };
const MAX_REPARACIONES = 2;

export interface IntentoCompleta {
  tipo: "parte1" | "parte2" | "reparacion";
  ok: boolean;
  ms: number;
  costo: number;
  fallas: string[];
  error: string | null;
}

export interface TextoCompleta {
  version: string;
  modelo: string | null;
  /** Pasó el control. Si no, no se entrega sin revisión. */
  ok: boolean;
  resultado: CartaCompletaIA | null;
  intentos: IntentoCompleta[];
  avisos: string[];
  costo: number;
  ms: number;
}

export async function generarCartaCompleta(ficha: FichaAstral, carta: CartaCalculada, trato: Trato): Promise<TextoCompleta> {
  const t0 = Date.now();
  const op = { ...OPCIONES, trato };
  const intentos: IntentoCompleta[] = [];

  const [p1, p2] = await Promise.all([
    llamar(pedidoCompleta(ficha, carta, 1, op)),
    llamar(pedidoCompleta(ficha, carta, 2, op)),
  ]);
  intentos.push({ tipo: "parte1", ok: p1.ok, ms: p1.ms, costo: p1.costo, fallas: [], error: p1.error });
  intentos.push({ tipo: "parte2", ok: p2.ok, ms: p2.ms, costo: p2.costo, fallas: [], error: p2.error });
  let modelo = p1.modelo ?? p2.modelo;

  let actual: CartaCompletaIA | null = p1.ok && p2.ok
    ? ({ ...(p1.resultado as object), ...(p2.resultado as object) } as CartaCompletaIA)
    : null;
  let control = actual ? controlarCompleta(actual, ficha, trato) : null;

  for (let k = 0; k < MAX_REPARACIONES && control && !control.ok && actual; k++) {
    const g = await llamar(pedidoReparacionCompleta(ficha, carta, actual, control.campos, control.fallas, op));
    if (g.ok && g.resultado) actual = { ...actual, ...(g.resultado as object) } as CartaCompletaIA;
    modelo = g.modelo ?? modelo;
    const antes = control.fallas;
    control = controlarCompleta(actual, ficha, trato);
    intentos.push({ tipo: "reparacion", ok: control.ok, ms: g.ms, costo: g.costo, fallas: antes, error: g.error });
  }

  return {
    version: VERSION_COMPLETA,
    modelo,
    ok: !!control?.ok,
    resultado: actual,
    intentos,
    avisos: control?.avisos ?? [],
    costo: intentos.reduce((s, i) => s + i.costo, 0),
    ms: Date.now() - t0,
  };
}
