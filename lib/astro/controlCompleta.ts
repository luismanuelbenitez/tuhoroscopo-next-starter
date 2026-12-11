// Carta astral PAGA (2026-12-11): control de la carta completa antes de
// guardarla. Mismas reglas que el gratis (control.ts), por sección, más:
// cada aspecto nombra sus dos planetas y la sección "rasgo" se explica.
// Reglas determinísticas: no usa IA, no cuesta nada.

import type { FichaAstral } from "./analisis";
import {
  PATRON_SIGNO, PLANETAS_TEXTO, PROHIBIDAS, SIGNO_POR_NOMBRE, TUTEO, TU_PLURAL, VOSEO_MAL,
  generoQueNoCorresponde, palabras, sinTildes,
} from "./control";
import { LIMITES_COMPLETA, SOLO_CON_HORA, aspectosElegidos, type CampoCompleta, type CartaCompletaIA } from "./cartaCompleta";
import type { Trato } from "./resultadoGratis";
import { NOMBRE_PUNTO, NOMBRE_SIGNO, type Punto, type Signo } from "./zodiaco";

export interface ControlCompleta {
  ok: boolean;
  fallas: string[];
  avisos: string[];
  campos: CampoCompleta[];
}

const TOLERANCIA = 0.15;
const CAMPOS = Object.keys(LIMITES_COMPLETA) as CampoCompleta[];

export function controlarCompleta(r: CartaCompletaIA | null | undefined, f: FichaAstral, trato: Trato = null): ControlCompleta {
  const fallas: string[] = [];
  const avisos: string[] = [];
  const malos = new Set<CampoCompleta>();
  const falla = (c: CampoCompleta, m: string) => { fallas.push(`${c}: ${m}`); malos.add(c); };
  if (!r || typeof r !== "object") return { ok: false, fallas: ["la respuesta no tiene la estructura pedida"], avisos, campos: CAMPOS };

  const aspectos = aspectosElegidos(f);
  const signoDe = (planeta: string): Signo[] => {
    if (planeta === "luna" && f.pilares.luna.incierta) return f.pilares.luna.incierta;
    if (planeta === "ascendente") return f.pilares.ascendente ? [f.pilares.ascendente.signo] : [];
    const p = f.planetas.find((x) => x.planeta === planeta);
    return p ? [p.signo] : [];
  };
  const planetasRe = Object.values(PLANETAS_TEXTO).join("|");
  const reSigno = new RegExp(`\\b(ascendente|${planetasRe})\\s+(?:esta\\s+|ubicad[oa]\\s+)?en\\s+(${PATRON_SIGNO})\\b`, "g");
  const reCasa = new RegExp(`\\b(${planetasRe})\\b[^.]{0,40}?\\ben (?:tu |la )?casa (\\d{1,2})\\b`, "g");

  for (const campo of CAMPOS) {
    const v = r[campo];
    const idxAspecto = campo.startsWith("aspecto") ? Number(campo.slice(-1)) - 1 : -1;
    const debeSerNulo = (!f.conHora && SOLO_CON_HORA.includes(campo)) || (idxAspecto >= 0 && idxAspecto >= aspectos.length);
    if (debeSerNulo) {
      if (v !== null && v !== undefined && String(v).trim() !== "") falla(campo, "escribió una sección que esta carta no tiene");
      continue;
    }
    if (typeof v !== "string" || !v.trim()) { falla(campo, "falta la sección"); continue; }

    const n = palabras(v);
    const [min, max] = LIMITES_COMPLETA[campo];
    if (n < Math.floor(min * (1 - TOLERANCIA)) || n > Math.ceil(max * (1 + TOLERANCIA))) falla(campo, `tiene ${n} palabras (pedido ${min} a ${max})`);
    else if (n < min || n > max) avisos.push(`"${campo}" con ${n} palabras, dentro de la tolerancia`);

    const conTildes = v.toLowerCase();
    const t = sinTildes(v);

    const tuteo = TUTEO.exec(conTildes);
    if (tuteo) falla(campo, `usa tuteo ("${tuteo[0]}")`);
    const voseo = VOSEO_MAL.exec(conTildes);
    if (voseo) falla(campo, `voseo mal escrito ("${voseo[0]}")`);
    const tuPlural = TU_PLURAL.exec(conTildes);
    if (tuPlural) falla(campo, `error de concordancia ("${tuPlural[0]}"; con plural va "tus")`);
    const genero = generoQueNoCorresponde(v, trato);
    if (genero.length) {
      falla(campo, trato === null ? `asume el género de la persona ("${genero.join('", "')}")` : `no concuerda con el trato ${trato} ("${genero.join('", "')}")`);
    }
    for (const [re, motivo] of PROHIBIDAS) if (re.test(t)) falla(campo, motivo);
    if (/\d\s*°|\borbe\b/.test(t)) falla(campo, "pone grados u orbes en números (va en palabras)");

    // Posiciones por signo y casa: tienen que coincidir con la ficha.
    for (const m of t.matchAll(reSigno)) {
      const esperado = signoDe(m[1]);
      const dicho = SIGNO_POR_NOMBRE.get(m[2])!;
      if (esperado.length && !esperado.includes(dicho)) falla(campo, `dice "${m[1]} en ${m[2]}" y la carta tiene ${m[1]} en ${esperado.map((s) => NOMBRE_SIGNO[s]).join(" o ")}`);
    }
    if (!f.conHora) {
      if (/\bcasa\s+(\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/.test(t)) falla(campo, "habla de casas sin hora de nacimiento");
      if (/\b(ascendente|medio cielo)\b/.test(t)) falla(campo, "nombra el Ascendente o el Medio Cielo sin hora de nacimiento");
    } else {
      for (const m of t.matchAll(reCasa)) {
        const p = f.planetas.find((x) => x.planeta === m[1]);
        if (p && p.casa !== Number(m[2])) falla(campo, `dice "${m[1]} en casa ${m[2]}" y está en la casa ${p.casa}`);
      }
    }

    // Cada aspecto nombra sus dos puntos.
    if (idxAspecto >= 0) {
      const a = aspectos[idxAspecto];
      for (const p of [a.a, a.b] as Punto[]) {
        const nom = sinTildes(NOMBRE_PUNTO[p]);
        if (!t.includes(nom)) falla(campo, `no nombra ${NOMBRE_PUNTO[p]}, que es parte del aspecto`);
      }
    }
  }

  // Luna incierta: la sección de la Luna nombra los dos signos.
  if (f.pilares.luna.incierta) {
    const [a, b] = f.pilares.luna.incierta.map((s) => sinTildes(NOMBRE_SIGNO[s]));
    const luna = sinTildes(r.luna ?? "");
    if (!(luna.includes(a) && luna.includes(b))) falla("luna", `la Luna es incierta y no nombra los dos signos (${a} y ${b})`);
  }

  return { ok: fallas.length === 0, fallas, avisos: [...new Set(avisos)], campos: [...malos] };
}
