"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { LogoIcon } from "@/components/logo-icon";
import { MenuMovil } from "@/components/marca/MenuMovil";
import { NavLink } from "@/components/home/CtaButton";

// Cabezal V2 (2026-12-04, pedido de Manuel: "no debemos mostrar el precio tan
// de golpe"). Por ahora SOLO en /tarot/tirada-de-tarot (página de destino de
// Google Ads); /tarot sigue con HeaderTarot. Si funciona, puede reemplazarlo.
//
// Diferencias con HeaderTarot:
// - sin botón de compra a la vista (Manuel, 04/12: "sacale los botones
//   inmediatos, dejá que el usuario pueda leer lo que es y comparar"). El
//   primer botón de la página está en "¿Cuánto cuesta una tirada de tarot?";
//   el menú del celular lo conserva porque abrirlo ya es una decisión;
// - el menú lleva a secciones de esta misma página (quien viene de un anuncio
//   no se va a otra página antes de decidir).
const WORDMARK_STYLE = {
  fontFamily: "var(--font-cormorant), Georgia, serif",
  letterSpacing: "0.08em",
} as const;

export const TEXTO_CTA_V2 = "Quiero mi tirada →";
const TEXTO_CABEZAL = "Empezar mi tirada →";

export function HeaderTarotV2({ mostrarTestimonios = false }: { mostrarTestimonios?: boolean }) {
  const [menuAbierto, setMenuAbierto] = useState(false);

  const links = [
    { href: "#experiencia", label: "Qué recibís" },
    { href: "#como-funciona", label: "Cómo funciona" },
    { href: "#cuanto-cuesta", label: "Precio" },
    ...(mostrarTestimonios ? [{ href: "#testimonios", label: "Opiniones" }] : []),
    { href: "#dudas-tarot", label: "Preguntas" },
  ];

  return (
    <div
      role="banner"
      className="sticky top-0"
      style={{ background: "rgba(10,7,20,0.42)", backdropFilter: "blur(10px)", borderBottom: "1px solid rgba(255,255,255,0.08)", zIndex: 30 }}
    >
      <div className="flex items-center justify-between gap-2 min-[390px]:gap-3 px-4 md:px-8" style={{ minHeight: 60 }}>
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <LogoIcon size={32} />
          <span className="text-[14px] md:text-[13px] font-bold uppercase leading-none" style={WORDMARK_STYLE}>
            Tu Oráculo
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {links.map((l) => <NavLink key={l.href} href={l.href}>{l.label}</NavLink>)}
        </div>

        <div className="md:hidden flex items-center shrink-0">
          <button
            type="button"
            className="md:hidden flex items-center justify-center"
            style={{ width: 40, height: 40, border: "1px solid rgba(255,255,255,0.18)", borderRadius: 8 }}
            aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuAbierto}
            onClick={() => setMenuAbierto((v) => !v)}
          >
            {menuAbierto ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuAbierto && (
        <MenuMovil links={links} cta={{ href: "/tarot/checkout", label: TEXTO_CABEZAL }} onCerrar={() => setMenuAbierto(false)} />
      )}
    </div>
  );
}
