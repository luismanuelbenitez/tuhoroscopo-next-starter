// Carta astral — acceso a las tablas carta_* (2026-12-11). SERVER-ONLY:
// usa SUPABASE_SECRET_KEY por REST. Nunca importar desde un Client Component.
import type { CartaCalculada } from "@/lib/astro/calculo";
import type { FichaAstral } from "@/lib/astro/analisis";
import type { CartaCompletaIA } from "@/lib/astro/cartaCompleta";
import type { Trato } from "@/lib/astro/resultadoGratis";
import {
  DIAS_VALIDEZ, cifrarToken, descifrarToken, formatoTokenValido, hashToken, nuevoToken,
} from "./seguridad";

function env() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Falta configuración de Supabase");
  return { url, key };
}

export async function rest<T = unknown>(q: string, init?: RequestInit): Promise<T> {
  const { url, key } = env();
  const r = await fetch(`${url}/rest/v1/${q}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const t = await r.text();
  return (t ? JSON.parse(t) : null) as T;
}

// ── Tipos ──────────────────────────────────────────────────────────────────
export interface OrdenCarta {
  id: string;
  created_at: string;
  tipo_orden: "venta" | "cortesia" | "prueba";
  estado: string;
  es_prueba: boolean;
  nombre: string;
  email: string | null;
  trato: "femenino" | "masculino" | null;
  fecha_nacimiento: string;
  hora_nacimiento: string | null;
  lugar_nombre: string | null;
  latitud: number;
  longitud: number;
  zona: string;
}

export interface CartaParaVer {
  orden: OrdenCarta;
  contenido: CartaCompletaIA;
  carta: CartaCalculada;
  ficha: FichaAstral;
  version: string;
}

export type ResultadoToken =
  | { ok: true; ordenId: string; expiraAt: string }
  | { ok: false; motivo: "no_encontrado" | "expirado" };

const COLS_ORDEN = "id,created_at,tipo_orden,estado,es_prueba,nombre,email,trato,fecha_nacimiento,hora_nacimiento,lugar_nombre,latitud,longitud,zona";

// ── Órdenes y lecturas ─────────────────────────────────────────────────────
export interface NuevaOrden {
  tipo_orden: "venta" | "cortesia" | "prueba";
  es_prueba: boolean;
  nombre: string;
  email?: string | null;
  trato: Trato;
  fecha_nacimiento: string;
  hora_nacimiento: string | null;
  lugar_nombre: string | null;
  latitud: number;
  longitud: number;
  zona: string;
  precio?: number | null;
  notas?: string | null;
}

export async function crearOrden(o: NuevaOrden, estado = "generando"): Promise<string> {
  const filas = await rest<{ id: string }[]>("carta_ordenes?select=id", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...o, estado }),
  });
  return filas[0].id;
}

export async function cambiarEstado(ordenId: string, estado: string) {
  await rest(`carta_ordenes?id=eq.${ordenId}`, {
    method: "PATCH",
    body: JSON.stringify({ estado, updated_at: new Date().toISOString() }),
  });
}

export async function guardarLectura(
  ordenId: string,
  l: { version: string; modelo: string | null; contenido: CartaCompletaIA; carta: CartaCalculada; ficha: FichaAstral; costo: number | null; avisos: string[] },
): Promise<string> {
  await rest(`carta_lecturas?orden_id=eq.${ordenId}&es_vigente=is.true`, { method: "PATCH", body: JSON.stringify({ es_vigente: false }) });
  const filas = await rest<{ id: string }[]>("carta_lecturas?select=id", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      orden_id: ordenId, es_vigente: true, version: l.version, modelo: l.modelo,
      contenido_json: l.contenido, carta_json: l.carta, ficha_json: l.ficha, costo_usd: l.costo, avisos: l.avisos,
    }),
  });
  return filas[0].id;
}

export async function cargarCarta(ordenId: string): Promise<CartaParaVer | null> {
  if (!/^[0-9a-f-]{36}$/.test(ordenId)) return null;
  const [ordenes, lecturas] = await Promise.all([
    rest<OrdenCarta[]>(`carta_ordenes?select=${COLS_ORDEN}&id=eq.${ordenId}`),
    rest<{ version: string; contenido_json: CartaCompletaIA; carta_json: CartaCalculada; ficha_json: FichaAstral }[]>(
      `carta_lecturas?select=version,contenido_json,carta_json,ficha_json&orden_id=eq.${ordenId}&es_vigente=is.true`,
    ),
  ]);
  const orden = ordenes[0];
  const l = lecturas[0];
  if (!orden || !l) return null;
  return { orden, contenido: l.contenido_json, carta: l.carta_json, ficha: l.ficha_json, version: l.version };
}

// ── Acceso por link ────────────────────────────────────────────────────────
/** Crea el acceso de la orden, o REUSA el vigente (no rota el link que la
 * clienta ya tiene) y le extiende el vencimiento. Devuelve el token. */
export async function obtenerOCrearAcceso(ordenId: string): Promise<{ token: string; expiraAt: string }> {
  const expiraAt = new Date(Date.now() + DIAS_VALIDEZ * 24 * 3600 * 1000).toISOString();
  const actual = (await rest<{ token_hash: string; token_cifrado: string | null; estado: string }[]>(
    `carta_accesos_web?select=token_hash,token_cifrado,estado&orden_id=eq.${ordenId}`,
  ))[0];
  if (actual?.estado === "activo" && actual.token_cifrado) {
    const token = descifrarToken(actual.token_cifrado, ordenId);
    if (token && hashToken(token) === actual.token_hash) {
      await rest(`carta_accesos_web?orden_id=eq.${ordenId}`, {
        method: "PATCH",
        body: JSON.stringify({ expira_at: expiraAt, updated_at: new Date().toISOString() }),
      });
      return { token, expiraAt };
    }
  }
  return rotarAcceso(ordenId);
}

/** Emite un token NUEVO (el anterior deja de abrir). */
export async function rotarAcceso(ordenId: string): Promise<{ token: string; expiraAt: string }> {
  const token = nuevoToken();
  const expiraAt = new Date(Date.now() + DIAS_VALIDEZ * 24 * 3600 * 1000).toISOString();
  await rest("carta_accesos_web?on_conflict=orden_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      orden_id: ordenId, token_hash: hashToken(token), token_cifrado: cifrarToken(token, ordenId),
      estado: "activo", expira_at: expiraAt, updated_at: new Date().toISOString(),
    }),
  });
  return { token, expiraAt };
}

/** Token → orden. No distingue "no existe" de "formato inválido". */
export async function resolverToken(token: string, contarApertura = false): Promise<ResultadoToken> {
  if (!formatoTokenValido(token)) return { ok: false, motivo: "no_encontrado" };
  const acceso = (await rest<{ orden_id: string; estado: string; expira_at: string; aperturas: number }[]>(
    `carta_accesos_web?select=orden_id,estado,expira_at,aperturas&token_hash=eq.${hashToken(token)}`,
  ))[0];
  if (!acceso || acceso.estado !== "activo") return { ok: false, motivo: "no_encontrado" };
  if (new Date(acceso.expira_at).getTime() <= Date.now()) return { ok: false, motivo: "expirado" };
  if (contarApertura) {
    await rest(`carta_accesos_web?orden_id=eq.${acceso.orden_id}`, {
      method: "PATCH",
      body: JSON.stringify({ aperturas: acceso.aperturas + 1, ultima_apertura_at: new Date().toISOString() }),
    }).catch(() => undefined);
  }
  return { ok: true, ordenId: acceso.orden_id, expiraAt: acceso.expira_at };
}

/** Solo Admin: el token vigente (descifrado) para abrir/copiar el link. */
export async function tokenVigente(ordenId: string): Promise<string | null> {
  const a = (await rest<{ token_hash: string; token_cifrado: string | null; estado: string }[]>(
    `carta_accesos_web?select=token_hash,token_cifrado,estado&orden_id=eq.${ordenId}`,
  ))[0];
  if (!a || a.estado !== "activo" || !a.token_cifrado) return null;
  const t = descifrarToken(a.token_cifrado, ordenId);
  return t && hashToken(t) === a.token_hash ? t : null;
}

// ── PDF ────────────────────────────────────────────────────────────────────
export interface PdfCarta {
  id: string;
  created_at: string;
  estado: "generando" | "listo" | "error";
  storage_bucket: string;
  storage_path: string | null;
  bytes: number | null;
  paginas: number | null;
  ms: number | null;
  error: string | null;
}

export async function ultimoPdf(ordenId: string, soloListo = false): Promise<PdfCarta | null> {
  const filtro = soloListo ? "&estado=eq.listo" : "";
  return (await rest<PdfCarta[]>(
    `carta_pdfs?select=id,created_at,estado,storage_bucket,storage_path,bytes,paginas,ms,error&orden_id=eq.${ordenId}${filtro}&order=created_at.desc&limit=1`,
  ))[0] ?? null;
}

export async function descargarDeStorage(bucket: string, path: string): Promise<Response> {
  const { url, key } = env();
  return fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
}

export async function subirAStorage(bucket: string, path: string, datos: Uint8Array, tipo: string) {
  const { url, key } = env();
  const r = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": tipo, "x-upsert": "true" },
    body: Buffer.from(datos),
  });
  if (!r.ok) throw new Error(`Storage ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
