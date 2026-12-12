import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { CartaAstralPrueba } from "./CartaAstralPrueba";
import { PestanasCarta } from "./Pestanas";

// Carta astral, vista previa (2026-12-10). Solo Admin: es para que Manuel
// pruebe el producto de punta a punta antes de armar la página pública.
// Cada carta que se genera usa IA (≈ US$0,015). No escribe en la base.
export const metadata: Metadata = {
  title: "Tu Oráculo — Carta astral (vista previa)",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AdminShell>
      <PestanasCarta actual="previa" />
      <CartaAstralPrueba />
    </AdminShell>
  );
}
