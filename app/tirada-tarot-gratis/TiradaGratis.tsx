"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { CTA_GRADIENT } from "@/components/home/theme";
import { urlOptimizada } from "@/lib/imagen";
import { pesosUY } from "@/lib/ctaTarot";
import { MarcaVocabTirada } from "@/lib/vocabTarot";
import { TEMAS_GRATIS, type TemaGratis } from "@/lib/tarotGratis/temas";
// Piezas de /lectura reutilizadas tal cual (sin modificarlas):
import { EstilosCartaViva, FondoLectura, PanelOscuro, PERGAMINO_TARJETA, PERGAMINO_CLASES, CREMA, GOLD, TINTA } from "@/components/lectura/vista/Base";
import { ImgCarta } from "@/components/lectura/vista/ImgCarta";
import { AmbientAudioControls } from "@/components/lectura/AmbientAudio";

// Tirada de tarot gratis (2026-12-10), móvil primero.
// 1) tema + consulta (+ nombre y trato opcionales) · 2) tocás el mazo y se da
// vuelta tu carta, con la música de la lectura · 3) frases mientras se
// interpreta · 4) el texto · 5) la tirada completa de siempre → checkout actual.

const SERIF = "var(--font-cormorant), Georgia, serif";
const TEXTO = "︎";
const DORSO = `url(${urlOptimizada("/img/lectura/contenedores/cabezal/dorso-carta.webp", 384)}) center / 100% 100% no-repeat, linear-gradient(160deg, #1c2a5c 0%, #101a3d 55%, #0b1230 100%)`;
const MARCO_DORADO = "linear-gradient(145deg, #8a6420 0%, #f3d27a 22%, #b8862b 45%, #fbe39a 62%, #9c7224 82%, #e9c56a 100%)";
const GIRO_MS = 1300;

type Trato = "femenino" | "masculino" | null;
interface Carta { id: string; nombre: string; invertida: boolean; imagenUrl: string | null }
interface Texto { titulo: string; mensaje: string; abierto: string }
interface Resultado {
  ok: boolean; texto: Texto | null; costo: number; ms: number; modelo: string | null; version: string;
  intentos: { tipo: string; ok: boolean; fallas: string[]; error: string | null }[];
}

const FRASES = ["Leyendo tu carta…", "Mirando tu consulta…", "Buscando lo que muestra de tu momento…", "Ordenando el mensaje…"];

// Lo que suma la tirada completa: las mismas 5 posiciones de la lectura paga.
const COMPLETA = [
  "Las 5 cartas de tu tirada: tu momento, el desafío, lo que no estás viendo, el consejo y lo que viene",
  "Cada carta interpretada para tu consulta",
  "La revelación interactiva con música envolvente",
  "Tu resumen en audio y tu tirada en PDF",
];

export function TiradaGratis({ precioUYU }: { precioUYU: number | null }) {
  const [tema, setTema] = useState<TemaGratis | null>(null);
  const [consulta, setConsulta] = useState("");
  const [nombre, setNombre] = useState("");
  const [trato, setTrato] = useState<Trato>(null);
  const [error, setError] = useState<string | null>(null);

  const [sacando, setSacando] = useState(false);
  const [carta, setCarta] = useState<Carta | null>(null);
  const [dadaVuelta, setDadaVuelta] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [errorTexto, setErrorTexto] = useState<string | null>(null);
  const [frase, setFrase] = useState(0);
  const zonaCarta = useRef<HTMLDivElement>(null);

  const esperando = !!carta && !resultado && !errorTexto;
  useEffect(() => {
    if (!esperando) return;
    setFrase(0);
    const t = setInterval(() => setFrase((x) => Math.min(x + 1, FRASES.length - 1)), 2200);
    return () => clearInterval(t);
  }, [esperando]);

  async function sacarCarta() {
    if (sacando || carta) return;
    setError(null);
    if (!tema) { setError("Elegí primero el tema de tu consulta."); return; }
    setSacando(true);
    const r = await fetch("/api/tirada-gratis/carta", { method: "POST" }).then((x) => x.json()).catch(() => null);
    if (!r?.ok) { setSacando(false); setError(r?.error ?? "No pudimos sacar tu carta. Probá de nuevo."); return; }
    const c: Carta = r.carta;
    setCarta(c);
    requestAnimationFrame(() => zonaCarta.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    window.setTimeout(() => setDadaVuelta(true), 350);

    const t = await fetch("/api/tirada-gratis/texto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cartaId: c.id, invertida: c.invertida, tema, consulta, nombre, trato }),
    }).then((x) => x.json()).catch(() => null);
    setSacando(false);
    if (!t?.ok) setErrorTexto(t?.error ?? "No pudimos interpretar tu carta. Probá de nuevo.");
    else setResultado(t.resultado);
  }

  function otraVez() {
    setCarta(null); setDadaVuelta(false); setResultado(null); setErrorTexto(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const checkout = `/tarot/checkout?${new URLSearchParams({ ...(tema ? { tema } : {}), ...(nombre.trim() ? { nombre: nombre.trim() } : {}) })}`;
  const ejemplo = TEMAS_GRATIS.find((t) => t.value === tema)?.ejemplo ?? "Escribí lo que querés saber";

  return (
    <main className="min-h-screen" style={{ background: "linear-gradient(180deg, #120a28 0%, #0d0820 45%, #0b0818 100%)", color: CREMA }}>
      <FondoLectura />
      <EstilosCartaViva />
      <MarcaVocabTirada />
      <style>{`
        @keyframes tg-entra { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        .tg-entra { animation: tg-entra .7s ease both }
        @media (prefers-reduced-motion: reduce) { .tg-entra { animation: none } }
        header { display: none !important; } footer { display: none !important; }
      `}</style>

      <div className="mx-auto max-w-[480px] px-5 pb-20 pt-5">
        {/* Marca */}
        <a href="/tarot" className="flex items-center justify-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo/logo-isotipo-96.webp" alt="" aria-hidden="true" width={34} height={34} style={{ width: 34, height: 34 }} />
          <span className="text-[17px] font-bold uppercase leading-none" style={{ fontFamily: SERIF, letterSpacing: "0.08em", color: GOLD }}>Tu Oráculo</span>
        </a>

        {/* ── Portada + formulario ── */}
        <section className={`mt-7 text-center ${carta ? "opacity-60 pointer-events-none" : ""}`}>
          <p className="text-[12px] font-bold uppercase tracking-[0.22em]" style={{ color: GOLD }}>Tirada de tarot gratis</p>
          <h1 className="mt-2" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "clamp(2rem, 9vw, 2.6rem)", lineHeight: 1.05 }}>
            Sacá tu carta
          </h1>
          <p className="mx-auto mt-3 max-w-[400px] text-[16px] leading-snug" style={{ color: "rgba(245,239,224,0.88)" }}>
            Elegí el tema, pensá en tu consulta y tocá el mazo. Tu carta muestra cómo está tu momento actual.
          </p>

          <div className="mt-6 text-left">
            <p className="mb-2 text-[15px] font-semibold">¿Sobre qué es tu consulta?</p>
            <div className="grid grid-cols-2 gap-2">
              {TEMAS_GRATIS.map((t, i) => (
                <button key={t.value} type="button" onClick={() => { setTema(t.value); setError(null); }}
                  className={`min-h-[48px] rounded-xl border px-3 text-[15px] transition ${i === TEMAS_GRATIS.length - 1 ? "col-span-2" : ""}`}
                  style={tema === t.value
                    ? { borderColor: GOLD, background: "rgba(240,197,90,0.16)", color: GOLD, fontWeight: 700 }
                    : { borderColor: "rgba(240,197,90,0.35)", background: "rgba(12,7,24,0.6)", color: CREMA }}>
                  {t.corto}
                </button>
              ))}
            </div>

            <label className="mt-5 block text-[15px] font-semibold" htmlFor="consulta">
              Tu consulta <span className="font-normal" style={{ color: "rgba(245,239,224,0.6)" }}>(opcional)</span>
            </label>
            <textarea id="consulta" rows={2} maxLength={200} value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder={ejemplo}
              className="mt-1.5 w-full resize-none rounded-xl border px-4 py-3 text-[16px] outline-none"
              style={{ borderColor: "rgba(240,197,90,0.35)", background: "rgba(12,7,24,0.75)", color: CREMA }} />

            <div className="mt-4 grid grid-cols-1 gap-4">
              <div>
                <label className="block text-[15px] font-semibold" htmlFor="nombre">
                  Tu nombre <span className="font-normal" style={{ color: "rgba(245,239,224,0.6)" }}>(opcional)</span>
                </label>
                <input id="nombre" maxLength={40} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="given-name"
                  className="mt-1.5 w-full rounded-xl border px-4 py-3 text-[16px] outline-none"
                  style={{ borderColor: "rgba(240,197,90,0.35)", background: "rgba(12,7,24,0.75)", color: CREMA }} />
              </div>
              <div>
                <p className="text-[15px] font-semibold">¿Cómo querés que te hablemos? <span className="font-normal" style={{ color: "rgba(245,239,224,0.6)" }}>(opcional)</span></p>
                <div className="mt-1.5 flex gap-2">
                  {(["femenino", "masculino"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTrato(trato === t ? null : t)}
                      className="min-h-[46px] flex-1 rounded-xl border text-[15px]"
                      style={trato === t
                        ? { borderColor: GOLD, background: "rgba(240,197,90,0.16)", color: GOLD, fontWeight: 700 }
                        : { borderColor: "rgba(240,197,90,0.35)", background: "rgba(12,7,24,0.6)", color: CREMA }}>
                      {t === "femenino" ? "Femenino" : "Masculino"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Mazo / carta ── */}
        <div ref={zonaCarta} className="scroll-mt-4 pt-8 text-center">
          <Mazo carta={carta} dadaVuelta={dadaVuelta} sacando={sacando} onSacar={sacarCarta} />

          {error && <p className="mx-auto mt-4 max-w-[360px] rounded-lg bg-red-500/15 px-3 py-2 text-[15px] text-red-200">{error}</p>}

          {!carta && (
            <button type="button" onClick={sacarCarta} disabled={sacando}
              className="mt-7 inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full px-10 text-[18px] font-bold"
              style={{ fontFamily: SERIF, background: CTA_GRADIENT, color: "#180e00", boxShadow: "0 6px 26px rgba(240,197,90,0.40)" }}>
              Sacar mi carta <ArrowRight size={19} />
            </button>
          )}

          {carta && dadaVuelta && (
            <div className="tg-entra mt-5" style={{ animationDelay: `${GIRO_MS - 300}ms` }}>
              <p className="text-[12px] font-bold uppercase tracking-[0.22em]" style={{ color: GOLD }}>Tu carta</p>
              <h2 className="mt-1" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "clamp(1.8rem, 8vw, 2.3rem)", lineHeight: 1.1 }}>{carta.nombre}</h2>
              {carta.invertida && <p className="mt-1 text-[15px]" style={{ color: "rgba(245,239,224,0.75)" }}>Salió invertida</p>}
              <div className="mt-4 flex justify-center"><AmbientAudioControls /></div>
            </div>
          )}
        </div>

        {/* ── Espera ── */}
        {esperando && dadaVuelta && (
          <div className="mt-8 text-center" aria-live="polite">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" style={{ borderColor: "rgba(240,197,90,0.25)", borderTopColor: GOLD }} />
            <p key={frase} className="tg-entra text-[19px] italic" style={{ fontFamily: SERIF }}>{FRASES[frase]}</p>
          </div>
        )}

        {errorTexto && (
          <div className="mt-8 text-center">
            <p className="rounded-lg bg-red-500/15 px-3 py-2 text-[15px] text-red-200">{errorTexto}</p>
            <button type="button" onClick={otraVez} className="mt-4 text-[15px] underline" style={{ color: GOLD }}>Volver a intentar</button>
          </div>
        )}

        {/* ── Texto de la carta ── */}
        {resultado?.texto && (
          <div className="mt-8">
            {!resultado.ok && (
              <p className="mb-4 rounded-lg bg-red-500/15 px-3 py-2 text-[14px] text-red-200">
                Prueba: este texto NO pasó el control. Al publicar, acá iría un texto de respaldo.
              </p>
            )}
            <div className={`tg-entra ${PERGAMINO_CLASES}`} style={PERGAMINO_TARJETA}>
              <h3 className="text-center" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "1.55rem", lineHeight: 1.15, color: TINTA }}>{resultado.texto.titulo}</h3>
              <p className="mt-3 text-[16.5px] leading-[1.65]">{resultado.texto.mensaje}</p>
            </div>

            <p className="tg-entra mx-auto mt-7 max-w-[420px] text-center text-[18px] italic leading-snug" style={{ fontFamily: SERIF, animationDelay: ".5s", color: "rgba(245,239,224,0.95)" }}>
              {resultado.texto.abierto}
            </p>

            {/* ── Cierre comercial: la tirada completa de siempre ── */}
            <PanelOscuro className="tg-entra mt-8 p-6" style={{ animationDelay: ".9s" } as CSSProperties}>
              <p className="text-center text-[12px] font-bold uppercase tracking-[0.2em]" style={{ color: GOLD }}>{"✦" + TEXTO} Tu tirada puede ir mucho más allá</p>
              <h3 className="mt-3 text-center" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "1.7rem", lineHeight: 1.12 }}>
                Una carta abre el camino. Cinco cuentan la historia completa.
              </h3>
              <p className="mt-3 text-center text-[15.5px] leading-snug" style={{ color: "rgba(245,239,224,0.85)" }}>
                {carta?.nombre ? `${carta.nombre} mostró tu momento actual.` : "Tu carta mostró tu momento actual."} En tu tirada completa lo ves con todas sus partes.
              </p>
              <ul className="mt-5 space-y-2.5 text-left text-[15.5px] leading-snug">
                {COMPLETA.map((x) => (
                  <li key={x} className="flex gap-2.5"><span aria-hidden="true" style={{ color: GOLD }}>{"✦" + TEXTO}</span><span>{x}</span></li>
                ))}
              </ul>
              <p className="mt-3 text-[14px]" style={{ color: "rgba(245,239,224,0.7)" }}>Te llega por WhatsApp en minutos.</p>

              {precioUYU !== null && (
                <div className="mt-5 text-center">
                  <p style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "2.2rem", lineHeight: 1, color: GOLD }}>{pesosUY(precioUYU)}</p>
                  <p className="mt-1 text-[13.5px]" style={{ color: "rgba(245,239,224,0.7)" }}>Pago único · Sin suscripciones</p>
                </div>
              )}
              <a href={checkout}
                className="mt-5 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full text-[18px] font-bold"
                style={{ fontFamily: SERIF, background: CTA_GRADIENT, color: "#180e00", boxShadow: "0 6px 26px rgba(240,197,90,0.40)" }}>
                Quiero mi tirada completa <ArrowRight size={19} />
              </a>
            </PanelOscuro>

            <button type="button" onClick={otraVez} className="mx-auto mt-6 block text-[15px] underline" style={{ color: "rgba(245,239,224,0.7)" }}>
              Sacar otra carta
            </button>

            {/* Datos de prueba (se sacan al publicar) */}
            <div className="mt-8 rounded-lg border border-white/10 bg-black/30 p-3 text-[12px] leading-relaxed" style={{ color: "rgba(245,239,224,0.65)" }}>
              <b>Prueba</b> · {(resultado.ms / 1000).toFixed(1)} s · {resultado.intentos.length === 1 ? "1.er intento" : `${resultado.intentos.length - 1} reescritura(s)`} ·
              US${resultado.costo.toFixed(4)} · {resultado.modelo ?? "?"} · {resultado.version}
              {resultado.intentos.filter((i) => i.fallas.length || i.error).map((i, k) => <div key={k}>· {i.tipo}: {i.error ?? i.fallas.join(" | ")}</div>)}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

// ── Mazo: dorso con "carta viva" que se da vuelta y muestra la carta ─────────
function Mazo({ carta, dadaVuelta, sacando, onSacar }: { carta: Carta | null; dadaVuelta: boolean; sacando: boolean; onSacar: () => void }) {
  const cara: CSSProperties = { position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", borderRadius: 10 };
  return (
    <div className="relative mx-auto w-[190px]">
      {/* Cartas de abajo del mazo (solo antes de sacar) */}
      {!carta && [10, 5].map((d) => (
        <div key={d} aria-hidden="true" className="absolute inset-0 rounded-[10px]" style={{ background: DORSO, border: "2px solid rgba(240,197,90,0.55)", transform: `translate(${d / 2}px, ${d}px) rotate(${d / 3}deg)`, opacity: 0.7 }} />
      ))}
      <div
        role={carta ? undefined : "button"}
        tabIndex={carta ? -1 : 0}
        aria-label={carta ? carta.nombre : "Tocá el mazo para sacar tu carta"}
        onClick={carta ? undefined : onSacar}
        onKeyDown={(e) => { if (!carta && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onSacar(); } }}
        className={`relative rounded-[10px] ${!dadaVuelta ? "carta-viva" : ""} ${carta ? "" : "cursor-pointer"} ${sacando && !carta ? "animate-pulse" : ""}`}
        style={{ perspective: 1000, transformStyle: "preserve-3d" }}
      >
        <div
          className="relative w-full motion-reduce:!transition-none"
          style={{ aspectRatio: "2 / 3", transformStyle: "preserve-3d", transition: `transform ${GIRO_MS}ms cubic-bezier(.25,.6,.25,1)`, transform: dadaVuelta ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          <div aria-hidden="true" style={{ ...cara, background: DORSO, border: "2px solid rgba(240,197,90,0.75)", boxShadow: "0 14px 34px rgba(0,0,0,0.55), 0 0 26px rgba(240,197,90,0.18)" }} />
          <div style={{ ...cara, transform: "rotateY(180deg)", padding: 4, background: MARCO_DORADO, boxShadow: "0 14px 34px rgba(0,0,0,0.55), 0 0 30px rgba(240,197,90,0.35)" }}>
            {carta?.imagenUrl ? (
              <ImgCarta src={carta.imagenUrl} ancho={384} alt={carta.nombre} className={carta.invertida ? "rotate-180" : ""}
                style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", borderRadius: 7 }} />
            ) : (
              <div className="flex h-full w-full items-center justify-center px-2 text-center text-[14px]" style={{ background: "#0c0718", color: "#c9c2dd", borderRadius: 7 }}>{carta?.nombre}</div>
            )}
          </div>
        </div>
        {!dadaVuelta && <span aria-hidden="true" className="carta-viva-brillo" />}
      </div>
    </div>
  );
}
