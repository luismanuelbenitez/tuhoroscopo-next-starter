// Tirada gratis (2026-12-10): email obligatorio. Se normaliza para que la
// misma casilla no saque dos cartas con variantes ("Ana+1@gmail.com",
// "a.na@gmail.com") y se descartan dominios inventados o de correo temporal.
// No se manda nada: la verificación con código queda para cuando haya envío
// de emails autorizado.
//
// SOLO SERVIDOR (usa DNS).

import { promises as dns } from "dns";

const FORMATO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** Correos temporales más usados (no hace falta la lista completa: frena lo obvio). */
const TEMPORALES = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "10minutemail.net",
  "tempmail.com", "temp-mail.org", "tempmail.net", "yopmail.com", "yopmail.net", "trashmail.com", "getnada.com",
  "dispostable.com", "maildrop.cc", "mohmal.com", "throwawaymail.com", "fakeinbox.com", "mintemail.com", "emailondeck.com",
  "tempr.email", "discard.email", "mailnesia.com", "spamgourmet.com", "burnermail.io", "inboxkitten.com",
]);

export function normalizarEmail(email: string): string {
  const e = email.trim().toLowerCase();
  const [local = "", dominio = ""] = e.split("@");
  const sinEtiqueta = local.split("+")[0];
  if (dominio === "gmail.com" || dominio === "googlemail.com") return `${sinEtiqueta.replace(/\./g, "")}@gmail.com`;
  return `${sinEtiqueta}@${dominio}`;
}

/** null si sirve; si no, el motivo para mostrar. */
export async function problemaEmail(email: string): Promise<string | null> {
  const e = email.trim().toLowerCase();
  if (e.length > 120 || !FORMATO.test(e)) return "Revisá tu email: no parece válido.";
  const dominio = e.split("@")[1];
  if (TEMPORALES.has(dominio)) return "Usá tu email de siempre (no uno temporal).";
  // ¿El dominio recibe correo? Si el DNS tarda o falla por otra razón, se deja pasar.
  try {
    const mx = await Promise.race([
      dns.resolveMx(dominio),
      new Promise<null>((r) => setTimeout(() => r(null), 2500)),
    ]);
    if (Array.isArray(mx) && mx.length === 0) return "Revisá tu email: ese dominio no recibe correos.";
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ENOTFOUND" || code === "ENODATA") return "Revisá tu email: ese dominio no existe.";
  }
  return null;
}
