// Motor astral, capa 4 (2026-12-10): control del resultado gratis ANTES de mostrarlo.
//
// Cruza el texto de la IA contra la ficha calculada. Si algo no cuadra, el
// resultado se rechaza y se regenera (con el motivo como corrección).
// Reglas determinísticas: no usa IA, no cuesta nada.

import type { FichaAstral } from "./analisis";
import { LIMITES_GRATIS, type CampoGratis, type ResultadoGratisIA, type Trato } from "./resultadoGratis";
import { NOMBRE_SIGNO, SIGNOS, type Signo } from "./zodiaco";

export interface ResultadoControl {
  ok: boolean;
  fallas: string[];
  /** Avisos que no rechazan (para revisar en el laboratorio). */
  avisos: string[];
  /** Campos que hay que reescribir (la reparación pide solo esos). */
  campos: CampoGratis[];
}

const TOLERANCIA = 0.15;

export const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const palabras = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Nombre del signo (sin tildes, minúscula) → clave. */
export const SIGNO_POR_NOMBRE = new Map<string, Signo>(SIGNOS.map((s) => [sinTildes(NOMBRE_SIGNO[s]), s]));
export const PATRON_SIGNO = SIGNOS.map((s) => sinTildes(NOMBRE_SIGNO[s])).join("|");

export const PLANETAS_TEXTO: Record<string, string> = {
  sol: "sol", luna: "luna", mercurio: "mercurio", venus: "venus", marte: "marte",
  jupiter: "jupiter", saturno: "saturno", urano: "urano", neptuno: "neptuno", pluton: "pluton",
};

/** Palabra entera también con tildes (\b de JavaScript no reconoce "á" como letra). */
const palabra = (patron: string, flags = "") => new RegExp(`(?<![a-záéíóúñü])(?:${patron})(?![a-záéíóúñü])`, flags);

/** Tuteo: verbos frecuentes en segunda persona de "tú". */
export const TUTEO = palabra("tienes|eres|puedes|sientes|quieres|necesitas|buscas|sabes|vives|haces|piensas|amas|crees|debes|conoces|dices|vienes|sales|pones|mereces|pareces|ofreces|eliges|sigues|prefieres|te sientes|estás buscando|tú");

/** Voseo sin tilde ("podes", "te moves") o subjuntivo no estándar ("podás"). Se revisa con tildes. */
export const VOSEO_MAL = palabra("podes|queres|tenes|sentis|decis|moves|venis|vivis|elegis|seguis|pensas|hablas|cuidas|arrancas|mostras|preferis|podás|querás|sintás|tengás|sepás|movás");

/** Expresiones que fijan el género de la persona (no lo sabemos). */
// Verbo que habla de la persona + (adverbios) + (otros adjetivos sin género en serie) + adjetivo con género.
// El adjetivo se detecta por lista y, en general, por terminación: participios (-ado/-ido), -dor/-dora, -oso/-osa, -ico/-ica, -ivo/-iva.
const VERBO_GENERO = "(?:sos|seas|ser|estás|estas|estés|estar|te sentís|te sentis|te sientas|sientas|sentirte|te hace sentir|quedás|quedes|te quedás|te quedes|quedarte|parecer|parecés|parezcas|te ven|te vean|te ves|te veas|verte|te perciben|te percibe|te notan|te describen|te volvés|volverte|te ponés|ponerte|te deja|dejarte|te mostrás|mostrarte|te hace|te hacen|te vuelve|te toman por|te tomen por)";
const ADVERBIOS_GENERO = "(?: (?:muy|más|menos|algo|bastante|demasiado|tan|poco|un poco|medio|siempre|a veces|más bien))*";
const SERIE_GENERO = "(?: [a-záéíóúñ]+(?:,| y| e)){0,2}";
const ADJ_LISTA = "solo|sola|segur[oa]|tranquil[oa]|list[oa]|tímid[oa]|abiert[oa]|dispuest[oa]|quiet[oa]|frí[oa]|seri[oa]|atent[oa]|lent[oa]|dur[oa]|genuin[oa]|sincer[oa]|honest[oa]|direct[oa]|franc[oa]|discret[oa]|modest[oa]|cálid[oa]|ingenu[oa]|madur[oa]|buen[oa]|mal[oa]|terc[oa]|prolij[oa]|complet[oa]|plen[oa]|sol[oa]|rar[oa]|lind[oa]|bonit[oa]|loc[oa]|tont[oa]";
const ADJ_TERMINACION = "(?!(?:nada|cada|todo|toda|como|algo|modo|lado|alrededor|médico|público|mismo|misma|demasiado|demasiada|cuidado)\\b)[a-záéíóúñ]+(?:ad[oa]|id[oa]|íd[oa]|dor|dora|os[oa]|ic[oa]|iv[oa])";
export const GENERO = new RegExp(
  `\\b(vos mism[oa]|por vos mism[oa]|con vos mism[oa]|${VERBO_GENERO}${ADVERBIOS_GENERO}${SERIE_GENERO} (?:${ADJ_LISTA}|${ADJ_TERMINACION})s?|resolverlo sol[oa]|(?:hacerlo|cargarlo|arreglártelas) sol[oa])\\b`,
  "g",
);

/** Género gramatical de lo encontrado: por la última palabra. */
function generoDe(frase: string): "femenino" | "masculino" {
  const ultima = frase.trim().split(/\s+/).pop() ?? "";
  return /(?:a|as|dora|doras)$/.test(ultima) ? "femenino" : "masculino";
}

/** Frases con género que no corresponden al trato: con trato neutro, todas; con trato dado, las de la otra forma. */
export function generoQueNoCorresponde(texto: string, trato: Trato): string[] {
  const malas: string[] = [];
  for (const m of texto.toLowerCase().matchAll(GENERO)) {
    if (trato === null || generoDe(m[0]) !== trato) malas.push(m[0]);
  }
  return malas;
}

/** "tu" con un plural ("tu ganas" → "tus ganas"). Se excluyen palabras que terminan en s y son singulares. */
export const TU_PLURAL = palabra("tu (?!(?:mes|lunes|martes|miércoles|jueves|viernes|cumpleaños|dios|tos|atlas|caos|cosmos|paraguas|aries)(?![a-záéíóúñü]))[a-záéíóúñ]+(?:as|es|os)");

export const PROHIBIDAS: [RegExp, string][] = [
  [/\b(enfermedad|enfermar|cancer de|diagnostic|muerte|morir|fallec|embaraz)/, "tema prohibido (salud, muerte o embarazo)"],
  [/\b(inteligencia artificial|como ia|modelo de lenguaje|esta lectura fue)/, "habla de cómo fue hecho"],
  [/\b(en resumen|es importante destacar|sumergirte|desbloquea|tapiz|viaje interior|el universo conspira|energia unica)/, "frase hecha de texto automático"],
  [/\b(vas a ganar|vas a cobrar|dinero asegurado|te garantiz)/, "promesa de dinero o garantía"],
  [/\b(siempre vas a|nunca vas a|nunca vas)\b/, "predicción absoluta"],
  [/!/, "signo de exclamación"],
];

export function controlarGratis(r: ResultadoGratisIA | null | undefined, f: FichaAstral, trato: Trato = null): ResultadoControl {
  const fallas: string[] = [];
  const avisos: string[] = [];
  const malos = new Set<CampoGratis>();
  const CAMPOS = Object.keys(LIMITES_GRATIS) as CampoGratis[];
  const falla = (campo: CampoGratis, motivo: string) => { fallas.push(`${campo}: ${motivo}`); malos.add(campo); };
  if (!r || typeof r !== "object") return { ok: false, fallas: ["la respuesta no tiene la estructura pedida"], avisos, campos: CAMPOS };

  const signoDe = (planeta: string): Signo[] => {
    if (planeta === "luna" && f.pilares.luna.incierta) return f.pilares.luna.incierta;
    if (planeta === "ascendente") return f.pilares.ascendente ? [f.pilares.ascendente.signo] : [];
    const p = f.planetas.find((x) => x.planeta === planeta);
    return p ? [p.signo] : [];
  };
  const reSigno = new RegExp(`\\b(sol|luna|ascendente|${Object.values(PLANETAS_TEXTO).join("|")})\\s+(?:esta\\s+|ubicad[oa]\\s+)?en\\s+(${PATRON_SIGNO})\\b`, "g");
  const reCasa = new RegExp(`\\b(sol|luna|${Object.values(PLANETAS_TEXTO).join("|")})\\b[^.]{0,40}?\\ben (?:tu |la )?casa (\\d{1,2})\\b`, "g");
  const reservados = (f.adelanto?.puntos ?? []).filter((p) => p !== "sol" && p !== "luna" && p !== "ascendente" && p !== "medio_cielo");
  const nombresAdelanto = (f.adelanto?.puntos ?? []).map((p) => PLANETAS_TEXTO[p] ?? sinTildes(p));
  const permitidos = new Set(["sol", "luna", ...f.dominantes, ...(f.regenteCarta ? [f.regenteCarta.planeta] : [])]);

  for (const campo of CAMPOS) {
    const v = r[campo];
    // 1) Presencia y largo
    if (campo === "ascendente" && !f.conHora) {
      if (v !== null && v !== undefined && String(v).trim() !== "") falla(campo, "escribió el Ascendente sin hora de nacimiento");
      continue;
    }
    if (typeof v !== "string" || !v.trim()) { falla(campo, "falta el campo"); continue; }
    const n = palabras(v);
    const [min, max] = LIMITES_GRATIS[campo];
    if (n < Math.floor(min * (1 - TOLERANCIA)) || n > Math.ceil(max * (1 + TOLERANCIA))) falla(campo, `tiene ${n} palabras (pedido ${min} a ${max})`);
    else if (n < min || n > max) avisos.push(`"${campo}" con ${n} palabras, dentro de la tolerancia`);

    const conTildes = v.toLowerCase();
    const t = sinTildes(v);

    // 2) Voseo con tildes, sin tuteo
    const tuteo = TUTEO.exec(conTildes);
    if (tuteo) falla(campo, `usa tuteo ("${tuteo[0]}")`);
    const voseo = VOSEO_MAL.exec(conTildes);
    if (voseo) falla(campo, `voseo mal escrito ("${voseo[0]}"; va con tilde o en subjuntivo estándar)`);
    const tuPlural = TU_PLURAL.exec(conTildes);
    if (tuPlural) falla(campo, `error de concordancia ("${tuPlural[0]}"; con plural va "tus")`);

    // 2b) Género según el trato elegido
    const genero = generoQueNoCorresponde(v, trato);
    if (genero.length) {
      falla(campo, trato === null
        ? `asume el género de la persona ("${genero.join('", "')}"); escribilo sin género`
        : `no concuerda con el trato ${trato} ("${genero.join('", "')}")`);
    }

    // 3) Frases y temas prohibidos
    for (const [re, motivo] of PROHIBIDAS) if (re.test(t)) falla(campo, motivo);

    // 4) Posiciones: "<planeta> en <signo>" tiene que coincidir con la ficha
    for (const m of t.matchAll(reSigno)) {
      const esperado = signoDe(m[1]);
      const dicho = SIGNO_POR_NOMBRE.get(m[2])!;
      if (esperado.length && !esperado.includes(dicho)) {
        falla(campo, `dice "${m[1]} en ${m[2]}" y la carta tiene ${m[1]} en ${esperado.map((s) => NOMBRE_SIGNO[s]).join(" o ")}`);
      }
    }

    // 5) Casas; sin hora no se habla de casas ni de Ascendente
    if (!f.conHora) {
      if (/\bcasa\s+(\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/.test(t)) falla(campo, "habla de casas sin hora de nacimiento");
      if (/\bascendente\b/.test(t)) falla(campo, "nombra el Ascendente sin hora de nacimiento");
    } else {
      for (const m of t.matchAll(reCasa)) {
        const p = f.planetas.find((x) => x.planeta === m[1]);
        if (p && p.casa !== Number(m[2])) falla(campo, `dice "${m[1]} en casa ${m[2]}" y está en la casa ${p.casa}`);
      }
    }

    // 7) El rasgo reservado para el adelanto no se explica (sus planetas juntos en un mismo párrafo)
    if (f.adelanto && f.adelanto.puntos.length >= 2 && nombresAdelanto.every((x) => new RegExp(`\\b${x}\\b`).test(t))) {
      falla(campo, "explica el rasgo reservado para la carta completa");
    }
    for (const p of reservados) {
      if (new RegExp(`\\b${PLANETAS_TEXTO[p] ?? p}\\b`).test(t)) avisos.push(`nombra ${p}, que está en el rasgo reservado`);
    }

    // 8) Planetas que no son pilares ni dominantes: aviso (posible invención)
    for (const [clave, texto] of Object.entries(PLANETAS_TEXTO)) {
      if (!permitidos.has(clave as never) && new RegExp(`\\b${texto}\\b`).test(t)) avisos.push(`nombra ${texto}, que no está entre los datos destacados`);
    }
  }

  // 6) Luna incierta: el párrafo de la Luna tiene que nombrar los dos signos
  if (f.pilares.luna.incierta) {
    const [a, b] = f.pilares.luna.incierta.map((s) => sinTildes(NOMBRE_SIGNO[s]));
    const luna = sinTildes(r.luna ?? "");
    if (!(luna.includes(a) && luna.includes(b))) falla("luna", `la Luna es incierta y no nombra los dos signos (${a} y ${b})`);
  }

  return { ok: fallas.length === 0, fallas, avisos: [...new Set(avisos)], campos: [...malos] };
}
