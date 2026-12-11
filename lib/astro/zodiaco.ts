// Motor astral, capa 1 y 2 (2026-12-10): datos fijos del zodíaco.
// Sin dependencias: lo usan el cálculo (capa 1), el análisis (capa 2)
// y, más adelante, las funciones de Supabase (Deno).

export type Signo =
  | "aries" | "tauro" | "geminis" | "cancer" | "leo" | "virgo"
  | "libra" | "escorpio" | "sagitario" | "capricornio" | "acuario" | "piscis";

export type Planeta =
  | "sol" | "luna" | "mercurio" | "venus" | "marte"
  | "jupiter" | "saturno" | "urano" | "neptuno" | "pluton";

export type Punto = Planeta | "nodo_norte" | "ascendente" | "medio_cielo";

export type Elemento = "fuego" | "tierra" | "aire" | "agua";
export type Modalidad = "cardinal" | "fijo" | "mutable";

export const SIGNOS: readonly Signo[] = [
  "aries", "tauro", "geminis", "cancer", "leo", "virgo",
  "libra", "escorpio", "sagitario", "capricornio", "acuario", "piscis",
];

export const PLANETAS: readonly Planeta[] = [
  "sol", "luna", "mercurio", "venus", "marte",
  "jupiter", "saturno", "urano", "neptuno", "pluton",
];

export const NOMBRE_SIGNO: Record<Signo, string> = {
  aries: "Aries", tauro: "Tauro", geminis: "Géminis", cancer: "Cáncer", leo: "Leo", virgo: "Virgo",
  libra: "Libra", escorpio: "Escorpio", sagitario: "Sagitario", capricornio: "Capricornio",
  acuario: "Acuario", piscis: "Piscis",
};

export const NOMBRE_PUNTO: Record<Punto, string> = {
  sol: "Sol", luna: "Luna", mercurio: "Mercurio", venus: "Venus", marte: "Marte",
  jupiter: "Júpiter", saturno: "Saturno", urano: "Urano", neptuno: "Neptuno", pluton: "Plutón",
  nodo_norte: "Nodo Norte", ascendente: "Ascendente", medio_cielo: "Medio Cielo",
};

export const GLIFO_SIGNO: Record<Signo, string> = {
  aries: "♈", tauro: "♉", geminis: "♊", cancer: "♋", leo: "♌", virgo: "♍",
  libra: "♎", escorpio: "♏", sagitario: "♐", capricornio: "♑", acuario: "♒", piscis: "♓",
};

export const GLIFO_PUNTO: Record<Punto, string> = {
  sol: "☉", luna: "☽", mercurio: "☿", venus: "♀", marte: "♂", jupiter: "♃", saturno: "♄",
  urano: "♅", neptuno: "♆", pluton: "♇", nodo_norte: "☊", ascendente: "AC", medio_cielo: "MC",
};

export const ELEMENTO: Record<Signo, Elemento> = {
  aries: "fuego", leo: "fuego", sagitario: "fuego",
  tauro: "tierra", virgo: "tierra", capricornio: "tierra",
  geminis: "aire", libra: "aire", acuario: "aire",
  cancer: "agua", escorpio: "agua", piscis: "agua",
};

export const MODALIDAD: Record<Signo, Modalidad> = {
  aries: "cardinal", cancer: "cardinal", libra: "cardinal", capricornio: "cardinal",
  tauro: "fijo", leo: "fijo", escorpio: "fijo", acuario: "fijo",
  geminis: "mutable", virgo: "mutable", sagitario: "mutable", piscis: "mutable",
};

/** Regente tradicional (el que se usa para el regente de la carta y las dignidades). */
export const REGENTE: Record<Signo, Planeta> = {
  aries: "marte", tauro: "venus", geminis: "mercurio", cancer: "luna", leo: "sol", virgo: "mercurio",
  libra: "venus", escorpio: "marte", sagitario: "jupiter", capricornio: "saturno",
  acuario: "saturno", piscis: "jupiter",
};

/** Corregentes modernos: se informan, pero no cambian el regente tradicional. */
export const CORREGENTE_MODERNO: Partial<Record<Signo, Planeta>> = {
  escorpio: "pluton", acuario: "urano", piscis: "neptuno",
};

/** Exaltaciones clásicas (los transpersonales no tienen una aceptada por todos). */
export const EXALTACION: Partial<Record<Planeta, Signo>> = {
  sol: "aries", luna: "tauro", mercurio: "virgo", venus: "piscis",
  marte: "capricornio", jupiter: "cancer", saturno: "libra",
};

/** Qué representa cada casa, en palabras de la clienta. */
export const TEMA_CASA: Record<number, string> = {
  1: "la de tu identidad y cómo te ven",
  2: "la del dinero y lo que valorás",
  3: "la de la comunicación y tu entorno cercano",
  4: "la del hogar y la familia",
  5: "la del amor, el disfrute y la creatividad",
  6: "la del trabajo diario y la salud",
  7: "la del amor y la pareja",
  8: "la de las crisis, la intimidad y lo compartido",
  9: "la de los viajes, el estudio y tu filosofía de vida",
  10: "la de la carrera y la vocación",
  11: "la de los amigos y los proyectos a futuro",
  12: "la de lo oculto y el mundo interior",
};

export function signoDeLongitud(lon: number): Signo {
  return SIGNOS[Math.floor(normalizar(lon) / 30)];
}

/** Grados dentro del signo (0 a 29,99…). */
export function gradoEnSigno(lon: number): number {
  return normalizar(lon) % 30;
}

export function normalizar(grados: number): number {
  const g = grados % 360;
  return g < 0 ? g + 360 : g;
}

/** Distancia angular más corta entre dos longitudes (0 a 180). */
export function distancia(a: number, b: number): number {
  const d = Math.abs(normalizar(a) - normalizar(b));
  return d > 180 ? 360 - d : d;
}

/** "14°32′" a partir de los grados dentro del signo. */
export function formatoGrado(gradosEnSigno: number): string {
  let g = Math.floor(gradosEnSigno);
  let m = Math.round((gradosEnSigno - g) * 60);
  if (m === 60) { g += 1; m = 0; }
  return `${g}°${String(m).padStart(2, "0")}′`;
}
