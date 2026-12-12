// Carta astral — seguridad del acceso por link (2026-12-11). SERVER-ONLY.
//
// Mismo esquema que la lectura de tarot (_shared/tarot-accesos.ts):
// - token aleatorio de 32 bytes (base64url, 43 caracteres); en la base vive
//   solo su hash SHA-256. Quien tiene el link entra, sin login.
// - copia CIFRADA del token (AES-256-GCM, el orden_id como dato asociado)
//   para que el Admin pueda volver a abrir/copiar el link sin rotarlo.
// - el PDF se arma visitando una URL interna firmada (HMAC, vence en
//   minutos), así no depende de tener el token a mano.
//
// Las claves se derivan (HKDF) de SUPABASE_SECRET_KEY con una etiqueta
// propia para cada uso; nunca salen del servidor.
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

export const DIAS_VALIDEZ = 30;
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function claveDerivada(uso: string): Buffer {
  const base = process.env.SUPABASE_SECRET_KEY;
  if (!base) throw new Error("Falta SUPABASE_SECRET_KEY");
  return Buffer.from(hkdfSync("sha256", base, "tuoraculo-carta-astral", uso, 32));
}

export function nuevoToken(): string {
  return randomBytes(32).toString("base64url");
}

export function formatoTokenValido(token: string): boolean {
  return FORMATO_TOKEN.test(token);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function cifrarToken(token: string, ordenId: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", claveDerivada("acceso-v1"), iv);
  c.setAAD(Buffer.from(ordenId));
  const datos = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return `v1:${iv.toString("base64")}:${Buffer.concat([datos, c.getAuthTag()]).toString("base64")}`;
}

export function descifrarToken(cifrado: string, ordenId: string): string | null {
  try {
    const [v, ivB64, datosB64] = cifrado.split(":");
    if (v !== "v1" || !ivB64 || !datosB64) return null;
    const todo = Buffer.from(datosB64, "base64");
    const d = createDecipheriv("aes-256-gcm", claveDerivada("acceso-v1"), Buffer.from(ivB64, "base64"));
    d.setAAD(Buffer.from(ordenId));
    d.setAuthTag(todo.subarray(todo.length - 16));
    return Buffer.concat([d.update(todo.subarray(0, todo.length - 16)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ── URL interna para imprimir (la usa solo el generador del PDF) ───────────
const MINUTOS_FIRMA = 10;

function firmar(ordenId: string, vence: number): string {
  return createHmac("sha256", claveDerivada("imprimir-v1")).update(`${ordenId}.${vence}`).digest("base64url");
}

export function rutaImpresion(ordenId: string): string {
  const vence = Math.floor(Date.now() / 1000) + MINUTOS_FIRMA * 60;
  return `/carta-astral/imprimir/${ordenId}?v=${vence}&f=${firmar(ordenId, vence)}`;
}

export function firmaImpresionValida(ordenId: string, v: string | undefined, f: string | undefined): boolean {
  if (!v || !f || !/^\d{9,11}$/.test(v)) return false;
  const vence = Number(v);
  if (vence < Date.now() / 1000) return false;
  const esperada = Buffer.from(firmar(ordenId, vence));
  const dada = Buffer.from(f);
  return esperada.length === dada.length && timingSafeEqual(esperada, dada);
}
