import type { Metadata } from "next";
import { resolverToken } from "@/lib/cartaAstral/datos";
import { modeloDeOrden } from "@/components/cartaAstral/armar";
import { CartaVista } from "@/components/cartaAstral/CartaVista";
import { EstadoCarta } from "@/components/cartaAstral/EstadoCarta";
import { FUENTES_CARTA } from "@/components/cartaAstral/fuentes";
import { numeroWhatsApp } from "@/lib/contacto";

// Carta astral paga — la lectura de cada clienta (2026-12-11). Mismo esquema
// que /lectura/[token] de tarot: acceso por posesión del link (token de 32
// bytes, en la base solo su hash), vence a los 30 días, nunca se indexa.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export function generateMetadata(): Metadata {
  return {
    title: "Tu carta astral — Tu Oráculo",
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
  };
}

export default async function CartaLecturaPage({ params }: { params: { token: string } }) {
  const r = await resolverToken(params.token, true).catch(() => ({ ok: false as const, motivo: "no_encontrado" as const }));
  if (!r.ok) return <EstadoCarta variante={r.motivo} waNumero={numeroWhatsApp()} fuentes={FUENTES_CARTA} />;

  const v = await modeloDeOrden(r.ordenId).catch(() => null);
  if (!v) return <EstadoCarta variante="no_encontrado" waNumero={numeroWhatsApp()} fuentes={FUENTES_CARTA} />;

  return <CartaVista modelo={v.modelo} carta={v.carta} pdfHref={`/carta-astral/lectura/${params.token}/pdf`} fuentes={FUENTES_CARTA} />;
}
