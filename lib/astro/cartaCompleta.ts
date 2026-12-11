// Carta astral PAGA (2026-12-11, Manuel): pedido a la IA para la carta completa.
//
// Igual que el gratis: la IA recibe solo la ficha calculada (capa 2), con
// todas las posiciones, casas y aspectos; no calcula ni inventa nada.
// Estructura fija por herramienta; el control (controlCompleta.ts) revisa
// cada sección y, si falla, se reescribe solo esa sección.
//
// Secciones: los 3 pilares, planetas personales, planetas sociales, casas
// que más pesan, los 3 aspectos principales, el rasgo que el resultado gratis
// solo adelantó, el propósito (Nodo Norte y Medio Cielo) y la síntesis de
// amor, trabajo y crecimiento.

import type { CartaCalculada } from "./calculo";
import type { FichaAstral } from "./analisis";
import { GENERO_DADO, GENERO_NEUTRO, type OpcionesPedido, type Trato } from "./resultadoGratis";
import { NOMBRE_PUNTO, NOMBRE_SIGNO, TEMA_CASA, formatoGrado, type Punto } from "./zodiaco";

export const VERSION_COMPLETA = "completa-v1";

/** Límites de palabras por sección [mínimo, máximo]. El control da un 15 % de tolerancia. */
export const LIMITES_COMPLETA = {
  apertura: [40, 70],
  sol: [130, 180],
  luna: [130, 180],
  ascendente: [130, 180],
  mercurio: [80, 120],
  venus: [80, 120],
  marte: [80, 120],
  sociales: [90, 140],
  casas: [140, 200],
  aspecto1: [70, 110],
  aspecto2: [70, 110],
  aspecto3: [70, 110],
  rasgo: [90, 140],
  proposito: [100, 150],
  amor: [100, 150],
  trabajo: [100, 150],
  crecimiento: [90, 140],
  cierre: [35, 60],
} as const;

export type CampoCompleta = keyof typeof LIMITES_COMPLETA;
export type CartaCompletaIA = Record<CampoCompleta, string | null>;

/** Campos que van en null cuando no hay hora de nacimiento. */
export const SOLO_CON_HORA: CampoCompleta[] = ["ascendente", "casas"];

const nombre = (p: Punto) => NOMBRE_PUNTO[p];

/** Los 3 aspectos que se desarrollan (los de más peso según la ficha). Se titulan por código, no por la IA. */
export function aspectosElegidos(f: FichaAstral) {
  return f.aspectosPrincipales.slice(0, 3);
}

export const NOMBRE_ASPECTO: Record<string, string> = {
  conjuncion: "en conjunción con", sextil: "en sextil con", cuadratura: "en cuadratura con", trigono: "en trígono con", oposicion: "en oposición a",
};

export function tituloAspecto(a: { a: Punto; b: Punto; tipo: string }) {
  return `${nombre(a.a)} ${NOMBRE_ASPECTO[a.tipo] ?? a.tipo} ${nombre(a.b)}`;
}

const SISTEMA_BASE = `Sos Tu Oráculo. Escribís la CARTA ASTRAL COMPLETA de una persona de Uruguay que la compró. Es un informe personal que va a leer con calma, en el celular y en PDF.

Usás el voseo rioplatense, siempre con tilde: tenés, sentís, podés, querés, sabés, hacés, decís, elegís, te movés. En subjuntivo usá la forma estándar: que puedas, que quieras, que sientas, que tengas (nunca "podás", "querás", "sintás", "tengás"). Nunca tuteo ("tienes", "eres", "puedes").

Tu objetivo: que la persona se reconozca, entienda por qué es como es y se lleve algo útil para su vida. Que sienta que esta carta es SUYA: cada sección tiene que poder decirse solo de esta carta, no del signo en general. La claridad es el beneficio: nunca miedo, nunca fatalismo, nunca dependencia.

REGLAS DE CONTENIDO (no negociables):
1. Trabajás SOLO con los datos de la ficha que te paso. No agregues planetas, casas, aspectos, grados ni signos que no estén en la ficha. No calcules nada.
2. Cuando nombres una posición, usá exactamente el signo y la casa de la ficha (por ejemplo "tu Venus en Tauro, en la casa 7").
3. Si la ficha dice que no hay hora de nacimiento: no hables del Ascendente, del Medio Cielo ni de casas; devolvé "ascendente" y "casas" como null. En "proposito" usá solo el Nodo Norte por signo.
4. Si la ficha dice que la Luna es incierta, nombrá los dos signos posibles en la sección de la Luna y aclará que la hora exacta lo define.
5. Nada de salud, enfermedades, muerte, embarazo, dinero garantizado ni predicciones con fecha. Nada de "siempre" o "nunca" sobre el futuro de la persona.
6. No hables de vos mismo, de inteligencia artificial, de "esta lectura" ni de cómo fue hecha.
7. No pongas números de grados ni de orbe (nada de "0,3°"): decí "casi exacta" o "muy cerca" si hace falta.
8. Las tensiones (cuadraturas, oposiciones, planetas en exilio o caída, elementos ausentes) se cuentan como un desafío con salida concreta, nunca como un defecto o una condena.

ESTILO:
{{GENERO}}
- Concreto y cercano: cómo se nota en la vida diaria (en el amor, en el trabajo, con la gente, en las decisiones), con ejemplos de situaciones, no adjetivos sueltos.
- Cada sección suma algo nuevo: no repitas en una sección lo que ya dijiste en otra.
- Sin frases hechas de texto automático: evitá "en resumen", "es importante destacar", "sumergirte", "desbloquear", "tapiz", "viaje interior", "universo conspira", "energía única".
- Cuidá la concordancia: "tus ganas", "tus ideas" (nunca "tu ganas").
- Sin signos de exclamación. Sin emojis. Sin listas ni títulos dentro del texto (los títulos los pone el informe).
- Oraciones cortas, una idea por oración. Podés usar dos párrafos en las secciones largas (separados por una línea en blanco).

SECCIONES (respetá los largos en palabras):
- apertura: el sello de esta carta en pocas líneas: lo que más la distingue (40 a 70).
- sol: el Sol por signo, casa y dignidad: identidad, qué te da energía, cómo brillás (130 a 180).
- luna: la Luna: cómo sentís, qué necesitás para estar bien, cómo te cuidás y cuidás (130 a 180).
- ascendente: el Ascendente: cómo te ven, cómo arrancás las cosas, tu forma de entrar a un lugar (130 a 180), o null sin hora.
- mercurio: cómo pensás, aprendés y comunicás (80 a 120).
- venus: cómo amás, qué te atrae, qué valorás y disfrutás (80 a 120).
- marte: cómo actuás, peleás por lo tuyo y usás tu energía (80 a 120).
- sociales: Júpiter y Saturno: dónde se te abre el camino y dónde te toca construir con paciencia (90 a 140).
- casas: las casas que más pesan en esta carta (las de la ficha) y qué áreas de la vida concentran tu energía (140 a 200), o null sin hora.
- aspecto1, aspecto2, aspecto3: los tres aspectos principales EN EL ORDEN de la ficha, uno por campo: qué se juega entre esos dos planetas y cómo se vive (70 a 110 cada uno). Nombrá los dos planetas del aspecto.
- rasgo: el RASGO ESPECIAL de la ficha (el que el resultado gratis solo adelantó): explicalo a fondo, qué significa y cómo aprovecharlo (90 a 140).
- proposito: el Nodo Norte (y el Medio Cielo si hay hora): hacia dónde te invita a crecer tu carta y tu vocación (100 a 150).
- amor: síntesis para el amor y los vínculos, juntando lo que ya dijiste (100 a 150).
- trabajo: síntesis para el trabajo, la vocación y el dinero, sin promesas (100 a 150).
- crecimiento: el desafío principal de la carta y una forma concreta de trabajarlo (90 a 140).
- cierre: unas líneas finales cálidas, sin vender nada (35 a 60).`;

/** Consigna del sistema según el trato elegido. */
export function sistemaCompleta(trato: Trato = null): string {
  const genero = trato === "femenino" ? GENERO_DADO("una mujer", "segura, cansada, querida, vos misma, curiosa, cuidadosa")
    : trato === "masculino" ? GENERO_DADO("un hombre", "seguro, cansado, querido, vos mismo, curioso, cuidadoso")
    : GENERO_NEUTRO;
  return SISTEMA_BASE.replace("{{GENERO}}", genero);
}

const DIGNIDAD: Record<string, string> = { domicilio: "en domicilio", exaltacion: "exaltado", exilio: "en exilio", caida: "en caída" };

/** Ficha completa en texto: todo lo calculado que la IA puede usar. */
export function fichaParaCompleta(f: FichaAstral, carta: CartaCalculada): string {
  const l: string[] = [];
  l.push(`Hora de nacimiento: ${f.conHora ? "conocida" : "NO conocida (sin Ascendente, Medio Cielo ni casas)"}`);
  l.push("PLANETAS:");
  for (const p of f.planetas) {
    if (p.planeta === "luna" && f.pilares.luna.incierta) {
      l.push(`- Luna: INCIERTA, en ${f.pilares.luna.incierta.map((s) => NOMBRE_SIGNO[s]).join(" o en ")} según la hora`);
      continue;
    }
    const partes = [`${NOMBRE_SIGNO[p.signo]} ${formatoGrado(p.grado)}`];
    if (p.casa) partes.push(`casa ${p.casa} (${TEMA_CASA[p.casa]})`);
    if (p.dignidad) partes.push(DIGNIDAD[p.dignidad]);
    if (p.retrogrado) partes.push("retrógrado");
    l.push(`- ${nombre(p.planeta)}: ${partes.join(", ")}`);
  }
  if (f.pilares.ascendente) l.push(`Ascendente: ${NOMBRE_SIGNO[f.pilares.ascendente.signo]}`);
  const mc = carta.posiciones.medio_cielo;
  if (f.conHora && mc) l.push(`Medio Cielo: ${NOMBRE_SIGNO[mc.signo]}`);
  l.push(`Nodo Norte: ${NOMBRE_SIGNO[f.nodoNorte.signo]}${f.nodoNorte.casa ? `, casa ${f.nodoNorte.casa}` : ""}`);
  if (f.regenteCarta) l.push(`Regente de la carta: ${nombre(f.regenteCarta.planeta)} en ${NOMBRE_SIGNO[f.regenteCarta.signo]}${f.regenteCarta.casa ? `, casa ${f.regenteCarta.casa}` : ""}`);
  l.push(`Elementos (peso): ${Object.entries(f.elementos).map(([e, v]) => `${e} ${v.toFixed(1)}`).join(", ")} · dominante: ${f.elementoDominante}${f.elementosAusentes.length ? ` · ausentes: ${f.elementosAusentes.join(", ")}` : ""}`);
  l.push(`Modalidades (peso): ${Object.entries(f.modalidades).map(([m, v]) => `${m} ${v.toFixed(1)}`).join(", ")} · dominante: ${f.modalidadDominante}`);
  l.push(`Planetas dominantes: ${f.dominantes.map(nombre).join(", ")} · signo dominante: ${NOMBRE_SIGNO[f.signoDominante]}`);
  if (f.conHora) {
    // Casas que más pesan: la dominante + las que tienen 2 o más planetas.
    const cuenta = new Map<number, string[]>();
    for (const p of f.planetas) if (p.casa) cuenta.set(p.casa, [...(cuenta.get(p.casa) ?? []), nombre(p.planeta)]);
    const pesadas = [...cuenta.entries()].filter(([c, ps]) => ps.length >= 2 || c === f.casaDominante).sort((a, b) => b[1].length - a[1].length);
    l.push(`Casas que más pesan: ${pesadas.map(([c, ps]) => `casa ${c} (${TEMA_CASA[c]}): ${ps.join(", ")}`).join("; ") || "ninguna concentrada"}${f.casaDominante ? ` · casa dominante: ${f.casaDominante}` : ""}`);
  }
  if (f.hemisferios) l.push(`Hemisferios (planetas): arriba ${f.hemisferios.arriba}, abajo ${f.hemisferios.abajo}, este ${f.hemisferios.este}, oeste ${f.hemisferios.oeste}`);
  if (f.figuras.length) l.push(`Figuras: ${f.figuras.map((x) => `${x.tipo.replace(/_/g, " ")} (${x.puntos.map(nombre).join(", ")})`).join("; ")}`);
  l.push(`Fase lunar al nacer: ${f.faseLunar.nombre}`);
  if (f.retrogrados.length) l.push(`Retrógrados: ${f.retrogrados.map(nombre).join(", ")}`);
  const asp = aspectosElegidos(f);
  l.push(`ASPECTOS PRINCIPALES (en orden, para aspecto1, aspecto2 y aspecto3):`);
  asp.forEach((a, i) => l.push(`${i + 1}. ${tituloAspecto(a)} (orbe ${a.orbe.toFixed(1)}°)`));
  const otros = f.aspectosPrincipales.slice(3, 8);
  if (otros.length) l.push(`Otros aspectos (solo como contexto): ${otros.map((a) => `${tituloAspecto(a)} (${a.orbe.toFixed(1)}°)`).join("; ")}`);
  if (f.adelanto) l.push(`RASGO ESPECIAL (para "rasgo"): ${f.adelanto.texto} — ${f.adelanto.regla}`);
  else l.push(`RASGO ESPECIAL (para "rasgo"): el planeta dominante ${nombre(f.dominantes[0])}`);
  return l.join("\n");
}

function propiedades(conHora: boolean, nAspectos: number): Record<CampoCompleta, unknown> {
  const campo = (d: string) => ({ type: "string", description: d });
  const limite = (c: CampoCompleta) => `${LIMITES_COMPLETA[c][0]} a ${LIMITES_COMPLETA[c][1]} palabras`;
  const nulo = { type: "null", description: "Sin hora de nacimiento: siempre null." };
  const sinAspecto = { type: "null", description: "La ficha no tiene este aspecto: siempre null." };
  return {
    apertura: campo(`Sello de la carta, ${limite("apertura")}.`),
    sol: campo(`El Sol, ${limite("sol")}.`),
    luna: campo(`La Luna, ${limite("luna")}.`),
    ascendente: conHora ? campo(`El Ascendente, ${limite("ascendente")}.`) : nulo,
    mercurio: campo(`Mercurio, ${limite("mercurio")}.`),
    venus: campo(`Venus, ${limite("venus")}.`),
    marte: campo(`Marte, ${limite("marte")}.`),
    sociales: campo(`Júpiter y Saturno, ${limite("sociales")}.`),
    casas: conHora ? campo(`Casas que más pesan, ${limite("casas")}.`) : nulo,
    aspecto1: nAspectos >= 1 ? campo(`Primer aspecto de la ficha, ${limite("aspecto1")}.`) : sinAspecto,
    aspecto2: nAspectos >= 2 ? campo(`Segundo aspecto de la ficha, ${limite("aspecto2")}.`) : sinAspecto,
    aspecto3: nAspectos >= 3 ? campo(`Tercer aspecto de la ficha, ${limite("aspecto3")}.`) : sinAspecto,
    rasgo: campo(`El rasgo especial, ${limite("rasgo")}.`),
    proposito: campo(`Propósito (Nodo Norte${conHora ? " y Medio Cielo" : ""}), ${limite("proposito")}.`),
    amor: campo(`Síntesis para el amor, ${limite("amor")}.`),
    trabajo: campo(`Síntesis para el trabajo, ${limite("trabajo")}.`),
    crecimiento: campo(`Desafío principal y cómo trabajarlo, ${limite("crecimiento")}.`),
    cierre: campo(`Cierre, ${limite("cierre")}.`),
  };
}

const CAMPOS = Object.keys(LIMITES_COMPLETA) as CampoCompleta[];

function herramienta(nombreH: string, campos: CampoCompleta[], conHora: boolean, nAspectos: number, estricta: boolean, descripcion: string) {
  const todas = propiedades(conHora, nAspectos);
  return {
    name: nombreH,
    ...(estricta ? { strict: true } : {}),
    description: descripcion,
    input_schema: {
      type: "object",
      properties: Object.fromEntries(campos.map((c) => [c, todas[c]])),
      required: campos,
      additionalProperties: false,
    },
  };
}

function cuerpo(sistema: string, h: ReturnType<typeof herramienta>, usuario: string, op: OpcionesPedido) {
  return {
    max_tokens: op.maxTokens ?? 4000,
    system: sistema,
    tools: [h],
    tool_choice: (op.forzarHerramienta ?? true) ? { type: "tool", name: h.name } : { type: "auto" },
    messages: [{ role: "user", content: usuario }],
    ...(op.sinRazonar ? { thinking: { type: "between_tools" } } : {}),
  };
}

/**
 * La carta se pide en 2 partes en paralelo: la función de IA acepta hasta
 * 4000 tokens de salida por pedido y así la espera se reduce a la mitad.
 */
export const PARTES: Record<1 | 2, CampoCompleta[]> = {
  1: ["apertura", "sol", "luna", "ascendente", "mercurio", "venus", "marte", "sociales", "casas"],
  2: ["aspecto1", "aspecto2", "aspecto3", "rasgo", "proposito", "amor", "trabajo", "crecimiento", "cierre"],
};

/** Pedido de una parte de la carta completa (sin el modelo). */
export function pedidoCompleta(f: FichaAstral, carta: CartaCalculada, parte: 1 | 2, op: OpcionesPedido = {}) {
  const campos = PARTES[parte];
  const h = herramienta("carta_completa", campos, f.conHora, aspectosElegidos(f).length, op.estricta ?? false, "Devuelve estas secciones de la carta astral completa.");
  const usuario = `FICHA ASTRAL (calculada, exacta):
${fichaParaCompleta(f, carta)}

En este pedido escribí SOLO estas secciones: ${campos.join(", ")}. ${parte === 1
    ? "Las demás (aspectos, rasgo, propósito y síntesis) van en otra parte del informe: no las adelantes."
    : "Los pilares y los planetas uno por uno ya están descritos en otra parte del informe: no los vuelvas a describir, usalos para unir y sintetizar."}
Llamá a la herramienta carta_completa (no respondas con texto suelto).`;
  return cuerpo(sistemaCompleta(op.trato ?? null), h, usuario, op);
}

/** Reescritura de las secciones que no pasaron el control. */
export function pedidoReparacionCompleta(f: FichaAstral, carta: CartaCalculada, anterior: CartaCompletaIA, campos: CampoCompleta[], motivos: string[], op: OpcionesPedido = {}) {
  const h = herramienta("corregir_secciones", campos, f.conHora, aspectosElegidos(f).length, op.estricta ?? false, "Devuelve solo las secciones reescritas de la carta completa.");
  const usuario = `FICHA ASTRAL (calculada, exacta):
${fichaParaCompleta(f, carta)}

CARTA YA ESCRITA:
${JSON.stringify(anterior, null, 1)}

No pasaron el control: ${motivos.join("; ")}
Reescribí SOLO ${campos.map((c) => `"${c}"`).join(", ")} llamando a la herramienta corregir_secciones. Respetá los largos y mantené el tono del resto.`;
  return cuerpo(sistemaCompleta(op.trato ?? null), h, usuario, { ...op, maxTokens: 3000 });
}
