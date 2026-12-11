"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, Check, CheckCircle, Gift, Layers, Loader2, Mail, Music, PenLine, Plus, ShieldCheck, Sparkles, User,
} from "lucide-react";
import { GOLD, SERIF, CREMA, CTA_GRADIENT } from "@/components/home/theme";
import { urlOptimizada } from "@/lib/imagen";
import { pesosUY } from "@/lib/ctaTarot";
import { MarcaVocabTirada } from "@/lib/vocabTarot";
import { TEMAS_GRATIS, type TemaGratis } from "@/lib/tarotGratis/temas";
// Piezas del checkout, de /tarot y de /lectura reutilizadas TAL CUAL (sin modificarlas):
import { PaginaMarca } from "@/components/marca/PaginaMarca";
import { HeaderMarca } from "@/components/marca/HeaderMarca";
import { PieMarca } from "@/components/marca/PieMarca";
import { ConIcono, inputCheckout, inputBg } from "@/components/tarot/checkout/CampoCheckout";
import { HojaLegal, type DocLegal } from "@/components/tarot/checkout/HojaLegal";
import { TarotBackgroundStage } from "@/components/tarot/TarotBackgroundStage";
import { VideoDemoTarot } from "@/components/tarot/VideoDemoTarot";
import { BloqueExperienciaTarot } from "@/components/tarot/v2/BloqueExperienciaTarot";
import { EstilosCartaViva, PanelOscuro, PERGAMINO_TARJETA, PERGAMINO_CLASES, TINTA } from "@/components/lectura/vista/Base";
import { ImgCarta } from "@/components/lectura/vista/ImgCarta";
import { AmbientAudioControls } from "@/components/lectura/AmbientAudio";

// Tirada de tarot gratis (2026-12-10). Manuel: "lo más parecido al checkout,
// sin pago, con la estructura del checkout para que se vaya familiarizando".
// Mismo armado que /tarot/checkout (encabezado, franja del producto, tarjeta
// del formulario con temas → nombre → total, casilla legal, botón por etapas,
// "qué pasa después") sobre el fondo de /tarot. Al enviar, la carta se da
// vuelta en la misma página; después, la tirada completa de siempre con el
// ejemplo de /tarot. Una carta por IP: si ya sacó la suya, se le muestra la misma.

const TEXTO = "︎";
const DORSO = `url(${urlOptimizada("/img/lectura/contenedores/cabezal/dorso-carta.webp", 384)}) center / 100% 100% no-repeat, linear-gradient(160deg, #1c2a5c 0%, #101a3d 55%, #0b1230 100%)`;
const MARCO_DORADO = "linear-gradient(145deg, #8a6420 0%, #f3d27a 22%, #b8862b 45%, #fbe39a 62%, #9c7224 82%, #e9c56a 100%)";
const GIRO_MS = 1300;
const RING_ERROR = "!ring-red-400/60";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SOMBRA_TEXTO = "0 2px 14px rgba(0,0,0,0.65)";

type Trato = "femenino" | "masculino" | null;
type Fase = "mezclando" | "eligiendo" | "listo";
interface Carta { id: string; nombre: string; invertida: boolean; imagenUrl: string | null }
interface Texto { titulo: string; mensaje: string; abierto: string }
interface Resultado {
  ok: boolean; texto: Texto | null; costo: number; ms: number; modelo: string | null; version: string;
  intentos: { tipo: string; ok: boolean; fallas: string[]; error: string | null }[];
}
interface Tirada { tiradaId: string; carta: Carta; previa: boolean; tema: string; texto: Texto | null; textoOk: boolean | null }

const FASES: Record<Fase, string> = { mezclando: "Mezclando el mazo…", eligiendo: "Eligiendo tu carta…", listo: "¡Listo! Dando vuelta tu carta" };
const FRASES = ["Leyendo tu carta…", "Mirando tu consulta…", "Buscando lo que muestra de tu momento…", "Ordenando el mensaje…"];
const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Fiel al producto pago (tarot_posiciones_tirada y prompt activo, revisados 10/12):
// las 5 posiciones, consejo por carta, mensaje final y 3 pasos, revelación con
// música, audio y PDF, por WhatsApp en minutos.
const COMPLETA = [
  "Tus 5 cartas: tu momento actual, el desafío, de dónde viene, el consejo y hacia dónde va",
  "Un consejo concreto en cada carta y todas leídas juntas",
  "Un mensaje final y 3 próximos pasos para tu tema",
  "La revelación carta por carta, con música envolvente",
  "Tu resumen en audio y tu tirada en PDF",
];

const INCLUYE_GRATIS = [
  { Icon: Layers, t: "1 carta para tu consulta" },
  { Icon: Sparkles, t: "Interpretación personalizada" },
  { Icon: Music, t: "Revelación con música" },
];

export function TiradaGratis({ precioUYU }: { precioUYU: number | null }) {
  // Formulario: mismos campos y orden que el checkout, sin WhatsApp ni pago.
  const [tema, setTema] = useState<TemaGratis | "">("");
  const [pregunta, setPregunta] = useState("");
  const [preguntaAbierta, setPreguntaAbierta] = useState(false);
  const [nombre, setNombre] = useState("");
  const [trato, setTrato] = useState<Trato>(null);
  const [tratoAbierto, setTratoAbierto] = useState(false);
  const [email, setEmail] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [ofertas, setOfertas] = useState(false);
  const [bloqueo, setBloqueo] = useState(false);
  const [errores, setErrores] = useState<Partial<Record<"tema" | "nombre" | "email" | "acepta", string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [fase, setFase] = useState<Fase | null>(null);
  const [docLegal, setDocLegal] = useState<DocLegal | null>(null);

  // Resultado
  const [tirada, setTirada] = useState<Tirada | null>(null);
  const [dadaVuelta, setDadaVuelta] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [errorTexto, setErrorTexto] = useState<string | null>(null);
  const [frase, setFrase] = useState(0);
  const arriba = useRef<HTMLDivElement>(null);
  const preguntaRef = useRef<HTMLTextAreaElement>(null);

  // La carta ya sacada NO se muestra sola al entrar: solo si escribe el mismo
  // email y entra desde la misma conexión o el mismo navegador (servidor).

  const esperando = !!tirada && !resultado && !errorTexto;
  useEffect(() => {
    if (!esperando) return;
    setFrase(0);
    const t = setInterval(() => setFrase((x) => Math.min(x + 1, FRASES.length - 1)), 2200);
    return () => clearInterval(t);
  }, [esperando]);

  function mostrar(t: Tirada, datos: { pregunta: string; nombre: string } | null) {
    setTirada(t);
    if (TEMAS_GRATIS.some((x) => x.value === t.tema)) setTema(t.tema as TemaGratis);
    requestAnimationFrame(() => arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    window.setTimeout(() => setDadaVuelta(true), 400);
    if (t.texto) {
      setResultado({ ok: t.textoOk ?? true, texto: t.texto, costo: 0, ms: 0, modelo: null, version: "guardado", intentos: [] });
      return;
    }
    fetch("/api/tirada-gratis/texto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tiradaId: t.tiradaId, consulta: datos?.pregunta ?? "", nombre: datos?.nombre ?? "" }),
    }).then((x) => x.json()).then((j) => {
      if (!j?.ok) setErrorTexto(j?.error ?? "No pudimos interpretar tu carta. Recargá la página.");
      else setResultado(j.resultado);
    }).catch(() => setErrorTexto("No pudimos interpretar tu carta. Recargá la página."));
  }

  async function sacar(e: FormEvent) {
    e.preventDefault();
    if (fase) return;
    setError(null);
    const errs: typeof errores = {};
    if (!tema) errs.tema = "Elegí un tema para tu tirada.";
    if (!nombre.trim()) errs.nombre = "Escribí tu nombre.";
    if (!EMAIL_RE.test(email.trim())) errs.email = "Escribí tu email: ahí queda guardada tu carta.";
    if (!acepta) errs.acepta = "Marcá la casilla para continuar.";
    setErrores(errs);
    if (Object.keys(errs).length) return;

    setFase("mezclando");
    const [r] = await Promise.all([
      fetch("/api/tirada-gratis/carta", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tema, trato, email: email.trim(), aceptaMarketing: ofertas }),
      }).then((x) => x.json()).catch(() => null),
      esperar(1100),
    ]);
    if (!r?.ok) {
      setFase(null);
      if (r?.motivo === "email") setErrores({ email: r.error });
      else { setError(r?.error ?? "No pudimos sacar tu carta. Probá de nuevo."); setBloqueo(["email_usado", "dispositivo", "conexion"].includes(r?.motivo)); }
      return;
    }
    setFase("eligiendo");
    await esperar(800);
    setFase("listo");
    await esperar(450);
    setFase(null);
    mostrar(r as Tirada, { pregunta, nombre });
  }

  const precioTxt = precioUYU !== null ? pesosUY(precioUYU) : "";
  const temaFinal = tirada?.tema ?? tema;
  const checkout = `/tarot/checkout?${new URLSearchParams({ ...(temaFinal ? { tema: temaFinal } : {}), ...(nombre.trim() ? { nombre: nombre.trim() } : {}) })}`;
  const serifCrema = { fontFamily: SERIF, fontWeight: 700, color: CREMA } as const;
  const tituloSeccion = "text-[21px] leading-tight";
  const enlaceOpcional = "inline-flex items-start gap-2 min-h-[44px] py-2.5 text-[15px] font-medium text-left transition-colors hover:text-white";
  const etiquetaCampo = "block mb-1.5 text-[15px] font-medium text-white/90";
  const ejemplo = TEMAS_GRATIS.find((t) => t.value === tema)?.ejemplo ?? "¿Tiene futuro esta relación?";

  const botonCompleta = (
    <a href={checkout} className="flex min-h-[62px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[17px] font-bold transition-all hover:brightness-105 active:scale-[0.98]"
      style={{ background: CTA_GRADIENT, color: "#180e00", boxShadow: "0 8px 28px rgba(240,197,90,0.38)" }}>
      {precioTxt ? <>Quiero mi tirada completa por {precioTxt}</> : "Quiero mi tirada completa"} <ArrowRight size={19} />
    </a>
  );

  const despues = (
    <div className="rounded-2xl px-4 py-4 md:px-5" style={{ background: "rgba(16,10,32,0.85)", border: "1px solid rgba(255,255,255,0.08)" }}>
      <p className="text-[12px] font-bold uppercase tracking-[0.16em] mb-3" style={{ color: GOLD }}>Qué pasa después</p>
      <ol className="space-y-3 text-[14.5px] text-white/85 leading-snug">
        {["Sacás tu carta del mazo.", "Se da vuelta y ves qué muestra de tu momento.", "Si querés, seguís con tu tirada completa de 5 cartas."].map((t, i) => (
          <li key={t} className="flex gap-3">
            <span className="shrink-0 flex items-center justify-center rounded-full text-[12.5px] font-bold" style={{ width: 24, height: 24, color: "#180e00", background: CTA_GRADIENT }}>{i + 1}</span>
            <span className="pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  const resumenEscritorio = (
    <div className="rounded-2xl p-5" style={{ background: "rgba(24,14,46,0.92)", border: "1px solid rgba(240,197,90,0.30)", boxShadow: "0 12px 34px rgba(0,0,0,0.38)" }}>
      <p className="text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: GOLD }}>Tu tirada</p>
      <p className="mt-2 text-[19px] leading-snug" style={serifCrema}>Tirada de tarot gratis</p>
      <ul className="mt-3 space-y-2 text-[14px] text-white/80">
        {INCLUYE_GRATIS.map(({ Icon, t }) => <li key={t} className="flex items-center gap-2"><Icon size={15} className="shrink-0" style={{ color: GOLD }} />{t}</li>)}
      </ul>
      <div className="mt-4 pt-4 border-t border-white/10 flex items-end justify-between gap-3">
        <div>
          <p className="text-[14.5px] font-semibold text-white">Total</p>
          <p className="text-[12.5px] text-white/60">Una carta gratis por persona</p>
        </div>
        <p className="text-[26px] font-bold leading-none whitespace-nowrap" style={{ color: GOLD }}>Sin cargo</p>
      </div>
    </div>
  );

  return (
    <PaginaMarca>
      <EstilosCartaViva />
      <MarcaVocabTirada />
      <style>{`
        @keyframes tg-entra { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        .tg-entra { animation: tg-entra .7s ease both }
        @keyframes tg-brillo { from { transform: translateX(-100%) } to { transform: translateX(100%) } }
        .tg-brillo { animation: tg-brillo 1.4s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) { .tg-entra, .tg-brillo { animation: none } }
      `}</style>

      <div className="max-w-[960px] mx-auto" ref={arriba}>
        {/* Fondo con las escenas de /tarot (mismo componente, sin cambios). */}
        <TarotBackgroundStage>
          {/* Velo arriba: el título y la franja se leen sobre la escena (contraste). */}
          <div aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420, pointerEvents: "none", background: "linear-gradient(180deg, rgba(8,5,18,0.72) 0%, rgba(8,5,18,0.55) 55%, transparent 100%)" }} />
          <div className="relative"><HeaderMarca variante="minimo" /></div>

          <div className="relative px-4 md:px-8 pt-1 md:pt-6 pb-10 md:pb-14">
            {!tirada ? (
              // ── Formulario: misma estructura que el checkout ──
              <div className="mx-auto max-w-[520px] md:max-w-none grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-5 md:gap-8 md:items-start">
                <div className="min-w-0">
                  <Link href={"/tarot" as never} className="inline-flex items-center gap-1.5 min-h-[40px] text-[14px] text-white/70 hover:text-white transition-colors" style={{ textShadow: SOMBRA_TEXTO }}>
                    <ArrowLeft size={15} /> Volver
                  </Link>

                  <h1 style={{ ...serifCrema, fontSize: "clamp(2.05rem, 4.2vw, 2.7rem)", lineHeight: 1.06, textShadow: SOMBRA_TEXTO }}>Tu tirada gratis empieza acá</h1>
                  <p className="mt-2 text-[16px] leading-snug text-white/90" style={{ textShadow: SOMBRA_TEXTO }}>Elegí tu tema y sacá tu carta.</p>

                  {/* Celular: el producto y el precio en una franja, como en el checkout. */}
                  <div className="md:hidden mt-4 flex items-center justify-between gap-3 rounded-xl px-4 py-3" style={{ background: "rgba(24,14,46,0.94)", border: "1px solid rgba(240,197,90,0.30)" }}>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold leading-tight text-white">Tirada de 1 carta</p>
                      <p className="mt-0.5 text-[13px] text-white/65">Interpretación para tu consulta</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[22px] font-bold leading-none whitespace-nowrap" style={{ color: GOLD }}>Gratis</p>
                      <p className="mt-1 text-[12.5px] text-white/65">sin pago</p>
                    </div>
                  </div>

                  <form onSubmit={sacar} noValidate className="mt-4 md:mt-6 rounded-2xl px-4 pt-5 pb-5 md:p-7 space-y-8"
                    style={{ background: "rgba(16,10,32,0.95)", border: "1px solid rgba(255,255,255,0.09)", boxShadow: "0 18px 48px rgba(0,0,0,0.45)" }}>
                    {/* ── 1. Tema ── */}
                    <fieldset>
                      <legend className={`${tituloSeccion} mb-3`} style={serifCrema}>¿Sobre qué querés preguntar?</legend>
                      <div className="grid grid-cols-2 gap-2">
                        {TEMAS_GRATIS.map((t) => (
                          <label key={t.value}
                            className={`relative flex items-center gap-1.5 min-[390px]:gap-2 rounded-xl px-2.5 min-[390px]:px-3 min-h-[52px] text-[15px] leading-tight cursor-pointer transition-all border text-white/90 border-white/15 bg-white/[0.05] hover:border-white/30 has-[:checked]:font-semibold has-[:checked]:text-[#180e00] has-[:checked]:border-[#fbe39a] has-[:checked]:bg-[linear-gradient(180deg,#f6d77e,#e9b94a)] has-[:checked]:shadow-[0_0_14px_rgba(240,197,90,0.35)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#F0C55A]/60 ${errores.tema ? RING_ERROR + " ring-1" : ""}`}>
                            <input type="radio" name="tema" value={t.value} checked={tema === t.value} className="sr-only" disabled={!!fase}
                              onChange={() => { setTema(t.value); setErrores((x) => ({ ...x, tema: undefined })); }} />
                            <span aria-hidden="true" className="text-[18px]">{t.emoji}</span>
                            {t.corto}
                          </label>
                        ))}
                      </div>
                      <ErrorCampo texto={errores.tema} />

                      <div className="mt-2">
                        {!preguntaAbierta && !pregunta ? (
                          <button type="button" className={enlaceOpcional} style={{ color: GOLD }}
                            onClick={() => { setPreguntaAbierta(true); setTimeout(() => preguntaRef.current?.focus(), 50); }}>
                            <Plus size={17} className="shrink-0 mt-[2px]" />
                            <span>Escribir mi pregunta <span className="text-white/55 font-normal">(opcional)</span></span>
                          </button>
                        ) : (
                          <div className="pt-2">
                            <label htmlFor="pregunta" className={etiquetaCampo}>Tu pregunta <span className="text-[13px] font-normal text-white/55">(opcional)</span></label>
                            <ConIcono Icon={PenLine} arriba>
                              <textarea id="pregunta" ref={preguntaRef} rows={3} maxLength={200} disabled={!!fase}
                                className={`${inputCheckout} !h-auto min-h-[5.5rem] sm:min-h-0 pl-11 resize-none leading-relaxed`} style={inputBg}
                                placeholder={`Ej: ${ejemplo}`} value={pregunta} onChange={(e) => setPregunta(e.target.value)} />
                            </ConIcono>
                            <p className="mt-1.5 text-[13px] text-white/55">Si no escribís nada, tu carta habla del tema que elegiste.</p>
                          </div>
                        )}
                      </div>
                    </fieldset>

                    {/* ── 2. Datos ── */}
                    <section aria-labelledby="titulo-datos">
                      <h2 id="titulo-datos" className={`${tituloSeccion} mb-1`} style={serifCrema}>Tus datos</h2>
                      <p className="mb-4 text-[14px] text-white/60">Tu tirada es privada: solo la ves vos.</p>
                      <div className="space-y-4">
                        <div>
                          <label htmlFor="nombre" className={etiquetaCampo}>Tu nombre</label>
                          <ConIcono Icon={User}>
                            <input id="nombre" maxLength={40} className={`${inputCheckout} pl-11 ${errores.nombre ? RING_ERROR : ""}`} style={inputBg}
                              placeholder="¿Cómo te llamás?" autoComplete="given-name" autoCapitalize="words" enterKeyHint="done" disabled={!!fase}
                              value={nombre} onChange={(e) => { setNombre(e.target.value); setErrores((x) => ({ ...x, nombre: undefined })); }} aria-invalid={!!errores.nombre} />
                          </ConIcono>
                          <ErrorCampo texto={errores.nombre} />
                        </div>

                        <div>
                          <label htmlFor="email" className={etiquetaCampo}>Tu email</label>
                          <ConIcono Icon={Mail}>
                            <input id="email" type="email" maxLength={120} className={`${inputCheckout} pl-11 ${errores.email ? RING_ERROR : ""}`} style={inputBg}
                              placeholder="tu@email.com" autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email" enterKeyHint="done" disabled={!!fase}
                              value={email} onChange={(e) => { setEmail(e.target.value); setErrores((x) => ({ ...x, email: undefined })); setError(null); setBloqueo(false); }} aria-invalid={!!errores.email} />
                          </ConIcono>
                          {errores.email ? <ErrorCampo texto={errores.email} /> : <p className="mt-1.5 text-[13.5px] text-white/60">Tu carta queda guardada con tu email. No lo compartimos con nadie.</p>}
                        </div>

                        <div className="flex flex-col items-start">
                          {!tratoAbierto && !trato ? (
                            <button type="button" className={enlaceOpcional} style={{ color: GOLD }} onClick={() => setTratoAbierto(true)}>
                              <Plus size={17} className="shrink-0 mt-[2px]" />
                              <span>Elegir cómo te hablamos <span className="text-white/55 font-normal">(opcional)</span></span>
                            </button>
                          ) : (
                            <div className="w-full">
                              <p className={etiquetaCampo}>¿Cómo querés que te hablemos? <span className="text-[13px] font-normal text-white/55">(opcional)</span></p>
                              <div className="flex gap-2">
                                {(["femenino", "masculino"] as const).map((t) => (
                                  <button key={t} type="button" onClick={() => setTrato(trato === t ? null : t)} disabled={!!fase}
                                    className={`flex-1 min-h-[48px] rounded-xl border text-[15px] transition-all ${trato === t ? "font-semibold text-[#180e00] border-[#fbe39a] bg-[linear-gradient(180deg,#f6d77e,#e9b94a)]" : "text-white/90 border-white/15 bg-white/[0.05]"}`}>
                                    {t === "femenino" ? "Femenino" : "Masculino"}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </section>

                    {/* ── 3. Total (sin pago) ── */}
                    <section aria-label="Total" className="pt-6 border-t border-white/10">
                      <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: GOLD }}>Tu tirada gratis incluye</p>
                      <ul className="mb-4 space-y-2 text-[14.5px] text-white/85">
                        {INCLUYE_GRATIS.map(({ Icon, t }) => <li key={t} className="flex items-center gap-1.5"><Icon size={15} className="shrink-0" style={{ color: GOLD }} />{t}</li>)}
                      </ul>

                      <div className="flex items-center justify-between gap-3 rounded-xl px-4 py-3.5" style={{ background: "rgba(240,197,90,0.08)", border: "1px solid rgba(240,197,90,0.38)" }}>
                        <div>
                          <p className="text-[16px] font-semibold text-white">Total a pagar</p>
                          <p className="text-[13px] text-white/65">Tirada gratis</p>
                        </div>
                        <p className="text-[26px] font-bold leading-none whitespace-nowrap" style={{ color: GOLD }}>Sin cargo</p>
                      </div>

                      <label className="mt-3 flex items-start gap-3 py-1 text-[14.5px] text-white/80 cursor-pointer leading-relaxed">
                        <input type="checkbox" checked={acepta} disabled={!!fase} aria-invalid={!!errores.acepta}
                          onChange={(e) => { setAcepta(e.target.checked); setErrores((x) => ({ ...x, acepta: undefined })); }}
                          className="mt-0.5 h-[22px] w-[22px] shrink-0 cursor-pointer accent-[#F0C55A]" />
                        <span>
                          Soy mayor de 18 y acepto los{" "}
                          <a href="/terminos-del-servicio" onClick={(e) => { e.preventDefault(); setDocLegal("terminos"); }} className="underline underline-offset-2 hover:text-[#F0C55A]">Términos</a>{" "}
                          y la{" "}
                          <a href="/politica-de-privacidad" onClick={(e) => { e.preventDefault(); setDocLegal("privacidad"); }} className="underline underline-offset-2 hover:text-[#F0C55A]">Privacidad</a>.
                        </span>
                      </label>
                      <ErrorCampo texto={errores.acepta} />

                      {/* Ofertas por email: aparte y sin marcar (consentimiento expreso). */}
                      <label className="mt-1 flex items-start gap-3 py-1 text-[14.5px] text-white/80 cursor-pointer leading-relaxed">
                        <input type="checkbox" checked={ofertas} disabled={!!fase} onChange={(e) => setOfertas(e.target.checked)}
                          className="mt-0.5 h-[22px] w-[22px] shrink-0 cursor-pointer accent-[#F0C55A]" />
                        <span>Quiero recibir por email novedades y descuentos de Tu Oráculo <span className="text-white/55">(opcional)</span>.</span>
                      </label>

                      {error && (
                        <div role="alert" className="mt-3 rounded-xl px-4 py-3 text-[14px] leading-snug text-amber-100 bg-amber-900/20 border border-amber-500/30">
                          {error}
                          {bloqueo && (
                            <a href={checkout} className="mt-2 flex items-center gap-1.5 font-semibold underline underline-offset-4" style={{ color: GOLD }}>
                              Seguir con tu tirada completa de 5 cartas <ArrowRight size={15} />
                            </a>
                          )}
                        </div>
                      )}

                      <button type="submit" disabled={!!fase} aria-busy={!!fase}
                        className="mt-4 relative overflow-hidden w-full rounded-xl px-4 py-3.5 min-h-[62px] text-[17px] leading-tight font-bold flex items-center justify-center gap-2 transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed"
                        style={{ background: CTA_GRADIENT, color: "#180e00", boxShadow: fase ? "0 6px 30px rgba(240,197,90,0.55)" : "0 8px 28px rgba(240,197,90,0.38)" }}>
                        {fase ? (
                          <>
                            {fase !== "listo" && <span aria-hidden="true" className="tg-brillo pointer-events-none absolute inset-0" style={{ background: "linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.45) 50%, transparent 70%)" }} />}
                            <span key={fase} className="tg-entra relative flex items-center gap-2 whitespace-nowrap text-[16px]">
                              {fase === "listo" ? <CheckCircle size={20} className="shrink-0" strokeWidth={2.5} /> : <Loader2 size={19} className="shrink-0 animate-spin" strokeWidth={2.5} />}
                              {FASES[fase]}
                            </span>
                          </>
                        ) : (
                          <span>Sacar mi carta gratis&nbsp;→</span>
                        )}
                      </button>

                      <p className="mt-3 text-center text-[13.5px] text-white/65">Sin cargo · No se te pide ningún dato de pago</p>

                      <div className="mt-4 rounded-xl px-3.5 py-3 flex items-start gap-2.5 text-[14px] leading-snug text-white/80" style={{ background: "rgba(255,255,255,0.035)", border: "1px solid rgba(255,255,255,0.08)" }}>
                        <ShieldCheck size={17} className="shrink-0 mt-[1px]" style={{ color: GOLD }} />
                        <span>Una carta gratis por persona. Si después querés profundizar, podés seguir con tu tirada completa de 5 cartas.</span>
                      </div>
                    </section>
                  </form>

                  <div className="md:hidden mt-5">{despues}</div>
                </div>

                <aside className="hidden md:block md:sticky md:top-6 space-y-4 md:mt-[138px]">
                  {resumenEscritorio}
                  {despues}
                </aside>
              </div>
            ) : (
              // ── Resultado: la carta, su texto y la tirada completa ──
              <div className="mx-auto max-w-[560px] pt-4 text-center">
                {tirada.previa && (
                  <p className="mb-5 rounded-xl px-4 py-3 text-[14.5px] leading-snug text-white/90" style={{ background: "rgba(16,10,32,0.9)", border: "1px solid rgba(240,197,90,0.35)" }}>
                    <Gift size={15} className="inline mr-1.5 -mt-0.5" style={{ color: GOLD }} />
                    Ya sacaste tu carta gratis. Esta es la tuya.
                  </p>
                )}

                <Mazo carta={tirada.carta} dadaVuelta={dadaVuelta} />

                {dadaVuelta && (
                  <div className="tg-entra mt-5" style={{ animationDelay: `${GIRO_MS - 300}ms` }}>
                    <p className="text-[12px] font-bold uppercase tracking-[0.22em]" style={{ color: GOLD, textShadow: SOMBRA_TEXTO }}>Tu carta</p>
                    <h2 className="mt-1" style={{ ...serifCrema, fontSize: "clamp(1.8rem, 8vw, 2.3rem)", lineHeight: 1.1, textShadow: SOMBRA_TEXTO }}>{tirada.carta.nombre}</h2>
                    {tirada.carta.invertida && <p className="mt-1 text-[15px] text-white/80" style={{ textShadow: SOMBRA_TEXTO }}>Salió invertida</p>}
                    <div className="mt-4 flex justify-center"><AmbientAudioControls /></div>
                  </div>
                )}

                {esperando && dadaVuelta && (
                  <div className="mt-8 rounded-2xl px-4 py-6" aria-live="polite" style={{ background: "rgba(16,10,32,0.85)" }}>
                    <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2" style={{ borderColor: "rgba(240,197,90,0.25)", borderTopColor: GOLD }} />
                    <p key={frase} className="tg-entra text-[19px] italic" style={{ fontFamily: SERIF }}>{FRASES[frase]}</p>
                  </div>
                )}

                {errorTexto && <p className="mt-8 rounded-lg bg-red-500/15 px-3 py-2 text-[15px] text-red-200">{errorTexto}</p>}

                {resultado?.texto && (
                  <div className="mt-8 text-left">
                    {!resultado.ok && (
                      <p className="mb-4 rounded-lg bg-red-500/15 px-3 py-2 text-[14px] text-red-200">Prueba: este texto NO pasó el control. Al publicar, acá iría un texto de respaldo.</p>
                    )}
                    <div className={`tg-entra ${PERGAMINO_CLASES}`} style={PERGAMINO_TARJETA}>
                      <h3 className="text-center" style={{ fontFamily: SERIF, fontWeight: 700, fontSize: "1.55rem", lineHeight: 1.15, color: TINTA }}>{resultado.texto.titulo}</h3>
                      <p className="mt-3 text-[16.5px] leading-[1.65]">{resultado.texto.mensaje}</p>
                    </div>

                    <div className="tg-entra mt-6 rounded-2xl px-5 py-4 text-center" style={{ background: "rgba(16,10,32,0.88)", border: "1px solid rgba(240,197,90,0.30)", animationDelay: ".5s" }}>
                      <p className="text-[18px] italic leading-snug text-white/95" style={{ fontFamily: SERIF }}>{resultado.texto.abierto}</p>
                    </div>

                    {/* Cierre comercial: la tirada completa de siempre → checkout actual */}
                    <PanelOscuro className="tg-entra mt-8 p-6" style={{ animationDelay: ".9s" } as CSSProperties}>
                      <p className="text-center text-[12px] font-bold uppercase tracking-[0.2em]" style={{ color: GOLD }}>{"✦" + TEXTO} Tu tirada puede ir mucho más allá</p>
                      <h3 className="mt-3 text-center" style={{ ...serifCrema, fontSize: "1.7rem", lineHeight: 1.12 }}>Una carta abre el camino. Cinco cuentan la historia completa.</h3>
                      <p className="mt-3 text-center text-[15.5px] leading-snug text-white/85">{tirada.carta.nombre} mostró tu momento actual. En tu tirada completa lo ves con todas sus partes.</p>
                      <ul className="mt-5 space-y-2.5 text-[15.5px] leading-snug">
                        {COMPLETA.map((x) => <li key={x} className="flex gap-2.5"><Check size={16} aria-hidden="true" className="shrink-0 mt-[3px]" style={{ color: GOLD }} /><span>{x}</span></li>)}
                      </ul>
                      <p className="mt-3 text-[14px] text-white/70">Te llega por WhatsApp en minutos.</p>

                      {precioUYU !== null && (
                        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl px-4 py-3.5" style={{ background: "rgba(240,197,90,0.08)", border: "1px solid rgba(240,197,90,0.38)" }}>
                          <div>
                            <p className="text-[16px] font-semibold text-white">Tirada completa</p>
                            <p className="text-[13px] text-white/65">Pago único · Sin suscripción</p>
                          </div>
                          <p className="text-[26px] font-bold leading-none whitespace-nowrap" style={{ color: GOLD }}>{precioTxt}</p>
                        </div>
                      )}
                      <div className="mt-4">{botonCompleta}</div>
                    </PanelOscuro>

                    {/* Así es la tirada completa: el mismo video y el mismo ejemplo de /tarot */}
                    <div className="tg-entra mt-8 rounded-2xl px-5 py-6 text-center" style={{ background: "rgba(12,7,24,0.86)", border: "1px solid rgba(240,197,90,0.32)", animationDelay: "1.1s" }}>
                      <p className="text-[12px] font-bold uppercase tracking-widest" style={{ color: GOLD }}>Así llega tu tirada completa</p>
                      <h3 className="mt-2" style={{ ...serifCrema, fontSize: "1.5rem", lineHeight: 1.15 }}>Mirá una tirada de ejemplo</h3>
                      <VideoDemoTarot movil className="mx-auto mt-5 w-[62%] max-w-[230px]" />
                      <Link href={"/tarot/ejemplo" as never} target="_blank" className="mt-5 inline-flex items-center gap-1.5 py-2.5 text-[15px] font-semibold underline underline-offset-4" style={{ color: GOLD }}>
                        Ver la tirada de ejemplo completa <ArrowRight size={15} />
                      </Link>
                      <p className="mt-1 text-[13px] text-white/55">Ejemplo de lectura · Paula es un personaje ficticio</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Qué es la tirada completa: el mismo bloque de /tarot/tirada-de-tarot */}
          {resultado?.texto && (
            <div className="relative">
              <BloqueExperienciaTarot />
              <div className="mx-auto max-w-[560px] px-4 pb-10">{botonCompleta}</div>
            </div>
          )}

          {resultado && resultado.intentos.length > 0 && (
            <div className="relative mx-auto mb-8 max-w-[560px] px-4">
              <div className="rounded-lg border border-white/10 bg-black/50 p-3 text-[12px] leading-relaxed text-white/60">
                <b>Prueba</b> · {(resultado.ms / 1000).toFixed(1)} s · {resultado.intentos.length === 1 ? "1.er intento" : `${resultado.intentos.length - 1} reescritura(s)`} · US${resultado.costo.toFixed(4)} · {resultado.modelo ?? "?"} · {resultado.version}
                {resultado.intentos.filter((i) => i.fallas.length || i.error).map((i, k) => <div key={k}>· {i.tipo}: {i.error ?? i.fallas.join(" | ")}</div>)}
              </div>
            </div>
          )}

          <div className="relative"><PieMarca minimo /></div>
        </TarotBackgroundStage>
      </div>

      <HojaLegal doc={docLegal} precioTexto={precioTxt || "el precio que ves en el checkout"} onCerrar={() => setDocLegal(null)} />
    </PaginaMarca>
  );
}

function ErrorCampo({ texto }: { texto?: string }) {
  if (!texto) return null;
  return <p role="alert" className="mt-1.5 text-[13.5px] text-red-300">{texto}</p>;
}

// ── La carta: dorso con "carta viva" que se da vuelta ───────────────────────
function Mazo({ carta, dadaVuelta }: { carta: Carta; dadaVuelta: boolean }) {
  const cara: CSSProperties = { position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", borderRadius: 10 };
  return (
    <div className="relative mx-auto w-[190px]">
      <div className={`relative rounded-[10px] ${!dadaVuelta ? "carta-viva" : ""}`} style={{ perspective: 1000, transformStyle: "preserve-3d" }}>
        <div className="relative w-full motion-reduce:!transition-none"
          style={{ aspectRatio: "2 / 3", transformStyle: "preserve-3d", transition: `transform ${GIRO_MS}ms cubic-bezier(.25,.6,.25,1)`, transform: dadaVuelta ? "rotateY(180deg)" : "rotateY(0deg)" }}>
          <div aria-hidden="true" style={{ ...cara, background: DORSO, border: "2px solid rgba(240,197,90,0.75)", boxShadow: "0 14px 34px rgba(0,0,0,0.55), 0 0 26px rgba(240,197,90,0.18)" }} />
          <div style={{ ...cara, transform: "rotateY(180deg)", padding: 4, background: MARCO_DORADO, boxShadow: "0 14px 34px rgba(0,0,0,0.55), 0 0 30px rgba(240,197,90,0.35)" }}>
            {carta.imagenUrl ? (
              <ImgCarta src={carta.imagenUrl} ancho={384} alt={carta.nombre} className={carta.invertida ? "rotate-180" : ""}
                style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", borderRadius: 7 }} />
            ) : (
              <div className="flex h-full w-full items-center justify-center px-2 text-center text-[14px]" style={{ background: "#0c0718", color: "#c9c2dd", borderRadius: 7 }}>{carta.nombre}</div>
            )}
          </div>
        </div>
        {!dadaVuelta && <span aria-hidden="true" className="carta-viva-brillo" />}
      </div>
    </div>
  );
}
