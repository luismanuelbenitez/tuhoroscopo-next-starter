import { Check, ChevronDown } from "lucide-react";
import { GOLD, SERIF, CREMA } from "@/components/home/theme";

// "Qué es tu tirada" (2026-12-04, pedido de Manuel: "entregamos una
// experiencia de tarot; lo primero, lo que más le importa a quien busca
// tarot: la interpretación, cómo se conectan las cartas, los consejos").
// Solo en /tarot/tirada-de-tarot, justo después de la portada.
//
// Fiel al producto real (tarot_posiciones_tirada + prompt_sistema activo de
// tarot_producto_config, revisados 04/12): 5 posiciones fijas; cada carta se
// interpreta por su posición y por si salió derecha o invertida; después se
// leen juntas (repeticiones, tensiones, progresión); consejo concreto por
// carta, mensaje final y 3 próximos pasos; sin miedo ni certezas.
const POSICIONES = [
  { n: 1, nombre: "Tu momento actual", que: "Lo que estás viviendo hoy." },
  { n: 2, nombre: "El desafío", que: "Lo que se interpone en tu camino." },
  { n: 3, nombre: "De dónde viene", que: "El origen de lo que estás viviendo." },
  { n: 4, nombre: "El consejo", que: "Qué actitud o paso te ayuda a avanzar." },
  { n: 5, nombre: "Hacia dónde va", que: "La tendencia si las cosas siguen así." },
];

const RECIBIS = [
  "Un consejo concreto en cada carta, no frases generales",
  "Un mensaje final y 3 próximos pasos para tu tema",
  "Tus cartas se revelan una a una, con música, como en una mesa de tarot",
  "Resumen en audio y PDF para volver a leerla cuando quieras",
];

export function BloqueExperienciaTarot() {
  return (
    <section id="experiencia" aria-labelledby="experiencia-titulo" className="relative px-5 md:px-8 py-6 md:py-10 max-w-[760px] mx-auto scroll-mt-16">
      <div className="rounded-2xl px-5 py-6 md:px-8 md:py-8" style={{ background: "rgba(12,7,24,0.86)", border: "1px solid rgba(240,197,90,0.32)" }}>
        <p className="text-[12px] font-bold uppercase tracking-widest mb-2" style={{ color: GOLD }}>Qué es tu tirada</p>
        <h2 id="experiencia-titulo" className="mb-3" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "clamp(1.6rem, 4vw, 2.1rem)", lineHeight: 1.15, color: CREMA }}>
          Una experiencia de tarot completa, interpretada para vos
        </h2>
        <p className="text-[15.5px] md:text-[16px] leading-relaxed text-white/90">
          Elegís tu tema y, si querés, escribís tu consulta. Sacás 5 cartas y cada una ocupa un lugar en tu tirada:
        </p>

        <ol className="mt-4 grid gap-2.5 md:grid-cols-5 md:gap-3">
          {POSICIONES.map((p) => (
            <li
              key={p.n}
              className="flex md:flex-col items-center md:items-start gap-3 md:gap-2 rounded-xl px-3.5 py-3 md:px-3 md:py-4"
              style={{ background: "rgba(240,197,90,0.06)", border: "1px solid rgba(240,197,90,0.28)" }}
            >
              <span
                aria-hidden="true"
                className="shrink-0 flex items-center justify-center rounded-full text-[14px] font-bold"
                style={{ width: 30, height: 30, color: "#180e00", background: GOLD }}
              >
                {p.n}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-snug" style={{ color: CREMA }}>{p.nombre}</span>
                <span className="block text-[14px] leading-snug text-white/75">{p.que}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-5 rounded-xl px-4 py-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)" }}>
          <p className="text-[15.5px] md:text-[16px] leading-relaxed text-white/90">
            <strong style={{ color: GOLD }}>Cada carta se interpreta según su lugar</strong> y según si salió derecha o invertida.
            Después <strong style={{ color: GOLD }}>se leen todas juntas</strong>: qué se repite, qué se contradice y qué historia
            cuentan de tu momento. Así tu tirada es una sola lectura, no cinco cartas sueltas.
          </p>
        </div>

        <p className="mt-5 text-[15px] font-semibold mb-2.5" style={{ color: CREMA }}>Lo que recibís</p>
        <ul className="space-y-2">
          {RECIBIS.map((t) => (
            <li key={t} className="flex gap-2.5 text-[15px] leading-snug text-white/85">
              <Check size={16} aria-hidden="true" className="shrink-0 mt-[2px]" style={{ color: GOLD }} />
              {t}
            </li>
          ))}
        </ul>

        <p className="mt-4 text-[14.5px] leading-relaxed text-white/70">
          No es una predicción para asustarte ni una respuesta cerrada: es una mirada para ganar claridad y decidir tu próximo paso.
        </p>

        {/* Sin botón de compra (04/12): lo que sigue es comparar precios. */}
        <a href="#cuanto-cuesta" className="mt-5 block text-[15px] font-semibold underline underline-offset-4 decoration-1" style={{ color: GOLD }}>
          ¿Y cuánto cuesta comparado con una tarotista?<ChevronDown size={16} aria-hidden="true" className="inline ml-1 align-[-3px]" />
        </a>
      </div>
    </section>
  );
}
