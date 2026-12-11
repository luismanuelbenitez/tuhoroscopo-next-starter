// Motor astral, capa 1 (2026-12-10): cálculo astronómico de la carta natal.
//
// - Posiciones: astronomy-engine (licencia MIT). Geocéntricas aparentes
//   (con tiempo de luz y aberración), en la eclíptica verdadera de la fecha:
//   el zodíaco tropical que usan astro-seek y la astrología occidental.
// - Ascendente, Medio Cielo y casas Placidus: cálculo propio (este archivo).
//   Si la latitud pasa el círculo polar, Placidus no existe: se usa Porfirio.
// - Nodo Norte: nodo medio (fórmula de Meeus).
// - Validado contra Swiss Ephemeris (solo como referencia de prueba local,
//   no se distribuye): ver docs/modules/carta-astral-motor.md.
//
// Sin hora de nacimiento: no hay Ascendente, Medio Cielo ni casas; las
// posiciones se calculan al mediodía local y se marca si la Luna cambió de
// signo ese día.

import {
  Body, GeoVector, Ecliptic, MakeTime, SiderealTime, e_tilt,
} from "astronomy-engine";
import {
  PLANETAS, distancia, normalizar, signoDeLongitud, gradoEnSigno,
  type Planeta, type Punto, type Signo,
} from "./zodiaco";
import { horaLocalAUtc } from "./zonaHoraria";

export interface DatosNacimiento {
  /** "AAAA-MM-DD" */
  fecha: string;
  /** "HH:MM" o null si no la sabe. */
  hora: string | null;
  latitud: number;
  /** Este positivo (Montevideo: -56,19). */
  longitud: number;
  /** Zona IANA del lugar, p. ej. "America/Montevideo". */
  zona: string;
}

export interface Posicion {
  punto: Punto;
  longitud: number;
  signo: Signo;
  grado: number;
  /** Grados por día (negativo = retrógrado). Null en Ascendente y Medio Cielo. */
  velocidad: number | null;
  retrogrado: boolean;
  /** Casa 1–12, o null sin hora. */
  casa: number | null;
}

export type TipoAspecto = "conjuncion" | "sextil" | "cuadratura" | "trigono" | "oposicion";

export interface Aspecto {
  a: Punto;
  b: Punto;
  tipo: TipoAspecto;
  /** Diferencia con el aspecto exacto, en grados. */
  orbe: number;
  /** Orbe máximo permitido para este par (para medir qué tan exacto es). */
  orbeMaximo: number;
}

export interface CartaCalculada {
  entrada: DatosNacimiento;
  conHora: boolean;
  /** Instante usado (UTC). Sin hora: mediodía local. */
  utc: string;
  desfaseMin: number;
  horaAmbigua: boolean;
  horaInexistente: boolean;
  posiciones: Record<Punto, Posicion | null>;
  /** Cúspides 1–12 (índice 0 = casa 1). Null sin hora. */
  casas: number[] | null;
  sistemaCasas: "placidus" | "porfirio" | null;
  aspectos: Aspecto[];
  /** Sin hora: signos de la Luna al comenzar y al terminar el día (si difieren, es incierta). */
  lunaDelDia: { inicio: Signo; fin: Signo } | null;
}

const RAD = Math.PI / 180;
const sen = (g: number) => Math.sin(g * RAD);
const cos = (g: number) => Math.cos(g * RAD);
const tan = (g: number) => Math.tan(g * RAD);
const asenG = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
const atan2G = (y: number, x: number) => normalizar(Math.atan2(y, x) / RAD);

const CUERPO: Record<Planeta, Body> = {
  sol: Body.Sun, luna: Body.Moon, mercurio: Body.Mercury, venus: Body.Venus, marte: Body.Mars,
  jupiter: Body.Jupiter, saturno: Body.Saturn, urano: Body.Uranus, neptuno: Body.Neptune, pluton: Body.Pluto,
};

/** Longitud eclíptica geocéntrica aparente, de la fecha. */
function longitudPlaneta(p: Planeta, fecha: Date): number {
  return normalizar(Ecliptic(GeoVector(CUERPO[p], fecha, true)).elon);
}

/** Nodo Norte medio (Meeus, Astronomical Algorithms, 47.7). */
function longitudNodoMedio(fecha: Date): number {
  const T = MakeTime(fecha).tt / 36525;
  return normalizar(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441 - (T * T * T * T) / 60616000);
}

function velocidad(fn: (d: Date) => number, fecha: Date): number {
  const h = 6 * 3600_000; // ±6 horas
  const antes = fn(new Date(fecha.getTime() - h));
  const despues = fn(new Date(fecha.getTime() + h));
  let d = despues - antes;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d * 2; // grados por día
}

interface Angulos { asc: number; mc: number; ramc: number; oblicuidad: number }

function angulos(fecha: Date, latitud: number, longitud: number): Angulos {
  const tiempo = MakeTime(fecha);
  const oblicuidad = e_tilt(tiempo).tobl;
  const ramc = normalizar(SiderealTime(tiempo) * 15 + longitud);
  const mc = atan2G(sen(ramc), cos(ramc) * cos(oblicuidad));
  const asc = atan2G(cos(ramc), -(sen(ramc) * cos(oblicuidad) + tan(latitud) * sen(oblicuidad)));
  return { asc, mc, ramc, oblicuidad };
}

/** Longitud eclíptica de un punto de la eclíptica con ascensión recta `ar`. */
function longitudDesdeAR(ar: number, oblicuidad: number): number {
  return atan2G(sen(ar), cos(ar) * cos(oblicuidad));
}

/**
 * Cúspide Placidus por trisección del semiarco. `fraccion` y `diurna` definen
 * la casa: 11 → (1/3, diurna), 12 → (2/3, diurna), 2 → (2/3, nocturna), 3 → (1/3, nocturna).
 */
function cuspidePlacidus(ramc: number, latitud: number, oblicuidad: number, fraccion: number, diurna: boolean): number | null {
  let lon = diurna ? normalizar(ramc + 90 * fraccion) : normalizar(ramc + 180 - 90 * fraccion);
  for (let i = 0; i < 50; i++) {
    const decl = asenG(sen(oblicuidad) * sen(lon));
    const x = tan(latitud) * tan(decl);
    if (Math.abs(x) >= 1) return null; // el punto no sale o no se pone: Placidus no tiene solución
    const difAscensional = asenG(x);
    const ar = diurna
      ? ramc + fraccion * (90 + difAscensional)
      : ramc + 180 - fraccion * (90 - difAscensional);
    const nueva = longitudDesdeAR(normalizar(ar), oblicuidad);
    if (distancia(nueva, lon) < 1e-7) return nueva;
    lon = nueva;
  }
  return lon;
}

function casasPlacidus(a: Angulos, latitud: number): number[] | null {
  const c11 = cuspidePlacidus(a.ramc, latitud, a.oblicuidad, 1 / 3, true);
  const c12 = cuspidePlacidus(a.ramc, latitud, a.oblicuidad, 2 / 3, true);
  const c2 = cuspidePlacidus(a.ramc, latitud, a.oblicuidad, 2 / 3, false);
  const c3 = cuspidePlacidus(a.ramc, latitud, a.oblicuidad, 1 / 3, false);
  if (c11 === null || c12 === null || c2 === null || c3 === null) return null;
  const ic = normalizar(a.mc + 180);
  return [
    a.asc, c2, c3, ic, normalizar(c11 + 180), normalizar(c12 + 180),
    normalizar(a.asc + 180), normalizar(c2 + 180), normalizar(c3 + 180), a.mc, c11, c12,
  ];
}

/** Porfirio: cada cuadrante dividido en tres partes iguales. Respaldo para latitudes polares. */
function casasPorfirio(a: Angulos): number[] {
  const ic = normalizar(a.mc + 180);
  const dsc = normalizar(a.asc + 180);
  const tercio = (desde: number, hasta: number, n: number) => normalizar(desde + (normalizar(hasta - desde) * n) / 3);
  return [
    a.asc, tercio(a.asc, ic, 1), tercio(a.asc, ic, 2), ic, tercio(ic, dsc, 1), tercio(ic, dsc, 2),
    dsc, tercio(dsc, a.mc, 1), tercio(dsc, a.mc, 2), a.mc, tercio(a.mc, a.asc, 1), tercio(a.mc, a.asc, 2),
  ];
}

export function casaDe(longitud: number, cuspides: number[]): number {
  for (let i = 0; i < 12; i++) {
    const inicio = cuspides[i];
    const fin = cuspides[(i + 1) % 12];
    if (normalizar(longitud - inicio) < normalizar(fin - inicio)) return i + 1;
  }
  return 12;
}

// ── Aspectos ────────────────────────────────────────────────────────────────
export const ANGULO_ASPECTO: Record<TipoAspecto, number> = {
  conjuncion: 0, sextil: 60, cuadratura: 90, trigono: 120, oposicion: 180,
};

/** Orbes base (modernos usuales). Sol y Luna suman 2°; los ángulos solo conjunción. */
const ORBE_BASE: Record<TipoAspecto, number> = {
  conjuncion: 8, oposicion: 8, trigono: 7, cuadratura: 7, sextil: 5,
};

function orbeMaximo(a: Punto, b: Punto, tipo: TipoAspecto): number {
  const luminar = [a, b].some((p) => p === "sol" || p === "luna");
  const angulo = [a, b].some((p) => p === "ascendente" || p === "medio_cielo");
  if (angulo) return tipo === "conjuncion" ? 6 : 0;
  return ORBE_BASE[tipo] + (luminar ? 2 : 0);
}

function calcularAspectos(pos: Record<Punto, Posicion | null>): Aspecto[] {
  const puntos: Punto[] = [...PLANETAS, "ascendente", "medio_cielo"];
  const lista: Aspecto[] = [];
  for (let i = 0; i < puntos.length; i++) {
    for (let j = i + 1; j < puntos.length; j++) {
      const pa = pos[puntos[i]];
      const pb = pos[puntos[j]];
      if (!pa || !pb) continue;
      if (puntos[i] === "ascendente" && puntos[j] === "medio_cielo") continue;
      const d = distancia(pa.longitud, pb.longitud);
      for (const tipo of Object.keys(ANGULO_ASPECTO) as TipoAspecto[]) {
        const max = orbeMaximo(puntos[i], puntos[j], tipo);
        const orbe = Math.abs(d - ANGULO_ASPECTO[tipo]);
        if (max > 0 && orbe <= max) {
          lista.push({ a: puntos[i], b: puntos[j], tipo, orbe: Math.round(orbe * 100) / 100, orbeMaximo: max });
          break;
        }
      }
    }
  }
  return lista.sort((x, y) => x.orbe / x.orbeMaximo - y.orbe / y.orbeMaximo);
}

// ── Carta ───────────────────────────────────────────────────────────────────
function posicion(punto: Punto, longitud: number, vel: number | null, cuspides: number[] | null): Posicion {
  return {
    punto,
    longitud: Math.round(longitud * 1e6) / 1e6,
    signo: signoDeLongitud(longitud),
    grado: gradoEnSigno(longitud),
    velocidad: vel === null ? null : Math.round(vel * 1e4) / 1e4,
    retrogrado: vel !== null && vel < 0,
    casa: cuspides ? casaDe(longitud, cuspides) : null,
  };
}

export function calcularCarta(entrada: DatosNacimiento): CartaCalculada {
  if (!(entrada.latitud >= -90 && entrada.latitud <= 90) || !(entrada.longitud >= -180 && entrada.longitud <= 180)) {
    throw new Error("coordenadas fuera de rango");
  }
  const conHora = !!entrada.hora;
  const hu = horaLocalAUtc(entrada.fecha, entrada.hora ?? "12:00", entrada.zona);
  const fecha = hu.utc;

  let cuspides: number[] | null = null;
  let sistema: CartaCalculada["sistemaCasas"] = null;
  let ang: Angulos | null = null;
  if (conHora) {
    ang = angulos(fecha, entrada.latitud, entrada.longitud);
    cuspides = casasPlacidus(ang, entrada.latitud);
    sistema = "placidus";
    if (!cuspides) { cuspides = casasPorfirio(ang); sistema = "porfirio"; }
  }

  const posiciones = {} as Record<Punto, Posicion | null>;
  for (const p of PLANETAS) {
    posiciones[p] = posicion(p, longitudPlaneta(p, fecha), velocidad((d) => longitudPlaneta(p, d), fecha), cuspides);
  }
  posiciones.nodo_norte = posicion("nodo_norte", longitudNodoMedio(fecha), velocidad(longitudNodoMedio, fecha), cuspides);
  posiciones.ascendente = ang ? posicion("ascendente", ang.asc, null, cuspides) : null;
  posiciones.medio_cielo = ang ? posicion("medio_cielo", ang.mc, null, cuspides) : null;

  let lunaDelDia: CartaCalculada["lunaDelDia"] = null;
  if (!conHora) {
    const inicio = horaLocalAUtc(entrada.fecha, "00:00", entrada.zona).utc;
    const fin = horaLocalAUtc(entrada.fecha, "23:59", entrada.zona).utc;
    lunaDelDia = {
      inicio: signoDeLongitud(longitudPlaneta("luna", inicio)),
      fin: signoDeLongitud(longitudPlaneta("luna", fin)),
    };
  }

  return {
    entrada,
    conHora,
    utc: fecha.toISOString(),
    desfaseMin: hu.desfaseMin,
    horaAmbigua: conHora && hu.ambigua,
    horaInexistente: conHora && hu.inexistente,
    posiciones,
    casas: cuspides ? cuspides.map((c) => Math.round(c * 1e6) / 1e6) : null,
    sistemaCasas: sistema,
    aspectos: calcularAspectos(posiciones),
    lunaDelDia,
  };
}
