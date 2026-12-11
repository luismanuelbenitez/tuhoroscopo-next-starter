// Tirada gratis (2026-12-10): seguros mientras está en prueba.
//
// 1) Apagada en producción salvo que se active a propósito con
//    TIRADA_GRATIS_PUBLICA=1 en Vercel (así, aunque la rama llegue a main
//    por error, la página y su IA no quedan abiertas al público).
// 2) Tope por visitante para que nadie gaste IA a lo loco (en memoria, por
//    instancia: es un freno básico; antes de publicar va uno en la base).

export function tiradaGratisHabilitada(): boolean {
  if (process.env.VERCEL_ENV !== "production") return true;
  return process.env.TIRADA_GRATIS_PUBLICA === "1";
}

const VENTANA_MS = 60 * 60 * 1000;
const MAX_POR_VENTANA = 6;
const usos = new Map<string, number[]>();

export function ipDe(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** true si todavía puede; registra el uso. */
export function dentroDelTope(ip: string): boolean {
  const ahora = Date.now();
  const lista = (usos.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (lista.length >= MAX_POR_VENTANA) { usos.set(ip, lista); return false; }
  lista.push(ahora);
  usos.set(ip, lista);
  if (usos.size > 5000) usos.clear();
  return true;
}
