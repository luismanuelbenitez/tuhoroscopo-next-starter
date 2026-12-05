import Link from "next/link";
import { Zap, MessageCircle, Volume2, FileText, Eye, ChevronDown } from "lucide-react";
import { GOLD, CREMA } from "@/components/home/theme";
import { VideoDemoTarot } from "@/components/tarot/VideoDemoTarot";

// Portada V2 (2026-12-04, pedido de Manuel). Por ahora SOLO en
// /tarot/tirada-de-tarot; /tarot sigue con HeroTarot.
// Igual que HeroTarot salvo el cierre: sin botón de compra ni precio
// (Manuel, 04/12: "sacale los botones inmediatos"). En su lugar, una
// invitación a leer qué es la tirada; el primer botón de compra está en el
// bloque del precio, después de explicar y comparar.
const TEXT_SHADOW = "0 2px 14px rgba(0,0,0,0.65)";

const BENEFICIOS = [
  { Icon: Zap, label: "Entrega en minutos" },
  { Icon: MessageCircle, label: "Por WhatsApp y/o mail" },
  { Icon: Volume2, label: "Resumen en audio" },
  { Icon: FileText, label: "PDF para guardar" },
];

export interface TextosHeroTarotV2 {
  h1: string;
  titulo: string;
  tituloDorado: string;
  bajada: string;
}

export function HeroTarotV2({ textos }: { textos: TextosHeroTarotV2 }) {
  const { h1, titulo, tituloDorado, bajada } = textos;

  const ejemplo = (
    <Link href="/tarot/ejemplo" className="inline-flex items-center gap-1.5 py-2.5 -my-2.5 text-[14px] font-semibold underline underline-offset-4 decoration-1" style={{ color: GOLD, textShadow: TEXT_SHADOW }}>
      <Eye size={14} className="shrink-0" /> Ver una lectura de ejemplo
    </Link>
  );

  return (
    <div className="relative px-5 md:px-12" style={{ paddingTop: "6%", paddingBottom: "5%" }}>
      <div aria-hidden="true" className="md:hidden absolute inset-x-0 top-[2%] bottom-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 90% 65% at 40% 50%, rgba(8,4,18,0.70) 0%, rgba(8,4,18,0.40) 55%, transparent 88%)" }} />
      <div className="relative md:flex md:items-center md:gap-12">
        <div className="md:flex-1 max-w-[520px]">
          <h1 className="text-[12px] md:text-[11px] font-bold uppercase tracking-widest mb-2.5" style={{ color: GOLD, textShadow: TEXT_SHADOW }}>
            {h1}
          </h1>
          <p className="mb-2" style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontWeight: 700, fontSize: "clamp(1.9rem, 5.4vw, 3.1rem)", lineHeight: 1.05, color: CREMA, textShadow: TEXT_SHADOW }}>
            {titulo}{" "}
            <span style={{ color: GOLD }}>{tituloDorado}</span>
          </p>
          <p className="text-white/90 md:text-white/80 text-[14.5px] md:text-[16px] leading-snug mb-4 md:mb-6" style={{ textShadow: TEXT_SHADOW }}>
            {bajada}
          </p>

          <div className="flex md:hidden items-center gap-4 mb-5">
            <VideoDemoTarot movil className="w-[42%] max-w-[190px] shrink-0" />
            <div className="flex flex-col gap-3 min-w-0">
              {BENEFICIOS.map(({ Icon, label }) => (
                <div key={label} className="flex items-start gap-2">
                  <Icon size={15} style={{ color: GOLD, flexShrink: 0, marginTop: 2 }} />
                  <span className="text-[13.5px] leading-snug text-white/85" style={{ textShadow: TEXT_SHADOW }}>{label}</span>
                </div>
              ))}
              <div className="pt-1">{ejemplo}</div>
            </div>
          </div>

          <div className="hidden md:flex flex-wrap gap-x-5 gap-y-2.5 mb-7">
            {BENEFICIOS.map(({ Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon size={14} style={{ color: GOLD, flexShrink: 0 }} />
                <span className="text-[13px] text-white/75" style={{ textShadow: TEXT_SHADOW }}>{label}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center md:items-start gap-4">
            <a
              href="#experiencia"
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold"
              style={{ color: CREMA, border: "1px solid rgba(240,197,90,0.45)", background: "rgba(10,6,22,0.55)", textShadow: TEXT_SHADOW }}
            >
              Conocé cómo es tu tirada <ChevronDown size={17} style={{ color: GOLD }} />
            </a>
            <div className="hidden md:block">{ejemplo}</div>
          </div>
        </div>

        <div className="hidden md:block shrink-0 w-[250px]">
          <VideoDemoTarot />
        </div>
      </div>
    </div>
  );
}
