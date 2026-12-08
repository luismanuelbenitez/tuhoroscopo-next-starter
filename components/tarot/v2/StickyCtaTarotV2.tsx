"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TEXTO_CTA_V2 } from "./HeaderTarotV2";
import { pesosUY } from "@/lib/ctaTarot";

// Botón fijo del celular V2 (2026-12-04): aparece recién cuando la persona
// llegó al bloque "¿Cuánto cuesta…?" (primero lee qué es y compara; Manuel:
// "sacale los botones inmediatos"). Antes aparecía a los 520 px de scroll.
// Solo en /tarot/tirada-de-tarot; /tarot sigue con StickyCtaTarot.
//
// 08/12: lleva el precio ("Quiero mi tirada por $690 →"). De 8 que entraron
// al checkout del 4 al 8/12, 4 bajaron hasta el final en 10–20 s y volvieron
// atrás (2 venían de este botón, que no decía el precio): entraban a averiguar
// cuánto salía. Sin precio verificado, queda el texto sin precio.
export function StickyCtaTarotV2({ href = "/tarot/checkout", precioUYU = null }: { href?: string; precioUYU?: number | null }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const precio = document.getElementById("cuanto-cuesta");
      // Sin el bloque (no debería pasar), vuelve al criterio de siempre.
      setVisible(precio ? precio.getBoundingClientRect().top < window.innerHeight * 0.6 : window.scrollY > 520);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="md:hidden fixed bottom-0 left-0 right-0 flex items-center"
      role="complementary"
      aria-label="Acción de compra fija"
      style={{
        zIndex: 200,
        padding: "10px 16px calc(10px + env(safe-area-inset-bottom))",
        background: "rgba(8,5,20,0.88)",
        WebkitBackdropFilter: "blur(14px)",
        backdropFilter: "blur(14px)",
        borderTop: "1px solid rgba(240,197,90,0.12)",
      }}
    >
      <Link
        href={href as never}
        className="flex-1 rounded-full text-center font-semibold whitespace-nowrap"
        style={{ padding: "10px 16px", fontSize: 14.5, color: "#F0C55A", border: "1px solid rgba(240,197,90,0.6)", background: "rgba(240,197,90,0.08)" }}
      >
        {precioUYU !== null ? `Quiero mi tirada por ${pesosUY(precioUYU)} →` : TEXTO_CTA_V2}
      </Link>
    </div>
  );
}
