import { NextRequest, NextResponse } from "next/server";
import { cargarCarta, descargarDeStorage, resolverToken, ultimoPdf } from "@/lib/cartaAstral/datos";
import { generarPdfCarta, nombreArchivo } from "@/lib/cartaAstral/pdf";

// Descarga del PDF de la carta (2026-12-11). Misma idea que /pdf/[token] de
// tarot: valida el token y hace PROXY del archivo, así la dirección del
// almacenamiento nunca llega al navegador. El PDF se arma apenas la carta
// está lista; si por algo no existe todavía, se arma ahora (≈ 10–20 s).
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const SIN_CACHE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow, noarchive" };

export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  const r = await resolverToken(params.token).catch(() => ({ ok: false as const, motivo: "no_encontrado" as const }));
  if (!r.ok) {
    return NextResponse.json({ ok: false, motivo: r.motivo }, { status: r.motivo === "expirado" ? 410 : 404, headers: SIN_CACHE });
  }

  let pdf = await ultimoPdf(r.ordenId, true);
  if (!pdf) {
    const generado = await generarPdfCarta(r.ordenId, req.nextUrl.origin);
    if (!generado.ok) return NextResponse.json({ ok: false, motivo: "pdf_no_disponible" }, { status: 503, headers: SIN_CACHE });
    pdf = await ultimoPdf(r.ordenId, true);
  }
  if (!pdf?.storage_path) return NextResponse.json({ ok: false, motivo: "pdf_no_disponible" }, { status: 503, headers: SIN_CACHE });

  const archivo = await descargarDeStorage(pdf.storage_bucket, pdf.storage_path);
  if (!archivo.ok || !archivo.body) return NextResponse.json({ ok: false, motivo: "pdf_fetch_error" }, { status: 502, headers: SIN_CACHE });

  const carta = await cargarCarta(r.ordenId).catch(() => null);
  return new NextResponse(archivo.body, {
    status: 200,
    headers: {
      ...SIN_CACHE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nombreArchivo(carta?.orden.nombre ?? "")}"`,
    },
  });
}
