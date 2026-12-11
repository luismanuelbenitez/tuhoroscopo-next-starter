import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPrecioTarot } from "@/lib/getPrecioTarot";
import { REVALIDAR_MARKETING } from "@/lib/fetchSupabase";
import { tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";
import { TiradaGratis } from "./TiradaGratis";

// Tirada de tarot GRATIS (2026-12-10, Manuel: "pipeline paralelo solo para lo
// gratis, el resto se reutiliza tal cual"). Una carta gratis con su texto y,
// al final, la tirada completa de siempre: el botón lleva al checkout actual
// sin cambios. En prueba: fuera del índice y apagada en producción.
export const metadata: Metadata = {
  title: "Tirada de tarot gratis | Tu Oráculo",
  description: "Sacá una carta de tarot gratis y descubrí qué muestra de tu momento actual.",
  robots: { index: false, follow: false },
};

export const revalidate = 60;

export default async function Page() {
  if (!tiradaGratisHabilitada()) notFound();
  const precioUYU = await getPrecioTarot({ revalidar: REVALIDAR_MARKETING });
  return <TiradaGratis precioUYU={precioUYU} />;
}
