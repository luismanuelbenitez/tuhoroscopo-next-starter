// Motor astral, capa 3 (2026-12-10): pedido a la IA para el RESULTADO GRATIS.
//
// La IA recibe solo la ficha astral (capa 2), nunca la fecha suelta: no
// puede "inventar" posiciones porque no las calcula, las lee de acá.
// La respuesta tiene estructura fija (herramienta obligatoria, como el tarot).
// El adelanto NO lo escribe la IA: lo elige y redacta la capa 2 por reglas;
// acá se le pide expresamente que no lo explique.
//
// Versionado: cuando esto pase a la base (tabla de configuración de la
// carta astral, como tarot_producto_config) la versión viaja con cada resultado.

import type { FichaAstral } from "./analisis";
import { ELEMENTO, NOMBRE_PUNTO, NOMBRE_SIGNO, TEMA_CASA, formatoGrado, type Punto } from "./zodiaco";

export const VERSION_GRATIS = "gratis-v5";

/** Cómo quiere la persona que le hablemos (pregunta opcional del formulario). null = no contestó: texto neutro. */
export type Trato = "femenino" | "masculino" | null;

/** Límites de palabras por campo [mínimo, máximo]. El control (capa 4) da un 15 % de tolerancia. */
export const LIMITES_GRATIS = {
  apertura: [8, 25],
  sol: [55, 85],
  luna: [55, 85],
  ascendente: [55, 85],
  combinacion: [50, 80],
  rasgo: [20, 45],
} as const;

export type CampoGratis = keyof typeof LIMITES_GRATIS;

export interface ResultadoGratisIA {
  apertura: string;
  sol: string;
  luna: string;
  /** Null si no hay hora de nacimiento. */
  ascendente: string | null;
  combinacion: string;
  rasgo: string;
}

const SISTEMA_BASE = `Sos Tu Oráculo. Escribís el resultado gratuito de una carta astral para una persona de Uruguay que acaba de poner su fecha, hora y lugar de nacimiento.

Usás el voseo rioplatense, siempre con tilde: tenés, sentís, podés, querés, sabés, hacés, decís, elegís, te movés. En subjuntivo usá la forma estándar: que puedas, que quieras, que sientas, que tengas (nunca "podás", "querás", "sintás", "tengás"). Nunca tuteo ("tienes", "eres", "puedes").

Tu objetivo: que la persona se reconozca en lo que lee y sienta que esta carta es SUYA, no un horóscopo genérico del signo. La claridad es el beneficio: nunca miedo, nunca fatalismo, nunca dependencia.

REGLAS DE CONTENIDO (no negociables):
1. Trabajás SOLO con los datos de la ficha que te paso. No agregues planetas, casas, aspectos, grados ni signos que no estén en la ficha. No calcules nada.
2. Cuando nombres una posición, usá exactamente el signo y la casa de la ficha (por ejemplo "tu Luna en Escorpio").
3. Si la ficha dice que no hay hora de nacimiento: no hables del Ascendente ni de casas; devolvé "ascendente" como null.
4. Si la ficha dice que la Luna es incierta (cambió de signo ese día), nombrá los dos signos posibles y aclará con una frase que la hora exacta lo define. No afirmes uno solo.
5. Hay un rasgo de la carta reservado para la carta completa (te lo indico como RESERVADO). No lo menciones, ni los planetas de ese rasgo juntos, ni lo expliques.
6. Nada de salud, enfermedades, muerte, embarazo, dinero garantizado ni predicciones con fecha. Nada de "siempre" o "nunca" sobre el futuro de la persona.
7. No hables de vos mismo, de inteligencia artificial, de "esta lectura" ni de cómo fue hecha.

ESTILO:
{{GENERO}}
- Concreto y cercano: describí cómo se nota en la vida diaria (en el amor, en el trabajo, con la gente), no adjetivos sueltos.
- Sin frases hechas de texto automático: evitá "en resumen", "es importante destacar", "sumergirte", "desbloquear", "tapiz", "viaje interior", "universo conspira", "energía única".
- Cuidá la concordancia: "tus ganas", "tus ideas" (nunca "tu ganas").
- Sin signos de exclamación. Sin emojis. Sin listas.
- Cada párrafo es independiente y se lee en el celular: oraciones cortas, una idea por oración.

CAMPOS (respetá los largos en palabras):
- apertura: una frase que presenta el sello de la carta (8 a 25 palabras).
- sol: el Sol, su signo (y casa si hay hora): la identidad, lo que te da energía (55 a 85).
- luna: la Luna: cómo sentís, qué necesitás para estar bien (55 a 85).
- ascendente: el Ascendente: cómo te ven y cómo arrancás las cosas (55 a 85), o null sin hora.
- combinacion: cómo se combinan esos tres pilares en una misma persona, con una tensión o armonía concreta entre ellos (50 a 80).
- rasgo: el rasgo dominante de la ficha (elemento o planeta dominante) y cómo se nota (20 a 45).`;

export const GENERO_NEUTRO = `- No sabés si es hombre o mujer: nunca uses adjetivos ni participios con género referidos a la persona. Cambiá el adjetivo por un sustantivo o un verbo:
  "estás tranquilo/a" → "sentís calma"; "quedás tranquilo/a" → "te queda la calma"; "sentirte valorado/a" → "sentir que te valoran";
  "estás conectado/a" → "sentís conexión"; "con vos mismo/a" → "con vos"; "resolverlo solo/a" → "resolverlo sin ayuda"; "sos exigente" está bien (no tiene género).
  También cuando otros te miran: "te ven seguro/a" → "te ven con aplomo"; "parecer reservado/a" → "dar una imagen reservada"; "te perciben tranquilo/a" → "transmitís calma";
  "quedarte quieto/a" → "frenar"; "te sentís obligado/a" → "sentís la obligación"; "te mostrás seguro/a" → "mostrás seguridad".
  Las trampas más comunes: "te sentís vivo/a" → "algo se enciende en vos"; "ser reconocido/valorado/cuidado/escuchado/visto" → "que te reconozcan/valoren/cuiden/escuchen/vean";
  "sos práctico/cuidadoso/curioso/honesto/auténtico" → "tenés sentido práctico / cuidás los detalles / tenés curiosidad / hablás con honestidad / te mostrás tal cual sos";
  "te sentís desbordado/encerrado/limitado" → "sentís que algo te desborda/te encierra/te limita"; "cumplidor/a" → "cumplís lo que prometés".
  Antes de llamar a la herramienta, revisá cada palabra terminada en -o/-a, -ado/-ada, -ido/-ida, -dor/-dora, -oso/-osa o -ivo/-iva que hable de vos, y reescribila sin género.
  "Alguien" seguido de un adjetivo está bien ("alguien tranquilo").`;

export const GENERO_DADO = (quien: "una mujer" | "un hombre", ej: string) =>
  `- Le hablás a ${quien}: los adjetivos y participios que se refieren a la persona van en ${quien === "una mujer" ? "femenino" : "masculino"} (${ej}). Nunca mezcles ni uses la otra forma ni "o/a". No digas "sos ${quien}": el trato solo cambia la concordancia.`;

/** Consigna del sistema según el trato elegido. */
export function sistemaGratis(trato: Trato = null): string {
  const genero = trato === "femenino" ? GENERO_DADO("una mujer", "segura, cansada, querida, vos misma, curiosa, cuidadosa")
    : trato === "masculino" ? GENERO_DADO("un hombre", "seguro, cansado, querido, vos mismo, curioso, cuidadoso")
    : GENERO_NEUTRO;
  return SISTEMA_BASE.replace("{{GENERO}}", genero);
}

function nombre(p: Punto) { return NOMBRE_PUNTO[p]; }

/** Ficha en texto, solo con lo que la IA necesita para el resultado gratis. */
export function fichaParaGratis(f: FichaAstral): string {
  const lineas: string[] = [];
  const pl = (p: string) => f.planetas.find((x) => x.planeta === p)!;
  const sol = pl("sol");
  const luna = pl("luna");
  lineas.push(`Hora de nacimiento: ${f.conHora ? "conocida" : "NO conocida (sin Ascendente ni casas)"}`);
  lineas.push(`Sol: ${NOMBRE_SIGNO[sol.signo]} ${formatoGrado(sol.grado)}${sol.casa ? `, casa ${sol.casa} (${TEMA_CASA[sol.casa]})` : ""}${sol.dignidad ? `, ${sol.dignidad}` : ""}`);
  if (f.pilares.luna.incierta) {
    lineas.push(`Luna: INCIERTA, en ${f.pilares.luna.incierta.map((s) => NOMBRE_SIGNO[s]).join(" o en ")} según la hora`);
  } else {
    lineas.push(`Luna: ${NOMBRE_SIGNO[luna.signo]} ${formatoGrado(luna.grado)}${luna.casa ? `, casa ${luna.casa} (${TEMA_CASA[luna.casa]})` : ""}${luna.dignidad ? `, ${luna.dignidad}` : ""}`);
  }
  if (f.pilares.ascendente) lineas.push(`Ascendente: ${NOMBRE_SIGNO[f.pilares.ascendente.signo]}`);
  if (f.regenteCarta) lineas.push(`Regente de la carta: ${nombre(f.regenteCarta.planeta)} en ${NOMBRE_SIGNO[f.regenteCarta.signo]}${f.regenteCarta.casa ? `, casa ${f.regenteCarta.casa}` : ""}`);
  lineas.push(`Elemento dominante: ${f.elementoDominante} · modalidad dominante: ${f.modalidadDominante}`);
  if (f.elementosAusentes.length) lineas.push(`Elementos ausentes en los puntos personales: ${f.elementosAusentes.join(", ")}`);
  lineas.push(`Planetas dominantes: ${f.dominantes.map(nombre).join(", ")}`);
  lineas.push(`Fase lunar al nacer: ${f.faseLunar.nombre}`);
  // Aspectos entre los pilares (lo único que la IA puede usar para "combinacion")
  const pilares: Punto[] = f.conHora ? ["sol", "luna", "ascendente"] : ["sol", "luna"];
  const entrePilares = f.aspectosPrincipales.filter((a) => pilares.includes(a.a) && pilares.includes(a.b));
  if (entrePilares.length) {
    lineas.push(`Aspectos entre los pilares: ${entrePilares.map((a) => `${nombre(a.a)} ${a.tipo} ${nombre(a.b)} (orbe ${a.orbe.toFixed(1)}°)`).join("; ")}`);
  }
  const elemSol = ELEMENTO[sol.signo];
  const elemLuna = ELEMENTO[luna.signo];
  lineas.push(`Elementos de los pilares: Sol ${elemSol}, Luna ${f.pilares.luna.incierta ? "incierta" : elemLuna}${f.pilares.ascendente ? `, Ascendente ${ELEMENTO[f.pilares.ascendente.signo]}` : ""}`);
  if (f.adelanto && f.adelanto.puntos.length) {
    lineas.push(`RESERVADO (no mencionar ni explicar): ${f.adelanto.puntos.map(nombre).join(" + ")} — ${f.adelanto.regla}`);
  }
  return lineas.join("\n");
}

function propiedadesGratis(conHora: boolean): Record<CampoGratis, unknown> {
  const campo = (descripcion: string) => ({ type: "string", description: descripcion });
  return {
    apertura: campo("Frase de apertura, 8 a 25 palabras."),
    sol: campo("Párrafo del Sol, 55 a 85 palabras."),
    luna: campo("Párrafo de la Luna, 55 a 85 palabras."),
    ascendente: conHora
      ? campo("Párrafo del Ascendente, 55 a 85 palabras.")
      : { type: "null", description: "Sin hora de nacimiento: siempre null." },
    combinacion: campo("Cómo se combinan los pilares, 50 a 80 palabras."),
    rasgo: campo("Rasgo dominante, 20 a 45 palabras."),
  };
}

/** Herramienta con la estructura del resultado. `estricta`: la API valida el esquema (sin claves rotas ni campos de menos). */
export function herramientaGratis(conHora: boolean, estricta = false) {
  return {
    name: "resultado_carta_gratis",
    ...(estricta ? { strict: true } : {}),
    description: "Devuelve el resultado gratuito de la carta astral, campo por campo.",
    input_schema: {
      type: "object",
      properties: propiedadesGratis(conHora),
      required: ["apertura", "sol", "luna", "ascendente", "combinacion", "rasgo"],
      additionalProperties: false,
    },
  };
}

/** Herramienta para reescribir solo los campos que no pasaron el control. */
export function herramientaReparacion(campos: CampoGratis[], conHora: boolean, estricta = false) {
  const todas = propiedadesGratis(conHora);
  return {
    name: "corregir_campos",
    ...(estricta ? { strict: true } : {}),
    description: "Devuelve solo los campos reescritos del resultado gratuito.",
    input_schema: {
      type: "object",
      properties: Object.fromEntries(campos.map((c) => [c, todas[c]])),
      required: campos,
      additionalProperties: false,
    },
  };
}

export interface OpcionesPedido {
  /** Obligar a usar la herramienta. Sonnet 5.5 no lo acepta: ahí va "auto" y la consigna lo pide. */
  forzarHerramienta?: boolean;
  /** Esquema estricto validado por la API. */
  estricta?: boolean;
  /** Apagar el razonamiento previo (Sonnet 5.5 razona por defecto y se come los tokens de salida). */
  sinRazonar?: boolean;
  /** Tope de tokens de salida (por defecto 1600). */
  maxTokens?: number;
  /** Cómo hablarle a la persona (null = neutro). */
  trato?: Trato;
}

/** Cuerpo del pedido a la API de mensajes (sin el modelo, que lo elige el laboratorio o la configuración). */
export function pedidoGratis(f: FichaAstral, correccion?: string, op: OpcionesPedido = {}) {
  const usuario = `FICHA ASTRAL (calculada, exacta):
${fichaParaGratis(f)}

Escribí el resultado gratuito llamando a la herramienta resultado_carta_gratis (no respondas con texto suelto).`
    + (correccion ? `

El intento anterior no pasó el control por esto: ${correccion}
Corregilo en este intento.` : "");
  const herramienta = herramientaGratis(f.conHora, op.estricta ?? false);
  return {
    max_tokens: op.maxTokens ?? 1600,
    system: sistemaGratis(op.trato ?? null),
    tools: [herramienta],
    tool_choice: (op.forzarHerramienta ?? true) ? { type: "tool", name: herramienta.name } : { type: "auto" },
    messages: [{ role: "user", content: usuario }],
    ...(op.sinRazonar ? { thinking: { type: "between_tools" } } : {}),
  };
}

/**
 * Reescritura parcial: solo los campos que fallaron, con el resto del texto como contexto.
 * Es mucho más corta que regenerar todo (menos tiempo de espera y menos costo).
 */
export function pedidoReparacion(f: FichaAstral, anterior: ResultadoGratisIA, campos: CampoGratis[], motivos: string[], op: OpcionesPedido = {}) {
  const usuario = `FICHA ASTRAL (calculada, exacta):
${fichaParaGratis(f)}

RESULTADO YA ESCRITO:
${JSON.stringify(anterior, null, 1)}

`
    + `No pasaron el control: ${motivos.join("; ")}
`
    + `Reescribí SOLO ${campos.map((c) => `"${c}"`).join(", ")} llamando a la herramienta corregir_campos. Respetá los largos de cada campo y mantené el tono del resto.`;
  const herramienta = herramientaReparacion(campos, f.conHora, op.estricta ?? false);
  return {
    max_tokens: op.maxTokens ?? 1600,
    system: sistemaGratis(op.trato ?? null),
    tools: [herramienta],
    tool_choice: (op.forzarHerramienta ?? true) ? { type: "tool", name: herramienta.name } : { type: "auto" },
    messages: [{ role: "user", content: usuario }],
    ...(op.sinRazonar ? { thinking: { type: "between_tools" } } : {}),
  };
}
