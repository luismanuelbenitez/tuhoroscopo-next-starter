// Motor astral, capa 1 (2026-12-10): lugar de nacimiento → latitud, longitud y zona horaria.
//
// Lista estática armada desde GeoNames (geonames.org, licencia CC BY 4.0:
// hay que citar la fuente en la página). Todo Uruguay (1.028 centros
// poblados) + ciudades de ≥15.000 hab. de América, España, Portugal, Italia,
// Francia, Alemania y Reino Unido + ciudades de ≥100.000 hab. del mundo.
// Sin servicios externos, sin clave, sin costo.
//
// SOLO SERVIDOR: el archivo pesa ~1,7 MB y no debe llegar al navegador.
// Nunca importar desde un componente "use client"; se usa desde /api/carta/lugares.

import datos from "./datos/lugares.json";

interface Registro { n: string; d: string; p: string; la: number; lo: number; z: number; h: number; a?: string[] }

export interface Lugar {
  nombre: string;
  /** Departamento, provincia o estado. */
  region: string;
  /** Código de país ISO (UY, AR…). */
  pais: string;
  paisNombre: string;
  latitud: number;
  longitud: number;
  zona: string;
  /** "Salto, Salto, Uruguay" */
  etiqueta: string;
}

export const FUENTE_LUGARES = "Lugares: GeoNames (geonames.org), CC BY 4.0";

const base = datos as unknown as { zonas: string[]; lugares: Registro[] };
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

let indice: { r: Registro; nombre: string; palabras: string[]; alternos: string[] }[] | null = null;
function armarIndice() {
  indice ??= base.lugares.map((r) => {
    const nombre = sinTildes(r.n);
    return { r, nombre, palabras: nombre.split(/[\s-]+/), alternos: r.a ?? [] };
  });
  return indice;
}

let paises: Intl.DisplayNames | null = null;
function nombrePais(codigo: string): string {
  try {
    paises ??= new Intl.DisplayNames(["es"], { type: "region" });
    return paises.of(codigo) ?? codigo;
  } catch {
    return codigo;
  }
}

function aLugar(r: Registro): Lugar {
  const paisNombre = nombrePais(r.p);
  const partes = [r.n, r.d && r.d !== r.n ? r.d : null, paisNombre].filter(Boolean);
  return {
    nombre: r.n, region: r.d, pais: r.p, paisNombre,
    latitud: r.la, longitud: r.lo, zona: base.zonas[r.z],
    etiqueta: partes.join(", "),
  };
}

/**
 * Busca por nombre (sin importar tildes ni mayúsculas). Admite "salto, uruguay"
 * o "san carlos maldonado": lo que va después de la coma, o las palabras que
 * no calzan con el nombre, filtran por región o país.
 */
export function buscarLugares(consulta: string, limite = 8): Lugar[] {
  const q = sinTildes(consulta);
  if (q.length < 2) return [];
  const [principal, ...resto] = q.split(",").map((x) => x.trim()).filter(Boolean);
  const filtro = resto.join(" ");
  const puntaje = (e: ReturnType<typeof armarIndice>[number]): number => {
    let p = 0;
    if (e.nombre === principal) p = 100;
    else if (e.nombre.startsWith(principal)) p = 70;
    else if (e.palabras.some((w) => w.startsWith(principal))) p = 50;
    // Nombre alternativo exacto ("nueva york", "san pablo"): gana a un pueblo homónimo chico del exterior.
    else if (e.alternos.some((a) => a === principal)) p = 105;
    else if (e.alternos.some((a) => a.startsWith(principal))) p = 40;
    else return 0;
    if (filtro) {
      const contexto = `${sinTildes(e.r.d)} ${sinTildes(nombrePais(e.r.p))} ${e.r.p.toLowerCase()}`;
      if (!filtro.split(/\s+/).every((w) => contexto.includes(w))) return 0;
      p += 20;
    }
    if (e.r.p === "UY") p += 40; // el mercado es Uruguay: sus lugares van primero

    return p + Math.log10(e.r.h + 10) * 3;
  };
  return armarIndice()
    .map((e) => ({ e, p: puntaje(e) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p)
    .slice(0, limite)
    .map((x) => aLugar(x.e.r));
}
