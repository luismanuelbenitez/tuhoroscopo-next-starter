// Motor astral, capa 2 (2026-12-10): análisis astrológico por reglas, sin IA.
//
// Toma la carta calculada (capa 1) y arma la FICHA ASTRAL: lo que más pesa en
// ESA carta, ordenado. La IA (capa 3) solo va a redactar a partir de esta
// ficha; y el control (capa 4) va a cruzar el texto contra ella.
//
// Incluye el ADELANTO del resultado gratis: un rasgo real de la carta,
// elegido por reglas, que se nombra pero no se explica.
//
// Todos los pesos están juntos en PESOS para poder ajustarlos en el laboratorio.

import type { Aspecto, CartaCalculada, Posicion, TipoAspecto } from "./calculo";
import {
  CORREGENTE_MODERNO, ELEMENTO, EXALTACION, MODALIDAD, NOMBRE_PUNTO, NOMBRE_SIGNO, PLANETAS,
  REGENTE, SIGNOS, TEMA_CASA, distancia, normalizar,
  type Elemento, type Modalidad, type Planeta, type Punto, type Signo,
} from "./zodiaco";

export const VERSION_ANALISIS = "astro-analisis-1";

export const PESOS = {
  /** Peso de cada punto en el balance de elementos y modalidades. */
  balance: {
    sol: 3, luna: 3, ascendente: 3, medio_cielo: 1, mercurio: 2, venus: 2, marte: 2,
    jupiter: 1, saturno: 1, urano: 0.5, neptuno: 0.5, pluton: 0.5,
  } as Partial<Record<Punto, number>>,
  /** Puntos para elegir planetas dominantes. */
  dominante: {
    angularConjuncion: 4,  // a menos de 8° del Ascendente o del Medio Cielo
    casaAngular: 2,        // casas 1, 4, 7, 10
    regenteCarta: 3,
    regenteSol: 1,
    regenteLuna: 1,
    domicilio: 2,
    exaltacion: 1.5,
    exilio: -0.5,
    caida: -0.5,
    porAspecto: 0.6,       // × exactitud (1 = exacto, 0 = al límite del orbe)
    luminar: 1,            // Sol y Luna parten con algo de peso
  },
  /** Umbral de "elemento que falta": peso menor a esto entre los puntos personales. */
  elementoAusente: 0.5,
};

export type Dignidad = "domicilio" | "exaltacion" | "exilio" | "caida" | null;

export interface PlanetaEnFicha {
  planeta: Planeta;
  signo: Signo;
  grado: number;
  casa: number | null;
  retrogrado: boolean;
  dignidad: Dignidad;
  puntaje: number;
}

export interface Figura {
  tipo: "stellium_signo" | "stellium_casa" | "t_cuadrada" | "gran_trigono" | "gran_cruz";
  puntos: Punto[];
  /** Signo o casa del stellium; ápex de la T-cuadrada. */
  donde?: Signo | number;
  apex?: Punto;
}

export interface Adelanto {
  regla: string;
  tema: "amor" | "trabajo" | "proposito" | "personalidad";
  puntaje: number;
  /** Frase lista para mostrar: nombra el rasgo, no lo explica. */
  texto: string;
  puntos: Punto[];
}

export interface FichaAstral {
  version: string;
  conHora: boolean;
  pilares: {
    sol: { signo: Signo; casa: number | null };
    luna: { signo: Signo; casa: number | null; incierta: Signo[] | null };
    ascendente: { signo: Signo } | null;
  };
  planetas: PlanetaEnFicha[];
  elementos: Record<Elemento, number>;
  modalidades: Record<Modalidad, number>;
  elementoDominante: Elemento;
  elementosAusentes: Elemento[];
  modalidadDominante: Modalidad;
  regenteCarta: { planeta: Planeta; signo: Signo; casa: number | null; corregente: Planeta | null } | null;
  dominantes: Planeta[];
  signoDominante: Signo;
  casaDominante: number | null;
  /** Aspectos ordenados por importancia (los primeros son los que más pesan). */
  aspectosPrincipales: Aspecto[];
  figuras: Figura[];
  hemisferios: { arriba: number; abajo: number; este: number; oeste: number } | null;
  faseLunar: { nombre: string; angulo: number };
  retrogrados: Planeta[];
  nodoNorte: { signo: Signo; casa: number | null };
  adelanto: Adelanto | null;
  /** Todos los candidatos a adelanto, para revisar en el laboratorio. */
  adelantosCandidatos: Adelanto[];
}

// ── Dignidades ──────────────────────────────────────────────────────────────
function opuesto(s: Signo): Signo {
  return SIGNOS[(SIGNOS.indexOf(s) + 6) % 12];
}

export function dignidad(p: Planeta, s: Signo): Dignidad {
  const domicilios = SIGNOS.filter((x) => REGENTE[x] === p || CORREGENTE_MODERNO[x] === p);
  if (domicilios.includes(s)) return "domicilio";
  if (EXALTACION[p] === s) return "exaltacion";
  if (domicilios.some((d) => opuesto(d) === s)) return "exilio";
  const ex = EXALTACION[p];
  if (ex && opuesto(ex) === s) return "caida";
  return null;
}

// ── Utilidades ──────────────────────────────────────────────────────────────
const esPlaneta = (p: Punto): p is Planeta => (PLANETAS as readonly string[]).includes(p);
const exactitud = (a: Aspecto) => 1 - a.orbe / a.orbeMaximo;
const DUROS: TipoAspecto[] = ["cuadratura", "oposicion"];
const PERSONALES: Planeta[] = ["sol", "luna", "mercurio", "venus", "marte"];
const PESADOS: Planeta[] = ["saturno", "pluton", "urano", "neptuno"];

function aspectoEntre(lista: Aspecto[], x: Punto, y: Punto, tipo?: TipoAspecto): Aspecto | undefined {
  return lista.find((a) => ((a.a === x && a.b === y) || (a.a === y && a.b === x)) && (!tipo || a.tipo === tipo));
}

/** "Marte", "Marte y Venus", "Marte, Venus y Saturno". */
function listaY(nombres: string[]): string {
  return nombres.length <= 1 ? (nombres[0] ?? "") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

function nombreAspecto(t: TipoAspecto): string {
  return { conjuncion: "una conjunción", sextil: "un sextil", cuadratura: "una cuadratura", trigono: "un trígono", oposicion: "una oposición" }[t];
}

const FASES = [
  "Luna nueva", "Luna creciente", "Cuarto creciente", "Gibosa creciente",
  "Luna llena", "Gibosa menguante", "Cuarto menguante", "Luna balsámica",
];

// ── Ficha ───────────────────────────────────────────────────────────────────
export function analizarCarta(carta: CartaCalculada): FichaAstral {
  const pos = carta.posiciones;
  const p = (x: Punto) => pos[x] as Posicion;
  const conHora = carta.conHora;
  const asp = carta.aspectos;

  // Balance de elementos y modalidades
  const elementos: Record<Elemento, number> = { fuego: 0, tierra: 0, aire: 0, agua: 0 };
  const modalidades: Record<Modalidad, number> = { cardinal: 0, fijo: 0, mutable: 0 };
  for (const [punto, peso] of Object.entries(PESOS.balance) as [Punto, number][]) {
    const pp = pos[punto];
    if (!pp) continue;
    elementos[ELEMENTO[pp.signo]] += peso;
    modalidades[MODALIDAD[pp.signo]] += peso;
  }
  const mayor = <K extends string>(r: Record<K, number>) => (Object.entries(r) as [K, number][]).sort((a, b) => b[1] - a[1])[0][0];
  const personalesYAsc: Punto[] = conHora ? [...PERSONALES, "ascendente"] : PERSONALES;
  const ausentes = (Object.keys(elementos) as Elemento[]).filter((e) => {
    const peso = personalesYAsc.reduce((s, x) => s + (pos[x] && ELEMENTO[pos[x]!.signo] === e ? (PESOS.balance[x] ?? 0) : 0), 0);
    return peso < PESOS.elementoAusente;
  });

  // Regente de la carta (regente tradicional del signo del Ascendente)
  const regente = conHora ? REGENTE[p("ascendente").signo] : null;

  // Puntaje de cada planeta para elegir dominantes
  const W = PESOS.dominante;
  const planetas: PlanetaEnFicha[] = PLANETAS.map((pl) => {
    const pp = p(pl);
    const dig = dignidad(pl, pp.signo);
    let pts = 0;
    if (pl === "sol" || pl === "luna") pts += W.luminar;
    if (conHora) {
      if (distancia(pp.longitud, p("ascendente").longitud) <= 8 || distancia(pp.longitud, p("medio_cielo").longitud) <= 8) pts += W.angularConjuncion;
      if (pp.casa && [1, 4, 7, 10].includes(pp.casa)) pts += W.casaAngular;
      if (regente === pl) pts += W.regenteCarta;
    }
    if (REGENTE[p("sol").signo] === pl) pts += W.regenteSol;
    if (REGENTE[p("luna").signo] === pl) pts += W.regenteLuna;
    if (dig === "domicilio") pts += W.domicilio;
    if (dig === "exaltacion") pts += W.exaltacion;
    if (dig === "exilio") pts += W.exilio;
    if (dig === "caida") pts += W.caida;
    for (const a of asp) if (a.a === pl || a.b === pl) pts += W.porAspecto * exactitud(a);
    return {
      planeta: pl, signo: pp.signo, grado: Math.round(pp.grado * 100) / 100, casa: pp.casa,
      retrogrado: pp.retrogrado, dignidad: dig, puntaje: Math.round(pts * 100) / 100,
    };
  });
  const dominantes = [...planetas].sort((a, b) => b.puntaje - a.puntaje).slice(0, 3).map((x) => x.planeta);

  // Signo y casa dominantes (por peso de balance + planetas dominantes)
  const pesoSigno = {} as Record<Signo, number>;
  const pesoCasa: Record<number, number> = {};
  for (const [punto, peso] of Object.entries(PESOS.balance) as [Punto, number][]) {
    const pp = pos[punto];
    if (!pp) continue;
    const extra = esPlaneta(punto) && dominantes.includes(punto) ? 1 : 0;
    pesoSigno[pp.signo] = (pesoSigno[pp.signo] ?? 0) + peso + extra;
    if (pp.casa && esPlaneta(punto)) pesoCasa[pp.casa] = (pesoCasa[pp.casa] ?? 0) + peso + extra;
  }
  const signoDominante = (Object.entries(pesoSigno) as [Signo, number][]).sort((a, b) => b[1] - a[1])[0][0];
  const casaDominante = conHora ? Number((Object.entries(pesoCasa).sort((a, b) => b[1] - a[1])[0] ?? [null])[0]) || null : null;

  // Aspectos principales: exactitud × importancia de los puntos
  const importancia = (x: Punto) => (x === "sol" || x === "luna" ? 1.5 : PERSONALES.includes(x as Planeta) ? 1.2 : x === "ascendente" || x === "medio_cielo" ? 1.3 : 0.8);
  const aspectosPrincipales = asp
    .filter((a) => conHora || (a.a !== "luna" && a.b !== "luna")) // sin hora la Luna no es exacta
    .sort((a, b) => exactitud(b) * importancia(b.a) * importancia(b.b) - exactitud(a) * importancia(a.a) * importancia(a.b))
    .slice(0, 8);

  // Figuras
  const figuras: Figura[] = [];
  const porSigno = new Map<Signo, Planeta[]>();
  const porCasa = new Map<number, Planeta[]>();
  for (const pl of PLANETAS) {
    const pp = p(pl);
    porSigno.set(pp.signo, [...(porSigno.get(pp.signo) ?? []), pl]);
    if (pp.casa) porCasa.set(pp.casa, [...(porCasa.get(pp.casa) ?? []), pl]);
  }
  // Stellium: 3 o más planetas, con al menos 2 personales. Si son lentos
  // (Urano, Neptuno, Saturno juntos) lo comparte toda una generación: no es un rasgo propio.
  const conPersonales = (lista: Planeta[]) => lista.length >= 3 && lista.filter((x) => PERSONALES.includes(x)).length >= 2;
  for (const [s, lista] of porSigno) if (conPersonales(lista)) figuras.push({ tipo: "stellium_signo", puntos: lista, donde: s });
  for (const [c, lista] of porCasa) if (conPersonales(lista)) figuras.push({ tipo: "stellium_casa", puntos: lista, donde: c });
  const opos = asp.filter((a) => a.tipo === "oposicion" && esPlaneta(a.a) && esPlaneta(a.b));
  for (const o of opos) {
    for (const apex of PLANETAS) {
      if (apex === o.a || apex === o.b) continue;
      if (aspectoEntre(asp, apex, o.a, "cuadratura") && aspectoEntre(asp, apex, o.b, "cuadratura")) {
        figuras.push({ tipo: "t_cuadrada", puntos: [o.a, o.b, apex], apex });
      }
    }
  }
  const trigs = asp.filter((a) => a.tipo === "trigono" && esPlaneta(a.a) && esPlaneta(a.b));
  for (const t of trigs) {
    for (const c of PLANETAS) {
      if (c === t.a || c === t.b || PLANETAS.indexOf(c) < Math.max(PLANETAS.indexOf(t.a as Planeta), PLANETAS.indexOf(t.b as Planeta))) continue;
      if (aspectoEntre(asp, c, t.a, "trigono") && aspectoEntre(asp, c, t.b, "trigono")) figuras.push({ tipo: "gran_trigono", puntos: [t.a, t.b, c] });
    }
  }
  const tcs = figuras.filter((f) => f.tipo === "t_cuadrada");
  for (let i = 0; i < tcs.length; i++) for (let j = i + 1; j < tcs.length; j++) {
    const u = new Set([...tcs[i].puntos, ...tcs[j].puntos]);
    if (u.size === 4 && !figuras.some((f) => f.tipo === "gran_cruz" && f.puntos.every((x) => u.has(x)))) {
      figuras.push({ tipo: "gran_cruz", puntos: [...u] });
    }
  }

  // Hemisferios (solo con hora): arriba = casas 7–12, este = casas 10–12 y 1–3
  let hemisferios: FichaAstral["hemisferios"] = null;
  if (conHora) {
    hemisferios = { arriba: 0, abajo: 0, este: 0, oeste: 0 };
    for (const pl of PLANETAS) {
      const c = p(pl).casa!;
      if (c >= 7) hemisferios.arriba++; else hemisferios.abajo++;
      if (c >= 10 || c <= 3) hemisferios.este++; else hemisferios.oeste++;
    }
  }

  const anguloFase = normalizar(p("luna").longitud - p("sol").longitud);
  const lunaIncierta = carta.lunaDelDia && carta.lunaDelDia.inicio !== carta.lunaDelDia.fin
    ? [carta.lunaDelDia.inicio, carta.lunaDelDia.fin] : null;

  const ficha: FichaAstral = {
    version: VERSION_ANALISIS,
    conHora,
    pilares: {
      sol: { signo: p("sol").signo, casa: p("sol").casa },
      luna: { signo: p("luna").signo, casa: p("luna").casa, incierta: lunaIncierta },
      ascendente: conHora ? { signo: p("ascendente").signo } : null,
    },
    planetas,
    elementos,
    modalidades,
    elementoDominante: mayor(elementos),
    elementosAusentes: ausentes,
    modalidadDominante: mayor(modalidades),
    regenteCarta: regente ? {
      planeta: regente, signo: p(regente).signo, casa: p(regente).casa,
      corregente: CORREGENTE_MODERNO[p("ascendente").signo] ?? null,
    } : null,
    dominantes,
    signoDominante,
    casaDominante,
    aspectosPrincipales,
    figuras,
    hemisferios,
    faseLunar: { nombre: FASES[Math.floor(normalizar(anguloFase + 22.5) / 45) % 8], angulo: Math.round(anguloFase * 10) / 10 },
    retrogrados: PLANETAS.filter((pl) => p(pl).retrogrado),
    nodoNorte: { signo: p("nodo_norte").signo, casa: p("nodo_norte").casa },
    adelanto: null,
    adelantosCandidatos: [],
  };
  ficha.adelantosCandidatos = candidatosAdelanto(carta, ficha);
  ficha.adelanto = ficha.adelantosCandidatos[0] ?? null;
  return ficha;
}

// ── Adelanto del resultado gratis ───────────────────────────────────────────
// Reglas: cada una propone un rasgo real de la carta con un puntaje.
// Se elige el de mayor puntaje. Prioridad a amor y trabajo (lo que más se
// consulta), y a lo que NO aparece ya en el resultado gratis (Sol, Luna,
// Ascendente se explican; esto tiene que ser algo nuevo).
function candidatosAdelanto(carta: CartaCalculada, f: FichaAstral): Adelanto[] {
  const pos = carta.posiciones;
  // Sin hora, la Luna puede estar hasta ~6,5° corrida: sus aspectos no son confiables.
  const asp = f.conHora ? carta.aspectos : carta.aspectos.filter((a) => a.a !== "luna" && a.b !== "luna");
  // Con artículo cuando corresponde: "el Sol", "la Luna", "el Ascendente"; los planetas van sin artículo.
  const nom = (x: Punto) => (x === "sol" ? "el Sol" : x === "luna" ? "la Luna" : x === "ascendente" ? "el Ascendente" : x === "medio_cielo" ? "el Medio Cielo" : NOMBRE_PUNTO[x]);
  const Nom = (x: Punto) => nom(x).charAt(0).toUpperCase() + nom(x).slice(1);
  const lista: Adelanto[] = [];

  // 1) Amor: aspecto tenso y bastante exacto de Venus o la Luna con un planeta pesado o con Marte
  for (const a of asp) {
    const par = [a.a, a.b];
    const afectivo = par.find((x) => x === "venus" || x === "luna");
    const otro = par.find((x) => x !== afectivo);
    if (!afectivo || !otro || !(DUROS.includes(a.tipo) || (a.tipo === "conjuncion" && PESADOS.includes(otro as Planeta)))) continue;
    if (!(PESADOS.includes(otro as Planeta) || otro === "marte")) continue;
    if (exactitud(a) < 0.4) continue; // aspectos flojos: los tiene casi todo el mundo
    const casa = pos[afectivo]?.casa;
    const casaAmor = casa === 7 || casa === 5;
    lista.push({
      regla: "amor_tension", tema: "amor",
      puntaje: 5 + 3.5 * exactitud(a) + (afectivo === "venus" ? 1 : 0) + (casaAmor ? 1.5 : 0),
      texto: `Tu carta muestra ${nombreAspecto(a.tipo)} entre ${nom(afectivo)} y ${nom(otro)}${casaAmor ? ` en tu casa ${casa}, ${TEMA_CASA[casa!]}` : ""}. `
        + (afectivo === "venus" ? "Es una de las marcas más fuertes de cómo vivís el amor." : "Marca mucho cómo vivís tus emociones y el amor."),
      puntos: [afectivo, otro],
    });
  }

  // 2) Amor: planetas en la casa 7
  if (f.conHora) {
    const en7 = PLANETAS.filter((pl) => pos[pl]?.casa === 7);
    if (en7.length) {
      lista.push({
        regla: "casa7_ocupada", tema: "amor",
        puntaje: 5 + en7.length + (en7.some((x) => PESADOS.includes(x)) ? 1.5 : 0),
        texto: `Tenés ${listaY(en7.map(nom))} en tu casa 7, la del amor y la pareja. Eso dice mucho del tipo de vínculo que buscás.`,
        puntos: en7,
      });
    }
  }

  // 3) Trabajo: planeta en conjunción al Medio Cielo o planetas en la casa 10
  if (f.conHora) {
    const alMc = asp.filter((a) => (a.a === "medio_cielo" || a.b === "medio_cielo") && a.tipo === "conjuncion");
    for (const a of alMc) {
      const pl = a.a === "medio_cielo" ? a.b : a.a;
      lista.push({
        regla: "mc_conjuncion", tema: "trabajo", puntaje: 7 + 2 * exactitud(a),
        texto: `${Nom(pl)} está justo en lo más alto de tu carta, en el punto de la vocación. Marca mucho el camino profesional que te sale natural.`,
        puntos: [pl, "medio_cielo"],
      });
    }
    const en10 = PLANETAS.filter((pl) => pos[pl]?.casa === 10);
    if (en10.length) {
      lista.push({
        regla: "casa10_ocupada", tema: "trabajo", puntaje: 4.5 + en10.length,
        texto: `Tenés ${listaY(en10.map(nom))} en tu casa 10, la de la carrera y la vocación. Ahí hay una pista clara sobre tu trabajo ideal.`,
        puntos: en10,
      });
    }
  }

  // 4) Figuras: stellium y T-cuadrada
  for (const fig of f.figuras) {
    if (fig.tipo === "stellium_casa" && typeof fig.donde === "number") {
      lista.push({
        regla: "stellium_casa", tema: fig.donde === 7 || fig.donde === 5 ? "amor" : fig.donde === 10 || fig.donde === 6 || fig.donde === 2 ? "trabajo" : "proposito",
        puntaje: 4.5 + fig.puntos.length + ([5, 7, 10].includes(fig.donde) ? 1.5 : 0),
        texto: `Concentrás ${fig.puntos.length} planetas en tu casa ${fig.donde}, ${TEMA_CASA[fig.donde]}. Es el área de la vida donde más se juega tu carta.`,
        puntos: fig.puntos,
      });
    }
    if (fig.tipo === "stellium_signo" && typeof fig.donde === "string") {
      lista.push({
        regla: "stellium_signo", tema: "personalidad", puntaje: 4 + fig.puntos.length,
        texto: `Tenés ${fig.puntos.length} planetas en ${NOMBRE_SIGNO[fig.donde]}. Esa energía pesa en tu carta mucho más de lo que dice tu signo solar.`,
        puntos: fig.puntos,
      });
    }
    if (fig.tipo === "t_cuadrada" && fig.apex) {
      lista.push({
        regla: "t_cuadrada", tema: "proposito", puntaje: 6.5,
        texto: `Tu carta tiene una figura poco común: una T-cuadrada con ${nom(fig.apex)} en el centro. Es el gran desafío que te empuja a crecer.`,
        puntos: fig.puntos,
      });
    }
  }

  // 5) Elemento que falta
  for (const e of f.elementosAusentes) {
    const que = { fuego: "fuego (impulso, entusiasmo)", tierra: "tierra (lo concreto, lo material)", aire: "aire (las ideas, la palabra)", agua: "agua (las emociones)" }[e];
    lista.push({
      regla: "elemento_ausente", tema: "personalidad", puntaje: 5.5,
      texto: `A tu carta le falta el elemento ${que} en sus puntos personales. Cómo compensás esa ausencia es una de las claves de tu carta.`,
      puntos: [],
    });
  }

  // 6) Propósito: Nodo Norte por casa (con hora) o por signo
  const nodo = pos.nodo_norte!;
  lista.push({
    regla: "nodo_norte", tema: "proposito", puntaje: 4,
    texto: nodo.casa
      ? `Tu Nodo Norte, el punto que marca hacia dónde crecer en esta vida, está en ${NOMBRE_SIGNO[nodo.signo]} y en tu casa ${nodo.casa}, ${TEMA_CASA[nodo.casa]}.`
      : `Tu Nodo Norte, el punto que marca hacia dónde crecer en esta vida, está en ${NOMBRE_SIGNO[nodo.signo]}.`,
    puntos: ["nodo_norte"],
  });

  return lista
    .map((a) => ({ ...a, puntaje: Math.round(a.puntaje * 100) / 100 }))
    .sort((a, b) => b.puntaje - a.puntaje);
}
