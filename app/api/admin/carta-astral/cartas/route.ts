import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { requireAdminSession } from "@/lib/adminSession";
import { leerEntrada } from "@/lib/astro/entrada";
import { fichaDe } from "@/lib/astro/generarGratis";
import { generarCartaCompleta } from "@/lib/astro/generarCompleta";
import { crearOrden, cambiarEstado, guardarLectura, obtenerOCrearAcceso, rest, rotarAcceso, tokenVigente } from "@/lib/cartaAstral/datos";
import { generarPdfCarta } from "@/lib/cartaAstral/pdf";

// Admin → Carta astral → Cartas pagas (2026-12-11). Lista las cartas
// guardadas (tablas carta_*) y permite: abrir/copiar el link, emitir un link
// nuevo, rearmar el PDF, borrar las de prueba y crear una carta (usa IA,
// ≈ US$0,09). Nunca manda nada a nadie: el link lo copia Manuel.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const ruta = (token: string) => `/carta-astral/lectura/${token}`;

export async function GET() {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const filas = await rest<unknown[]>(
      "carta_ordenes?select=id,created_at,tipo_orden,estado,es_prueba,nombre,email,trato,fecha_nacimiento,hora_nacimiento,lugar_nombre,precio," +
      "carta_accesos_web(estado,expira_at,aperturas,ultima_apertura_at)," +
      "carta_lecturas(version,costo_usd,avisos,es_vigente,created_at)," +
      "carta_pdfs(estado,created_at,bytes,paginas,ms,error)" +
      "&carta_pdfs.order=created_at.desc&carta_pdfs.limit=1&carta_lecturas.es_vigente=is.true&order=created_at.desc&limit=200",
    );
    return NextResponse.json({ ok: true, cartas: filas });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const accion = String(b.accion ?? "");
  const id = typeof b.id === "string" && /^[0-9a-f-]{36}$/.test(b.id) ? b.id : null;
  const origen = req.nextUrl.origin;

  try {
    if (accion === "crear") return await crear(b, origen);
    if (!id) return NextResponse.json({ ok: false, error: "Falta la carta." }, { status: 400 });

    if (accion === "link") {
      const t = (await tokenVigente(id)) ?? (await obtenerOCrearAcceso(id)).token;
      return NextResponse.json({ ok: true, ruta: ruta(t) });
    }
    if (accion === "rotar") {
      const { token } = await rotarAcceso(id);
      return NextResponse.json({ ok: true, ruta: ruta(token) });
    }
    if (accion === "pdf") {
      const r = await generarPdfCarta(id, origen);
      return NextResponse.json(r, { status: r.ok ? 200 : 500 });
    }
    if (accion === "borrar") {
      const o = (await rest<{ es_prueba: boolean }[]>(`carta_ordenes?select=es_prueba&id=eq.${id}`))[0];
      if (!o) return NextResponse.json({ ok: false, error: "No existe." }, { status: 404 });
      if (!o.es_prueba) return NextResponse.json({ ok: false, error: "Solo se pueden borrar las cartas de prueba." }, { status: 400 });
      const pdfs = await rest<{ storage_path: string | null }[]>(`carta_pdfs?select=storage_path&orden_id=eq.${id}`);
      const paths = pdfs.map((p) => p.storage_path).filter((p): p is string => !!p);
      if (paths.length) await borrarArchivos(paths);
      await rest(`carta_ordenes?id=eq.${id}`, { method: "DELETE" });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Acción desconocida." }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

async function crear(b: Record<string, unknown>, origen: string) {
  const nombre = String(b.nombre ?? "").trim().slice(0, 60);
  if (!nombre) return NextResponse.json({ ok: false, error: "Falta el nombre." }, { status: 400 });
  const tipo = b.tipo === "cortesia" ? "cortesia" : "prueba";
  const email = typeof b.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim()) ? b.email.trim().toLowerCase() : null;
  const lugarNombre = typeof b.lugarNombre === "string" ? b.lugarNombre.slice(0, 120) : null;
  const entrada = leerEntrada(b);
  if (typeof entrada === "string") return NextResponse.json({ ok: false, error: entrada }, { status: 400 });

  const { carta, ficha } = fichaDe(entrada.datos);
  const id = await crearOrden({
    tipo_orden: tipo, es_prueba: tipo === "prueba", nombre, email, trato: entrada.trato,
    fecha_nacimiento: entrada.datos.fecha, hora_nacimiento: entrada.datos.hora, lugar_nombre: lugarNombre,
    latitud: entrada.datos.latitud, longitud: entrada.datos.longitud, zona: entrada.datos.zona,
    precio: 0, notas: "Creada desde Admin",
  });
  const texto = await generarCartaCompleta(ficha, carta, entrada.trato);
  if (!texto.resultado) {
    await cambiarEstado(id, "error");
    return NextResponse.json({ ok: false, error: "La IA no devolvió la carta. Probá de nuevo." }, { status: 502 });
  }
  await guardarLectura(id, {
    version: texto.version, modelo: texto.modelo, contenido: texto.resultado, carta, ficha, costo: texto.costo, avisos: texto.avisos,
  });
  await cambiarEstado(id, "lista");
  const { token } = await obtenerOCrearAcceso(id);
  // El PDF se arma apenas la carta está lista (en segundo plano).
  waitUntil(generarPdfCarta(id, origen).catch(() => undefined));
  return NextResponse.json({ ok: true, id, ruta: ruta(token), costo: texto.costo, controlOk: texto.ok, avisos: texto.avisos });
}

async function borrarArchivos(paths: string[]) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return;
  await fetch(`${url}/storage/v1/object/carta-pdfs`, {
    method: "DELETE",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: paths }),
  }).catch(() => undefined);
}
