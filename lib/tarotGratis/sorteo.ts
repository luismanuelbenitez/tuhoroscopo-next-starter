// Tirada de tarot GRATIS (2026-12-10): pipeline aparte del de la lectura paga.
// Sortea UNA carta del mismo mazo que usa la lectura paga (solo lee
// tarot_cartas) y firma su imagen. No escribe en la base.
//
// SOLO SERVIDOR.

import { createClient } from "@supabase/supabase-js";

/** Mazo activo de la lectura paga (rws-thc). */
const MAZO_ID = "a2000000-0000-0000-0000-000000000001";
const BUCKET_ASSETS = "tarot-assets";
const IMG_TTL_SEG = 60 * 60 * 6;
const PROB_INVERTIDA = 0.25; // la misma regla que la lectura paga

export interface CartaMazo {
  id: string;
  nombre: string;
  arcano: string;
  palo: string | null;
  normal: string;
  invertido: string;
  keywords: string[];
  imagen: string | null;
}

export interface CartaSorteada {
  id: string;
  nombre: string;
  invertida: boolean;
  imagenUrl: string | null;
}

function cliente() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  if (!url || !key) throw new Error("faltan SUPABASE_URL o SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}

let mazo: { cartas: CartaMazo[]; hasta: number } | null = null;

/** Las 78 cartas, guardadas en memoria 1 hora (el mazo casi no cambia). */
export async function cartasDelMazo(): Promise<CartaMazo[]> {
  if (mazo && mazo.hasta > Date.now()) return mazo.cartas;
  const { data, error } = await cliente()
    .from("tarot_cartas")
    .select("id, nombre_es, arcano, palo, significado_normal, significado_invertido, keywords, imagen_storage_path, imagen_url")
    .eq("mazo_id", MAZO_ID)
    .eq("activa", true);
  if (error || !data?.length) throw new Error(`no se pudo leer el mazo: ${error?.message ?? "vacío"}`);
  const cartas = data.map((c) => ({
    id: c.id as string,
    nombre: c.nombre_es as string,
    arcano: c.arcano as string,
    palo: (c.palo as string | null) ?? null,
    normal: (c.significado_normal as string) ?? "",
    invertido: (c.significado_invertido as string) ?? "",
    keywords: (c.keywords as string[] | null) ?? [],
    imagen: ((c.imagen_storage_path ?? c.imagen_url) as string | null) ?? null,
  }));
  mazo = { cartas, hasta: Date.now() + 60 * 60 * 1000 };
  return cartas;
}

export async function cartaPorId(id: string): Promise<CartaMazo | null> {
  return (await cartasDelMazo()).find((c) => c.id === id) ?? null;
}

/** Elige una carta al azar (no la firma ni la guarda). */
export async function sortearCarta(): Promise<{ carta: CartaMazo; invertida: boolean }> {
  const cartas = await cartasDelMazo();
  return { carta: cartas[Math.floor(Math.random() * cartas.length)], invertida: Math.random() < PROB_INVERTIDA };
}

/** Lo que ve el navegador: nombre, orientación e imagen firmada (6 h). */
export async function cartaParaMostrar(c: CartaMazo, invertida: boolean): Promise<CartaSorteada> {
  let imagenUrl: string | null = null;
  if (c.imagen) {
    const { data } = await cliente().storage.from(BUCKET_ASSETS).createSignedUrl(c.imagen, IMG_TTL_SEG);
    imagenUrl = data?.signedUrl ?? null;
  }
  return { id: c.id, nombre: c.nombre, invertida, imagenUrl };
}
