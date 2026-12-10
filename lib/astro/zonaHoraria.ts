// Motor astral, capa 1 (2026-12-10): hora local de nacimiento → hora universal.
//
// Usa la base de zonas horarias que ya traen Node y Deno (Intl, datos IANA),
// sin librerías: incluye la historia de cada país, por ejemplo los horarios
// de verano de Uruguay hasta 2015 y los cambios de Argentina.
//
// Casos borde:
//   - Hora que no existió (el reloj saltó hacia adelante): se toma la hora
//     posterior al salto y se marca `inexistente`.
//   - Hora que existió dos veces (el reloj volvió atrás): se toma la primera
//     y se marca `ambigua`.

export interface HoraUniversal {
  /** Instante de nacimiento en UTC. */
  utc: Date;
  /** Diferencia con UTC en minutos en ese instante (Montevideo hoy: -180). */
  desfaseMin: number;
  ambigua: boolean;
  inexistente: boolean;
}

const formateadores = new Map<string, Intl.DateTimeFormat>();

function formateador(zona: string): Intl.DateTimeFormat {
  let f = formateadores.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zona, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    formateadores.set(zona, f);
  }
  return f;
}

/** Desfase de la zona con UTC (en minutos) en un instante dado. */
export function desfaseEn(zona: string, instante: Date): number {
  const partes: Record<string, number> = {};
  for (const p of formateador(zona).formatToParts(instante)) {
    if (p.type !== "literal") partes[p.type] = Number(p.value);
  }
  const comoUtc = Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute, partes.second);
  // Redondeo al minuto: las horas locales antiguas tenían segundos (Montevideo 1908: -3:44:51).
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60000);
}

/** ¿Es válida la zona en este entorno? */
export function zonaValida(zona: string): boolean {
  try { formateador(zona); return true; } catch { return false; }
}

/**
 * @param fecha "AAAA-MM-DD"
 * @param hora  "HH:MM" (24 h)
 * @param zona  zona IANA, p. ej. "America/Montevideo"
 */
export function horaLocalAUtc(fecha: string, hora: string, zona: string): HoraUniversal {
  const mf = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const mh = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!mf || !mh) throw new Error(`fecha u hora con formato inválido: ${fecha} ${hora}`);
  const [a, m, d] = [Number(mf[1]), Number(mf[2]), Number(mf[3])];
  const [h, min] = [Number(mh[1]), Number(mh[2])];
  if (m < 1 || m > 12 || d < 1 || d > 31 || h > 23 || min > 59) throw new Error(`fecha u hora fuera de rango: ${fecha} ${hora}`);

  const localComoUtc = Date.UTC(a, m - 1, d, h, min);
  // Los desfases posibles cerca de esa fecha: el de 12 h antes y el de 12 h después
  // cubren cualquier cambio de hora de ese día.
  const candidatos = new Set([
    desfaseEn(zona, new Date(localComoUtc - 12 * 3600_000)),
    desfaseEn(zona, new Date(localComoUtc + 12 * 3600_000)),
  ]);
  // Una lectura de hora es válida si, con ese desfase, el reloj marca exactamente esa hora.
  const validos = [...candidatos]
    .map((des) => new Date(localComoUtc - des * 60_000))
    .filter((utc) => desfaseEn(zona, utc) === Math.round((localComoUtc - utc.getTime()) / 60_000))
    .sort((x, y) => x.getTime() - y.getTime());

  if (validos.length >= 1) {
    const utc = validos[0];
    return { utc, desfaseMin: desfaseEn(zona, utc), ambigua: validos.length > 1, inexistente: false };
  }
  // La hora cayó en el salto: se usa el desfase anterior al salto (equivale a correr el reloj hacia adelante).
  const antes = desfaseEn(zona, new Date(localComoUtc - 12 * 3600_000));
  const utc = new Date(localComoUtc - antes * 60_000);
  return { utc, desfaseMin: desfaseEn(zona, utc), ambigua: false, inexistente: true };
}
