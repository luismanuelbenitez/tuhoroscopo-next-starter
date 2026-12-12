// Carta astral — cómo se arma la lectura en capítulos (2026-12-11).
// Lo usan la página web, la versión para imprimir (PDF) y el Admin; no
// tiene lógica de servidor ni de IA: solo ordena lo que ya está guardado.
import type { CartaCalculada, Posicion } from "@/lib/astro/calculo";
import type { FichaAstral } from "@/lib/astro/analisis";
import { aspectosElegidos, tituloAspecto, type CartaCompletaIA, type CampoCompleta } from "@/lib/astro/cartaCompleta";
import { NOMBRE_PUNTO, NOMBRE_SIGNO, formatoGrado, type Planeta, type Punto, type Signo } from "@/lib/astro/zodiaco";

export const RAIZ = "/carta-astral";
export const imgSigno = (s: Signo) => `${RAIZ}/signos/${s}.webp`;
export const imgPlaneta = (p: Planeta) => `${RAIZ}/planetas/${p}.webp`;
export const imgIcono = (n: Icono) => `${RAIZ}/iconos/${n}.webp`;
export const imgCabecera = (n: Cabecera, w: 800 | 1536) => `${RAIZ}/cabeceras/${n}-${w}.jpg`;

export type Icono = "estrella" | "rueda" | "corazon" | "montana" | "portal" | "pluma" | "reloj" | "cristal";
export type Cabecera = "vistazo" | "sol" | "luna" | "ascendente" | "planetas" | "casas" | "amor" | "proposito";

export type Glifo =
  | { tipo: "signo"; signo: Signo }
  | { tipo: "planeta"; planeta: Planeta }
  | { tipo: "icono"; icono: Icono }
  | { tipo: "par"; a: Planeta; b: Planeta };

export interface Seccion {
  id: CampoCompleta;
  titulo: string | null;
  glifo: Glifo | null;
  parrafos: string[];
}

export interface Capitulo {
  id: string;
  numero: number;
  titulo: string;
  /** Título corto para el índice. */
  corto: string;
  cabecera: Cabecera;
  glifo: Glifo | null;
  secciones: Seccion[];
}

export interface FilaPosicion {
  punto: Punto;
  nombre: string;
  planeta: Planeta | null;
  signo: Signo;
  grado: string;
  casa: number | null;
  retrogrado: boolean;
}

export interface ModeloCarta {
  nombre: string;
  lineaNacimiento: string;
  lugar: string | null;
  conHora: boolean;
  pilares: { etiqueta: string; signo: Signo | null; detalle: string }[];
  destacados: { etiqueta: string; valor: string }[];
  apertura: string[];
  capitulos: Capitulo[];
  cierre: string[];
  posiciones: FilaPosicion[];
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const ELEMENTO_NOMBRE = { fuego: "Fuego", tierra: "Tierra", aire: "Aire", agua: "Agua" } as const;
const MODALIDAD_NOMBRE = { cardinal: "Cardinal", fijo: "Fija", mutable: "Mutable" } as const;
const PLANETAS_SET = new Set<string>(["sol", "luna", "mercurio", "venus", "marte", "jupiter", "saturno", "urano", "neptuno", "pluton"]);
const esPlaneta = (p: string): p is Planeta => PLANETAS_SET.has(p);

export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export function parrafos(t: string | null | undefined): string[] {
  return (t ?? "").split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
}

export function armarModelo(p: {
  nombre: string;
  trato: "femenino" | "masculino" | null;
  fecha: string;
  hora: string | null;
  lugar: string | null;
  contenido: CartaCompletaIA;
  carta: CartaCalculada;
  ficha: FichaAstral;
}): ModeloCarta {
  const { contenido: c, carta, ficha: f } = p;
  const pos = (q: Punto) => carta.posiciones[q] as Posicion | null;
  const signoDe = (q: Planeta) => (pos(q) as Posicion).signo;
  const conHora = carta.conHora && !!f.pilares.ascendente;
  const nacio = p.trato === "femenino" ? "Nacida el" : p.trato === "masculino" ? "Nacido el" : "Fecha de nacimiento:";
  const lineaNacimiento = `${nacio} ${fechaLarga(p.fecha)}${p.hora ? ` · ${p.hora} h` : ""}`;

  const sec = (id: CampoCompleta, titulo: string | null, glifo: Glifo | null): Seccion | null => {
    const ps = parrafos(c[id]);
    return ps.length ? { id, titulo, glifo, parrafos: ps } : null;
  };
  const limpio = (xs: (Seccion | null)[]) => xs.filter((x): x is Seccion => x !== null);

  const solS = f.pilares.sol.signo;
  const luna = f.pilares.luna;
  const lunaTitulo = luna.incierta && luna.incierta.length > 1
    ? `Tu Luna en ${luna.incierta.map((s) => NOMBRE_SIGNO[s]).join(" o ")}`
    : `Tu Luna en ${NOMBRE_SIGNO[luna.signo]}`;
  const asc = f.pilares.ascendente?.signo ?? null;
  const aspectos = aspectosElegidos(f);

  const base: Omit<Capitulo, "numero">[] = [
    { id: "sol", corto: "Tu Sol", titulo: `Tu Sol en ${NOMBRE_SIGNO[solS]}`, cabecera: "sol", glifo: { tipo: "signo", signo: solS },
      secciones: limpio([sec("sol", null, null)]) },
    { id: "luna", corto: "Tu Luna", titulo: lunaTitulo, cabecera: "luna", glifo: { tipo: "signo", signo: luna.signo },
      secciones: limpio([sec("luna", null, null)]) },
    { id: "ascendente", corto: conHora ? "Ascendente y Mercurio" : "Tu Mercurio",
      titulo: conHora ? "Tu Ascendente y Mercurio" : "Tu Mercurio", cabecera: "ascendente", glifo: { tipo: "icono", icono: "portal" },
      secciones: limpio([
        conHora && asc ? sec("ascendente", `Ascendente en ${NOMBRE_SIGNO[asc]}`, { tipo: "signo", signo: asc }) : null,
        sec("mercurio", `Mercurio en ${NOMBRE_SIGNO[signoDe("mercurio")]}`, { tipo: "planeta", planeta: "mercurio" }),
      ]) },
    { id: "planetas", corto: "Venus, Marte y planetas sociales", titulo: "Venus, Marte y los planetas sociales", cabecera: "planetas",
      glifo: { tipo: "planeta", planeta: "venus" },
      secciones: limpio([
        sec("venus", `Venus en ${NOMBRE_SIGNO[signoDe("venus")]}`, { tipo: "planeta", planeta: "venus" }),
        sec("marte", `Marte en ${NOMBRE_SIGNO[signoDe("marte")]}`, { tipo: "planeta", planeta: "marte" }),
        sec("sociales", `Júpiter en ${NOMBRE_SIGNO[signoDe("jupiter")]} y Saturno en ${NOMBRE_SIGNO[signoDe("saturno")]}`, { tipo: "par", a: "jupiter", b: "saturno" }),
      ]) },
    { id: "casas", corto: conHora ? "Casas y aspectos" : "Tus aspectos", titulo: conHora ? "Tus casas y tus aspectos" : "Tus aspectos",
      cabecera: "casas", glifo: { tipo: "icono", icono: "rueda" },
      secciones: limpio([
        conHora ? sec("casas", "Las casas que más pesan", { tipo: "icono", icono: "rueda" }) : null,
        ...(["aspecto1", "aspecto2", "aspecto3"] as const).map((id, i) => {
          const a = aspectos[i];
          if (!a) return null;
          const g: Glifo | null = esPlaneta(a.a) && esPlaneta(a.b) ? { tipo: "par", a: a.a, b: a.b } : null;
          return sec(id, tituloAspecto(a), g);
        }),
        sec("rasgo", "Lo que hace única tu carta", { tipo: "icono", icono: "estrella" }),
      ]) },
    { id: "amor", corto: "Amor y vínculos", titulo: "Amor y vínculos", cabecera: "amor", glifo: { tipo: "icono", icono: "corazon" },
      secciones: limpio([sec("amor", null, null)]) },
    { id: "proposito", corto: "Propósito, trabajo y crecimiento", titulo: "Propósito, trabajo y crecimiento", cabecera: "proposito",
      glifo: { tipo: "icono", icono: "montana" },
      secciones: limpio([
        sec("proposito", "Tu propósito", { tipo: "icono", icono: "portal" }),
        sec("trabajo", "Trabajo y vocación", { tipo: "icono", icono: "montana" }),
        sec("crecimiento", "Tu camino de crecimiento", { tipo: "icono", icono: "cristal" }),
      ]) },
  ];
  const capitulos: Capitulo[] = base.filter((k) => k.secciones.length > 0).map((k, i) => ({ ...k, numero: i + 2 }));

  const orden: Punto[] = ["sol", "luna", "mercurio", "venus", "marte", "jupiter", "saturno", "urano", "neptuno", "pluton", "nodo_norte", "ascendente", "medio_cielo"];
  const posiciones: FilaPosicion[] = orden.flatMap((q) => {
    const x = pos(q);
    if (!x) return [];
    if ((q === "ascendente" || q === "medio_cielo") && !conHora) return [];
    return [{ punto: q, nombre: NOMBRE_PUNTO[q], planeta: esPlaneta(q) ? q : null, signo: x.signo, grado: formatoGrado(x.grado), casa: conHora ? x.casa : null, retrogrado: q !== "nodo_norte" && x.retrogrado }];
  });

  const regente = f.regenteCarta;
  const destacados = [
    { etiqueta: "Elemento dominante", valor: ELEMENTO_NOMBRE[f.elementoDominante] },
    { etiqueta: "Modalidad", valor: MODALIDAD_NOMBRE[f.modalidadDominante] },
    regente ? { etiqueta: "Regente de tu carta", valor: NOMBRE_PUNTO[regente.planeta] } : { etiqueta: "Fase lunar", valor: f.faseLunar.nombre },
  ];

  return {
    nombre: p.nombre,
    lineaNacimiento,
    lugar: p.lugar,
    conHora,
    pilares: [
      { etiqueta: "Sol", signo: solS, detalle: NOMBRE_SIGNO[solS] },
      { etiqueta: "Luna", signo: luna.signo, detalle: luna.incierta && luna.incierta.length > 1 ? luna.incierta.map((s) => NOMBRE_SIGNO[s]).join(" o ") : NOMBRE_SIGNO[luna.signo] },
      { etiqueta: "Ascendente", signo: asc, detalle: asc ? NOMBRE_SIGNO[asc] : "Sin hora" },
    ],
    destacados,
    apertura: parrafos(c.apertura),
    capitulos,
    cierre: parrafos(c.cierre),
    posiciones,
  };
}
