// Tirada gratis (2026-12-10): seguro mientras está en prueba.
// Apagada en producción salvo que se active a propósito con
// TIRADA_GRATIS_PUBLICA=1 en Vercel (así, aunque la rama llegue a main por
// error, la página y su IA no quedan abiertas al público).
// El tope de 1 carta por IP está en registro.ts (en la base).

export function tiradaGratisHabilitada(): boolean {
  if (process.env.VERCEL_ENV !== "production") return true;
  return process.env.TIRADA_GRATIS_PUBLICA === "1";
}
