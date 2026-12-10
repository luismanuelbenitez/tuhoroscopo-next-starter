// Motor astral, capa 4 (2026-12-10): control del resultado gratis ANTES de mostrarlo.
//
// Cruza el texto de la IA contra la ficha calculada. Si algo no cuadra, el
// resultado se rechaza y se regenera (con el motivo como corrección).
// Reglas determinísticas: no usa IA, no cuesta nada.

import type { FichaAstral } from "./analisis";
import { LIMITES_GRATIS, type CampoGratis, type ResultadoGratisIA } from "./resultadoGratis";
import { NOMBRE_SIGNO, SIGNOS, type Signo } from "./zodiaco";

export interface ResultadoControl {
  ok: boolean;
  fallas: string[];
  /** Avisos que no rechazan (para revisar en el laboratorio). */
  avisos: string[];
}

const TOLERANCIA = 0.15;

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const palabras = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Nombre del signo (sin tildes, minúscula) → clave. */
const SIGNO_POR_NOMBRE = new Map<string, Signo>(SIGNOS.map((s) => [sinTildes(NOMBRE_SIGNO[s]), s]));
const PATRON_SIGNO = SIGNOS.map((s) => sinTildes(NOMBRE_SIGNO[s])).join("|");

const PLANETAS_TEXTO: Record<string, string> = {
  sol: "sol", luna: "luna", mercurio: "mercurio", venus: "venus", marte: "marte",
  jupiter: "jupiter", saturno: "saturno", urano: "urano", neptuno: "neptuno", pluton: "pluton",
};

/** Tuteo: verbos frecuentes en segunda persona de "tú". */
const TUTEO = /\b(tienes|eres|puedes|sientes|quieres|necesitas|buscas|sabes|vives|haces|piensas|amas|te sientes|estás buscando|tú)\b/;

/** Expresiones que fijan el género de la persona (no lo sabemos). */
// Verbo que habla de la persona + (adverbios) + (otros adjetivos sin género en serie) + adjetivo con género.
// El adjetivo se detecta por lista y, en general, por terminación: participios (-ado/-ido), -dor/-dora, -oso/-osa, -ico/-ica, -ivo/-iva.
const VERBO_GENERO = "(?:sos|seas|ser|estás|estas|estés|estar|te sentís|te sentis|te sientas|sientas|sentirte|sentirse|verse|te hace sentir|quedás|quedes|te quedás|te quedes|quedarte|parecer|parecés|parezcas|te ven|te vean|te ves|te veas|verte|te perciben|te percibe|te notan|te describen|te volvés|volverte|te ponés|ponerte|te deja|dejarte|te mostrás|mostrarte|te hace|te hacen|te vuelve|te toman por|te tomen por)";
const ADVERBIOS_GENERO = "(?: (?:muy|más|menos|algo|bastante|demasiado|tan|poco|un poco|medio|siempre|a veces|más bien))*";
const SERIE_GENERO = "(?: [a-záéíóúñ]+(?:,| y| e)){0,2}";
const ADJ_LISTA = "solo|sola|segur[oa]|tranquil[oa]|list[oa]|tímid[oa]|abiert[oa]|dispuest[oa]|quiet[oa]|frí[oa]|seri[oa]|atent[oa]|lent[oa]|dur[oa]|genuin[oa]|sincer[oa]|honest[oa]|direct[oa]|franc[oa]|discret[oa]|modest[oa]|cálid[oa]|ingenu[oa]|madur[oa]|buen[oa]|mal[oa]|terc[oa]|prolij[oa]|complet[oa]|plen[oa]|sol[oa]";
const ADJ_TERMINACION = "(?!(?:nada|cada|todo|toda|como|algo|modo|lado|alrededor|médico|público|mismo|misma|demasiado|demasiada|cuidado)\\b)[a-záéíóúñ]+(?:ad[oa]|id[oa]|íd[oa]|dor|dora|os[oa]|ic[oa]|iv[oa])";
export const GENERO = new RegExp(
  `\\b(vos mism[oa]|por vos mism[oa]|con vos mism[oa]|${VERBO_GENERO}${ADVERBIOS_GENERO}${SERIE_GENERO} (?:${ADJ_LISTA}|${ADJ_TERMINACION})s?|resolverlo sol[oa]|(?:hacerlo|cargarlo|arreglártelas) sol[oa])\\b`,
);

const PROHIBIDAS: [RegExp, string][] = [
  [/\b(enfermedad|enfermar|cancer de|diagnostic|muerte|morir|fallec|embaraz)/, "tema prohibido (salud, muerte o embarazo)"],
  [/\b(inteligencia artificial|como ia|modelo de lenguaje|esta lectura fue)/, "habla de cómo fue hecho"],
  [/\b(en resumen|es importante destacar|sumergirte|desbloquea|tapiz|viaje interior|el universo conspira|energia unica)/, "frase hecha de texto automático"],
  [/\b(vas a ganar|vas a cobrar|dinero asegurado|te garantiz)/, "promesa de dinero o garantía"],
  [/\b(siempre vas a|nunca vas a|nunca vas)\b/, "predicción absoluta"],
  [/!/, "signo de exclamación"],
];

export function controlarGratis(r: ResultadoGratisIA | null | undefined, f: FichaAstral): ResultadoControl {
  const fallas: string[] = [];
  const avisos: string[] = [];
  if (!r || typeof r !== "object") return { ok: false, fallas: ["la respuesta no tiene la estructura pedida"], avisos };

  // 1) Campos presentes y largos
  for (const campo of Object.keys(LIMITES_GRATIS) as CampoGratis[]) {
    const v = r[campo];
    if (campo === "ascendente" && !f.conHora) {
      if (v !== null && v !== undefined && String(v).trim() !== "") fallas.push("escribió el Ascendente sin hora de nacimiento");
      continue;
    }
    if (typeof v !== "string" || !v.trim()) { fallas.push(`falta el campo "${campo}"`); continue; }
    const n = palabras(v);
    const [min, max] = LIMITES_GRATIS[campo];
    if (n < Math.floor(min * (1 - TOLERANCIA)) || n > Math.ceil(max * (1 + TOLERANCIA))) {
      fallas.push(`"${campo}" tiene ${n} palabras (pedido ${min} a ${max})`);
    } else if (n < min || n > max) {
      avisos.push(`"${campo}" con ${n} palabras, dentro de la tolerancia`);
    }
  }

  const textos = (Object.keys(LIMITES_GRATIS) as CampoGratis[]).map((c) => (typeof r[c] === "string" ? (r[c] as string) : ""));
  const todo = sinTildes(textos.join("\n"));

  // 2) Voseo: se revisa CON tildes ("hacés" es voseo, "haces" es tuteo)
  const conTildes = textos.join("\n").toLowerCase();
  const tuteo = TUTEO.exec(conTildes);
  if (tuteo) fallas.push(`usa tuteo ("${tuteo[0]}")`);

  // 2b) Género: no sabemos si es hombre o mujer
  const genero = GENERO.exec(conTildes);
  if (genero) fallas.push(`asume el género de la persona ("${genero[0]}")`);

  // 3) Frases y temas prohibidos
  for (const [re, motivo] of PROHIBIDAS) if (re.test(todo)) fallas.push(motivo);

  // 4) Posiciones: "<planeta> en <signo>" tiene que coincidir con la ficha
  const signoDe = (planeta: string): Signo[] => {
    if (planeta === "luna" && f.pilares.luna.incierta) return f.pilares.luna.incierta;
    if (planeta === "ascendente") return f.pilares.ascendente ? [f.pilares.ascendente.signo] : [];
    const p = f.planetas.find((x) => x.planeta === planeta);
    return p ? [p.signo] : [];
  };
  const reSigno = new RegExp(`\\b(sol|luna|ascendente|${Object.values(PLANETAS_TEXTO).join("|")})\\s+(?:esta\\s+|ubicad[oa]\\s+)?en\\s+(${PATRON_SIGNO})\\b`, "g");
  for (const m of todo.matchAll(reSigno)) {
    const esperado = signoDe(m[1]);
    const dicho = SIGNO_POR_NOMBRE.get(m[2])!;
    if (esperado.length && !esperado.includes(dicho)) {
      fallas.push(`dice "${m[1]} en ${m[2]}" y la carta tiene ${m[1]} en ${esperado.map((s) => NOMBRE_SIGNO[s]).join(" o ")}`);
    }
  }

  // 5) Casas: "<planeta> en (tu) casa N" tiene que coincidir; sin hora no se habla de casas
  if (!f.conHora) {
    if (/\bcasa\s+(\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/.test(todo)) fallas.push("habla de casas sin hora de nacimiento");
    if (/\bascendente\b/.test(todo)) fallas.push("nombra el Ascendente sin hora de nacimiento");
  } else {
    const reCasa = new RegExp(`\\b(sol|luna|${Object.values(PLANETAS_TEXTO).join("|")})\\b[^.]{0,40}?\\ben (?:tu |la )?casa (\\d{1,2})\\b`, "g");
    for (const m of todo.matchAll(reCasa)) {
      const p = f.planetas.find((x) => x.planeta === m[1]);
      if (p && p.casa !== Number(m[2])) fallas.push(`dice "${m[1]} en casa ${m[2]}" y está en la casa ${p.casa}`);
    }
  }

  // 6) Luna incierta: tiene que nombrar los dos signos
  if (f.pilares.luna.incierta) {
    const [a, b] = f.pilares.luna.incierta.map((s) => sinTildes(NOMBRE_SIGNO[s]));
    const luna = sinTildes(r.luna ?? "");
    if (!(luna.includes(a) && luna.includes(b))) fallas.push(`la Luna es incierta y no nombra los dos signos (${a} y ${b})`);
  }

  // 7) El rasgo reservado para el adelanto no se explica:
  //    los planetas del adelanto (fuera de Sol y Luna) no pueden aparecer juntos en un mismo párrafo
  const reservados = (f.adelanto?.puntos ?? []).filter((p) => p !== "sol" && p !== "luna" && p !== "ascendente" && p !== "medio_cielo");
  if (f.adelanto && f.adelanto.puntos.length >= 2) {
    const nombres = f.adelanto.puntos.map((p) => PLANETAS_TEXTO[p] ?? sinTildes(p));
    for (const t of textos.map(sinTildes)) {
      if (nombres.every((n) => new RegExp(`\\b${n}\\b`).test(t))) { fallas.push("explica el rasgo reservado para la carta completa"); break; }
    }
  }
  for (const p of reservados) {
    if (new RegExp(`\\b${PLANETAS_TEXTO[p] ?? p}\\b`).test(todo)) avisos.push(`nombra ${p}, que está en el rasgo reservado`);
  }

  // 8) Planetas que no son pilares ni dominantes: aviso (posible invención)
  const permitidos = new Set(["sol", "luna", ...f.dominantes, ...(f.regenteCarta ? [f.regenteCarta.planeta] : [])]);
  for (const [clave, texto] of Object.entries(PLANETAS_TEXTO)) {
    if (!permitidos.has(clave as never) && new RegExp(`\\b${texto}\\b`).test(todo)) avisos.push(`nombra ${texto}, que no está entre los datos destacados`);
  }

  return { ok: fallas.length === 0, fallas, avisos };
}
