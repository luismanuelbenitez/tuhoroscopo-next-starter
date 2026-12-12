import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { firmaImpresionValida } from "@/lib/cartaAstral/seguridad";
import { modeloDeOrden } from "@/components/cartaAstral/armar";
import { CartaVista } from "@/components/cartaAstral/CartaVista";
import { FUENTES_CARTA } from "@/components/cartaAstral/fuentes";

// Carta astral — versión para imprimir (2026-12-11). La abre SOLO el Chrome
// del servidor que arma el PDF, con una firma HMAC que vence en 10 minutos
// (lib/cartaAstral/seguridad.ts). Sin firma válida: 404.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export function generateMetadata(): Metadata {
  return { title: "Tu carta astral — Tu Oráculo", robots: { index: false, follow: false, nocache: true } };
}

export default async function CartaImprimirPage({ params, searchParams }: { params: { ordenId: string }; searchParams: { v?: string; f?: string } }) {
  if (!firmaImpresionValida(params.ordenId, searchParams.v, searchParams.f)) notFound();
  const v = await modeloDeOrden(params.ordenId).catch(() => null);
  if (!v) notFound();
  return <CartaVista modelo={v.modelo} carta={v.carta} pdfHref={null} fuentes={FUENTES_CARTA} />;
}
