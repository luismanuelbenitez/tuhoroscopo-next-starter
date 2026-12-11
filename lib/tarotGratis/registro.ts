// Tirada gratis (2026-12-10, Manuel): cuántas cartas se pueden sacar y quién
// puede volver a ver la suya. Se guarda en tarot_gratis_tiradas (tabla propia;
// IP y dispositivo solo como hash).
//
// Reglas (ver REGLAS más abajo):
//   1. Una carta por email (normalizado).
//   2. Una carta por dispositivo (cookie propia del navegador).
//   3. Por conexión (IP), pocas cartas por día: en Uruguay la IP rota y se
//      comparte (redes móviles), así que por IP sola no se bloquea para siempre.
//   4. La carta ya sacada se vuelve a mostrar SOLO con el mismo email y desde
//      la misma conexión o el mismo navegador; si no, solo un aviso.
//
// SOLO SERVIDOR.

import { createHash, randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";

export const REGLAS = {
  /** Cartas por IP en 24 h (con emails distintos). */
  maxPorIpDia: 2,
  /**
   * Tope total de cartas en 24 h (todas las personas): freno contra robots.
   * 300 × ≈ US$0,008 ≈ US$2,4 por día como máximo. Se cambia con
   * TIRADA_GRATIS_MAX_DIA en Vercel.
   */
  maxTotalDia: Number(process.env.TIRADA_GRATIS_MAX_DIA ?? 300),
} as const;

export const COOKIE_DISPOSITIVO = "tuo_tg";

export interface TiradaGuardada {
  id: string;
  carta_id: string;
  invertida: boolean;
  tema: string;
  trato: string | null;
  texto: { titulo: string; mensaje: string; abierto: string } | null;
  texto_ok: boolean | null;
  ip_hash: string;
  dispositivo_hash: string | null;
}

const COLUMNAS = "id, carta_id, invertida, tema, trato, texto, texto_ok, ip_hash, dispositivo_hash";

function cliente() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  if (!url || !key) throw new Error("faltan SUPABASE_URL o SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}
const tabla = () => cliente().from("tarot_gratis_tiradas");

/** local / preview / production: las pruebas no se mezclan con las reales. */
export function entorno(): string {
  return process.env.VERCEL_ENV ?? "local";
}

function hash(tipo: string, valor: string): string {
  const sal = process.env.TAROT_INTERNAL_KEY ?? "tu-oraculo";
  return createHash("sha256").update(`${sal}|tirada-gratis|${tipo}|${valor}`).digest("hex");
}

/** Quién pide: hash de la IP y del dispositivo (cookie; se crea si no hay). */
export function identidad(req: Request): { ipHash: string; dispositivo: string; dispHash: string; cookieNueva: boolean } {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  const cookies = req.headers.get("cookie") ?? "";
  const actual = cookies.split(/;\s*/).find((c) => c.startsWith(`${COOKIE_DISPOSITIVO}=`))?.slice(COOKIE_DISPOSITIVO.length + 1);
  const valido = actual && /^[0-9a-f-]{36}$/.test(actual) ? actual : null;
  const dispositivo = valido ?? randomUUID();
  return { ipHash: hash("ip", ip), dispositivo, dispHash: hash("disp", dispositivo), cookieNueva: !valido };
}

export async function tiradaPorEmail(emailNorm: string): Promise<TiradaGuardada | null> {
  const { data } = await tabla().select(COLUMNAS).eq("entorno", entorno()).eq("email_norm", emailNorm).maybeSingle();
  return (data as TiradaGuardada | null) ?? null;
}

export async function tiradaPorDispositivo(dispHash: string): Promise<TiradaGuardada | null> {
  const { data } = await tabla().select(COLUMNAS).eq("entorno", entorno()).eq("dispositivo_hash", dispHash).limit(1).maybeSingle();
  return (data as TiradaGuardada | null) ?? null;
}

export async function cartasDeIpHoy(ipHash: string): Promise<number> {
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await tabla().select("id", { count: "exact", head: true })
    .eq("entorno", entorno()).eq("ip_hash", ipHash).gte("creado", desde);
  return count ?? 0;
}

export async function cartasTotalesHoy(): Promise<number> {
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await tabla().select("id", { count: "exact", head: true }).eq("entorno", entorno()).gte("creado", desde);
  return count ?? 0;
}

/** La tirada de este id, solo si la pide la misma conexión o el mismo navegador. */
export async function tiradaPropia(id: string, ipHash: string, dispHash: string): Promise<TiradaGuardada | null> {
  const { data } = await tabla().select(COLUMNAS).eq("id", id).eq("entorno", entorno()).maybeSingle();
  const t = data as TiradaGuardada | null;
  return t && (t.ip_hash === ipHash || t.dispositivo_hash === dispHash) ? t : null;
}

/** Registra la tirada. Si el mismo email ganó la carrera (índice único), devuelve null. */
export async function registrarTirada(t: {
  ipHash: string; dispHash: string; email: string; emailNorm: string; aceptaMarketing: boolean;
  cartaId: string; invertida: boolean; tema: string; trato: string | null;
}): Promise<TiradaGuardada | null> {
  const { data, error } = await tabla().insert({
    entorno: entorno(), ip_hash: t.ipHash, dispositivo_hash: t.dispHash,
    email: t.email.trim(), email_norm: t.emailNorm, acepta_marketing: t.aceptaMarketing,
    carta_id: t.cartaId, invertida: t.invertida, tema: t.tema, trato: t.trato,
  }).select(COLUMNAS).single();
  if (!error && data) return data as TiradaGuardada;
  if (error?.code === "23505") return null; // ya existe ese email
  throw new Error(`no se pudo registrar la tirada: ${error?.message ?? "desconocido"}`);
}

export async function guardarTexto(id: string, r: { texto: unknown; ok: boolean; costo: number; version: string }) {
  await tabla()
    .update({ texto: r.texto, texto_ok: r.ok, costo_usd: Number(r.costo.toFixed(5)), version: r.version })
    .eq("id", id);
}
