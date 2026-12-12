import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { PestanasCarta } from "../Pestanas";
import { CartasPagas } from "./CartasPagas";

// Admin → Carta astral → Cartas pagas (2026-12-11): las cartas guardadas en
// las tablas carta_* (propias, separadas de tarot), su link y su PDF.
export const metadata: Metadata = { title: "Tu Oráculo — Cartas astrales", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <AdminShell>
      <PestanasCarta actual="cartas" />
      <CartasPagas />
    </AdminShell>
  );
}
