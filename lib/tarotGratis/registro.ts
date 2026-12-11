// Tirada gratis (2026-12-10, Manuel): "que no se pueda sacar más de 1 carta
// desde la misma IP". Se guarda en tarot_gratis_tiradas (tabla propia, IP
// solo como hash). Si la IP ya sacó su carta, se le vuelve a mostrar la misma.
//
// SOLO SERVIDOR.

import { createHash } from "crypto";
import { createClient } from "@supabase/supabase-js";

export interface TiradaGuardada {
  id: string;
  carta_id: string;
  invertida: boolean;
  tema: string;
  trato: string | null;
  texto: { titulo: string; mensaje: string; abierto: string } | null;
  texto_ok: boolean | null;
}

const COLUMNAS = "id, carta_id, invertida, tema, trato, texto, texto_ok";

function cliente() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  if (!url || !key) throw new Error("faltan SUPABASE_URL o SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}

/** local / preview / production: las pruebas no se mezclan con las reales. */
export function entorno(): string {
  return process.env.VERCEL_ENV ?? "local";
}

export function ipDe(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

export function hashIp(ip: string): string {
  const sal = process.env.TAROT_INTERNAL_KEY ?? "tu-oraculo";
  return createHash("sha256").update(`${sal}|tirada-gratis|${ip}`).digest("hex");
}

export async function tiradaDeIp(ipHash: string): Promise<TiradaGuardada | null> {
  const { data } = await cliente().from("tarot_gratis_tiradas").select(COLUMNAS)
    .eq("entorno", entorno()).eq("ip_hash", ipHash).maybeSingle();
  return (data as TiradaGuardada | null) ?? null;
}

export async function tiradaPorId(id: string, ipHash: string): Promise<TiradaGuardada | null> {
  const { data } = await cliente().from("tarot_gratis_tiradas").select(COLUMNAS)
    .eq("id", id).eq("entorno", entorno()).eq("ip_hash", ipHash).maybeSingle();
  return (data as TiradaGuardada | null) ?? null;
}

/**
 * Registra la tirada. Si otra pestaña de la misma IP ganó la carrera (índice
 * único), devuelve la que quedó guardada: nunca hay dos por IP.
 */
export async function registrarTirada(t: { ipHash: string; cartaId: string; invertida: boolean; tema: string; trato: string | null }): Promise<{ tirada: TiradaGuardada; nueva: boolean }> {
  const { data, error } = await cliente().from("tarot_gratis_tiradas").insert({
    entorno: entorno(), ip_hash: t.ipHash, carta_id: t.cartaId, invertida: t.invertida, tema: t.tema, trato: t.trato,
  }).select(COLUMNAS).single();
  if (!error && data) return { tirada: data as TiradaGuardada, nueva: true };
  const existente = await tiradaDeIp(t.ipHash);
  if (existente) return { tirada: existente, nueva: false };
  throw new Error(`no se pudo registrar la tirada: ${error?.message ?? "desconocido"}`);
}

export async function guardarTexto(id: string, r: { texto: unknown; ok: boolean; costo: number; version: string }) {
  await cliente().from("tarot_gratis_tiradas")
    .update({ texto: r.texto, texto_ok: r.ok, costo_usd: Number(r.costo.toFixed(5)), version: r.version })
    .eq("id", id);
}
