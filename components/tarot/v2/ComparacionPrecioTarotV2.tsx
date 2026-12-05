import { Check, MapPin, MessageCircle, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { GOLD, SERIF, CREMA } from "@/components/home/theme";
import { CtaButton } from "@/components/home/CtaButton";
import { LogoMercadoPago } from "@/components/tarot/LogoMercadoPago";
import { pesosUY } from "@/lib/ctaTarot";

// "¿Cuánto cuesta una tirada de tarot?" V2 (2026-12-04, pedido de Manuel:
// comparar lo que cuesta una tirada tradicional o por WhatsApp, más las
// molestias de coordinar hora, contra la nuestra). Es el PRIMER lugar de
// /tarot/tirada-de-tarot donde aparece el precio. Solo en esa página.
//
// Rangos: relevamiento de avisos públicos de tarotistas en Uruguay
// (Mercado Libre UY, Planeta Uruguay, sitios propios), 02/12/2026:
// presencial $900–$1.800 por sesión (hay de $1.500/h y de $2.000 por 2 h);
// por WhatsApp desde $550 (Prado) hasta $1.800 (45 min, solo voz), y
// $1.500 "a distancia". Por eso se dice "suele costar" y se muestran rangos.
// Honestidad: se aclara que no es una sesión en vivo (como la FAQ).
interface Opcion {
  Icon: LucideIcon;
  titulo: string;
  precio: string;
  items: string[];
}

const OTRAS: Opcion[] = [
  {
    Icon: MapPin,
    titulo: "Tarotista presencial",
    precio: "$900 a $1.800",
    items: ["Pedir turno y esperar el día", "Traslado hasta la consulta", "Lo que te dijo queda en tu memoria"],
  },
  {
    Icon: MessageCircle,
    titulo: "Tarotista por WhatsApp",
    precio: "$550 a $1.800",
    items: ["Escribir y coordinar un horario", "Esperar a que te responda", "Audios sueltos que se pierden en el chat"],
  },
];

export function ComparacionPrecioTarotV2({ precioUYU }: { precioUYU: number | null }) {
  const precio = precioUYU !== null ? pesosUY(precioUYU) : null;
  const nuestra = [
    "Sin turnos: la pedís a cualquier hora, cualquier día",
    "Lista en minutos, sin esperar a nadie",
    "5 cartas interpretadas y conectadas, con un consejo en cada una",
    "Te queda por escrito, en audio y en PDF",
  ];

  return (
    <section id="cuanto-cuesta" aria-labelledby="cuanto-cuesta-titulo" className="relative px-5 md:px-8 py-6 md:py-10 max-w-[860px] mx-auto scroll-mt-16">
      <div className="rounded-2xl px-5 py-6 md:px-8 md:py-8" style={{ background: "rgba(12,7,24,0.86)", border: "1px solid rgba(240,197,90,0.32)" }}>
        <p className="text-[12px] font-bold uppercase tracking-widest mb-2" style={{ color: GOLD }}>¿Cuánto cuesta una tirada de tarot?</p>
        <h2 id="cuanto-cuesta-titulo" className="mb-3" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "clamp(1.6rem, 4vw, 2.1rem)", lineHeight: 1.15, color: CREMA }}>
          Lo que te cuesta en otro lado, y lo que te cuesta acá
        </h2>
        <p className="text-[15.5px] md:text-[16px] leading-relaxed text-white/90">
          En Uruguay, una consulta con tarotista se paga por sesión y hay que coordinar día y hora, en persona o por WhatsApp.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
          {OTRAS.map(({ Icon, titulo, precio: p, items }) => (
            <div key={titulo} className="rounded-xl px-3 py-3.5 md:px-4 md:py-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)" }}>
              <p className="flex items-center gap-1.5 text-[13.5px] md:text-[14.5px] font-semibold text-white/80 leading-tight">
                <Icon size={15} className="shrink-0 text-white/55" /> {titulo}
              </p>
              <p className="mt-2 text-[12px] text-white/60 leading-none">Suele costar</p>
              <p className="mt-1 mb-3 text-[19px] md:text-[21px] font-bold text-white/90 leading-tight" style={{ fontFamily: SERIF }}>{p}</p>
              <ul className="space-y-1.5">
                {items.map((t) => (
                  <li key={t} className="flex gap-2 text-[13.5px] md:text-[14px] leading-snug text-white/70">
                    <span aria-hidden="true" className="shrink-0 mt-[0.5em] w-1.5 h-1.5 rounded-full bg-white/35" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="col-span-2 md:col-span-1 rounded-xl px-4 py-4" style={{ background: "rgba(240,197,90,0.09)", border: "1.5px solid rgba(240,197,90,0.65)" }}>
            <p className="flex items-center gap-1.5 text-[14.5px] font-semibold leading-tight" style={{ color: GOLD }}>
              <Sparkles size={15} className="shrink-0" /> Tu tirada en Tu Oráculo
            </p>
            <p className="mt-2 text-[12px] leading-none" style={{ color: "rgba(245,239,224,0.7)" }}>Pago único</p>
            <p className="mt-1 mb-3 text-[30px] md:text-[32px] font-bold leading-tight" style={{ fontFamily: SERIF, color: GOLD }}>
              {precio ?? "Pago único"}
            </p>
            <ul className="space-y-1.5">
              {nuestra.map((t) => (
                <li key={t} className="flex gap-2 text-[14px] leading-snug" style={{ color: CREMA }}>
                  <Check size={15} aria-hidden="true" className="shrink-0 mt-[2px]" style={{ color: GOLD }} />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-4 text-[14px] leading-relaxed text-white/70">
          No es una sesión en vivo con una tarotista: la interpretación de tus 5 cartas se genera con inteligencia artificial
          a partir de tu nombre, tu tema y tu consulta, y te llega lista para leer y escuchar cuando quieras.
        </p>

        <div className="mt-5 md:flex md:items-center md:gap-5">
          <CtaButton href="/tarot/checkout" className="block md:inline-block w-full md:w-auto px-8 py-3.5 text-[16px] text-center">
            {precio ? `Quiero mi tirada por ${precio} →` : "Quiero mi tirada →"}
          </CtaButton>
          <div className="mt-3 md:mt-0 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <p className="text-[12.5px] text-white/65">Pago único con</p>
              <LogoMercadoPago alto={16} />
            </div>
            <p className="mt-1 text-[12.5px] text-white/65">o en efectivo en Abitab y Redpagos</p>
          </div>
        </div>
      </div>
    </section>
  );
}
