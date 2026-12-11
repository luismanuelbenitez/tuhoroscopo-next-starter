"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FichaAstral } from "@/lib/astro/analisis";
import type { ResultadoGratisIA } from "@/lib/astro/resultadoGratis";
import type { TextoGratis } from "@/lib/astro/generarGratis";
import { NOMBRE_PUNTO, NOMBRE_SIGNO, GLIFO_SIGNO, type Signo } from "@/lib/astro/zodiaco";
import { RuedaCarta, type AspectoRueda, type PosicionRueda } from "./RuedaCarta";

// Vista previa de la carta astral (2026-12-10), móvil primero.
// 1) formulario · 2) al instante: rueda, Sol/Luna/Ascendente, lo dominante y el adelanto
// 3) mientras la IA escribe: frases que cambian · 4) los párrafos · 5) la oferta (sin cobro).

const FUENTE_LUGARES = "Lugares: GeoNames (geonames.org), CC BY 4.0";
const TEXTO = "︎";

interface Lugar { etiqueta: string; latitud: number; longitud: number; zona: string }
type Trato = "femenino" | "masculino" | null;
interface Calculo {
  ficha: FichaAstral;
  rueda: { posiciones: PosicionRueda[]; casas: number[] | null; aspectos: AspectoRueda[] };
  avisos: { horaAmbigua: boolean; horaInexistente: boolean };
}

const ELEMENTO_NOMBRE = { fuego: "Fuego", tierra: "Tierra", aire: "Aire", agua: "Agua" } as const;
const signo = (s: Signo) => NOMBRE_SIGNO[s];

export function CartaAstralPrueba() {
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [sinHora, setSinHora] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [sugerencias, setSugerencias] = useState<Lugar[]>([]);
  const [trato, setTrato] = useState<Trato>(null);
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [calculo, setCalculo] = useState<Calculo | null>(null);
  const [texto, setTexto] = useState<TextoGratis | null>(null);
  const [errorTexto, setErrorTexto] = useState<string | null>(null);
  const [esperando, setEsperando] = useState(false);
  const arriba = useRef<HTMLDivElement>(null);

  // Buscador de lugares
  useEffect(() => {
    if (lugar && consulta === lugar.etiqueta) return;
    const q = consulta.trim();
    if (q.length < 2) { setSugerencias([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/carta-astral/lugares?q=${encodeURIComponent(q)}`).then((x) => x.json()).catch(() => null);
      setSugerencias(r?.lugares ?? []);
    }, 220);
    return () => clearTimeout(t);
  }, [consulta, lugar]);

  async function verCarta(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!fecha) return setError("Poné tu fecha de nacimiento.");
    if (!sinHora && !hora) return setError("Poné tu hora de nacimiento, o marcá que no la sabés.");
    if (!lugar) return setError("Elegí tu lugar de nacimiento de la lista.");
    if (!acepta) return setError("Para calcular tu carta necesitamos que aceptes el uso de tus datos.");

    const cuerpo = { fecha, hora: sinHora ? null : hora, latitud: lugar.latitud, longitud: lugar.longitud, zona: lugar.zona, trato };
    const r = await fetch("/api/admin/carta-astral/calcular", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) })
      .then((x) => x.json()).catch(() => null);
    if (!r?.ok) return setError(r?.error ?? "No pudimos calcular la carta. Probá de nuevo.");

    setTexto(null);
    setErrorTexto(null);
    setCalculo(r);
    setEsperando(true);
    requestAnimationFrame(() => arriba.current?.scrollIntoView({ behavior: "smooth" }));

    const t = await fetch("/api/admin/carta-astral/texto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) })
      .then((x) => x.json()).catch(() => null);
    setEsperando(false);
    if (!t?.ok) setErrorTexto(t?.error ?? "No se pudo generar el texto.");
    else setTexto(t.texto);
  }

  function otraCarta() {
    setCalculo(null);
    setTexto(null);
    setErrorTexto(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div ref={arriba} className="min-h-screen bg-[radial-gradient(ellipse_at_top,#2a1f4a_0%,#120e26_45%,#09071a_100%)] text-[#efe6d2]">
      <style>{`
        @keyframes entra { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        @keyframes gira { from { opacity: 0; transform: rotate(-25deg) scale(.92) } to { opacity: 1; transform: none } }
        .entra { animation: entra .6s ease both }
        .rueda-entra { animation: gira 1.1s cubic-bezier(.2,.7,.2,1) both }
      `}</style>

      <div className="mx-auto max-w-[480px] px-5 pb-16 pt-6">
        <div className="mb-5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[13px] text-amber-100">
          Vista previa interna. No está en el sitio. Cada carta usa IA (≈ US$0,015).
        </div>

        {!calculo ? (
          <Formulario
            {...{ fecha, setFecha, hora, setHora, sinHora, setSinHora, consulta, setConsulta, lugar, setLugar, sugerencias, setSugerencias, trato, setTrato, acepta, setAcepta, error }}
            onSubmit={verCarta}
          />
        ) : (
          <Resultado calculo={calculo} texto={texto} esperando={esperando} errorTexto={errorTexto} lugar={lugar} onOtra={otraCarta} />
        )}

        <p className="mt-10 text-center text-[12px] text-[#efe6d2]/55">{FUENTE_LUGARES}</p>
      </div>
    </div>
  );
}

// ── Formulario ──────────────────────────────────────────────────────────────
function Formulario(p: {
  fecha: string; setFecha: (v: string) => void;
  hora: string; setHora: (v: string) => void;
  sinHora: boolean; setSinHora: (v: boolean) => void;
  consulta: string; setConsulta: (v: string) => void;
  lugar: Lugar | null; setLugar: (v: Lugar | null) => void;
  sugerencias: Lugar[]; setSugerencias: (v: Lugar[]) => void;
  trato: Trato; setTrato: (v: Trato) => void;
  acepta: boolean; setAcepta: (v: boolean) => void;
  error: string | null;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const campo = "w-full rounded-xl border border-[#d9b56a]/35 bg-[#0d0b1f]/80 px-4 py-3 text-[16px] text-[#efe6d2] outline-none focus:border-[#f3d27a]";
  const etiqueta = "mb-1.5 block text-[15px] font-medium text-[#efe6d2]";

  return (
    <form onSubmit={p.onSubmit} className="entra">
      <h1 className="font-serif text-[28px] leading-tight text-[#f3d27a]">Tu carta astral</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-[#efe6d2]/85">
        Con tu fecha, hora y lugar de nacimiento calculamos dónde estaban el Sol, la Luna y los planetas, y qué dice eso de vos.
      </p>

      <div className="mt-7 space-y-5">
        <div>
          <label className={etiqueta} htmlFor="fecha">Fecha de nacimiento</label>
          <input id="fecha" type="date" className={campo} value={p.fecha} max={new Date().toISOString().slice(0, 10)} min="1900-01-01" onChange={(e) => p.setFecha(e.target.value)} />
        </div>

        <div>
          <label className={etiqueta} htmlFor="hora">Hora de nacimiento</label>
          <input id="hora" type="time" className={`${campo} disabled:opacity-40`} value={p.hora} disabled={p.sinHora} onChange={(e) => p.setHora(e.target.value)} />
          <label className="mt-2 flex items-center gap-2 text-[15px] text-[#efe6d2]/85">
            <input type="checkbox" className="h-5 w-5 accent-[#d9b56a]" checked={p.sinHora} onChange={(e) => p.setSinHora(e.target.checked)} />
            No sé mi hora
          </label>
          {p.sinHora && <p className="mt-1 text-[14px] text-[#efe6d2]/70">Sin la hora calculamos igual tu Sol, tu Luna y tus planetas, pero no el Ascendente ni las casas.</p>}
        </div>

        <div className="relative">
          <label className={etiqueta} htmlFor="lugar">Lugar de nacimiento</label>
          <input
            id="lugar" className={campo} autoComplete="off" placeholder="Ciudad o pueblo"
            value={p.consulta}
            onChange={(e) => { p.setConsulta(e.target.value); p.setLugar(null); }}
          />
          {p.sugerencias.length > 0 && !p.lugar && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-[#d9b56a]/35 bg-[#151130] shadow-xl">
              {p.sugerencias.map((s) => (
                <li key={`${s.etiqueta}${s.latitud}`}>
                  <button type="button" className="w-full px-4 py-3 text-left text-[15px] hover:bg-[#d9b56a]/15"
                    onClick={() => { p.setLugar(s); p.setConsulta(s.etiqueta); p.setSugerencias([]); }}>
                    {s.etiqueta}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <span className={etiqueta}>¿Cómo querés que te hablemos? <span className="font-normal text-[#efe6d2]/60">(opcional)</span></span>
          <div className="flex gap-2">
            {(["femenino", "masculino"] as const).map((t) => (
              <button key={t} type="button" onClick={() => p.setTrato(p.trato === t ? null : t)}
                className={`flex-1 rounded-xl border px-4 py-3 text-[15px] transition ${p.trato === t ? "border-[#f3d27a] bg-[#f3d27a]/15 text-[#f3d27a]" : "border-[#d9b56a]/35 text-[#efe6d2]/85"}`}>
                {t === "femenino" ? "Femenino" : "Masculino"}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-3 text-[14px] leading-snug text-[#efe6d2]/85">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#d9b56a]" checked={p.acepta} onChange={(e) => p.setAcepta(e.target.checked)} />
          <span>Acepto que usen mis datos de nacimiento para calcular mi carta, según la <a href="/politica-de-privacidad" target="_blank" className="underline">política de privacidad</a>.</span>
        </label>

        {p.error && <p className="rounded-lg bg-red-500/15 px-3 py-2 text-[15px] text-red-200">{p.error}</p>}

        <button type="submit" className="w-full rounded-xl bg-[#f3d27a] px-5 py-4 text-[17px] font-semibold text-[#1a1430] active:scale-[.99]">
          Ver mi carta
        </button>
      </div>
    </form>
  );
}

// ── Resultado ───────────────────────────────────────────────────────────────
function Resultado({ calculo, texto, esperando, errorTexto, lugar, onOtra }: {
  calculo: Calculo; texto: TextoGratis | null; esperando: boolean; errorTexto: string | null; lugar: Lugar | null; onOtra: () => void;
}) {
  const f = calculo.ficha;
  const luna = f.pilares.luna.incierta ? f.pilares.luna.incierta.map(signo).join(" o ") : signo(f.pilares.luna.signo);
  const asc = f.pilares.ascendente ? signo(f.pilares.ascendente.signo) : null;

  const frases = useMemo(() => [
    `Interpretando tu Sol en ${signo(f.pilares.sol.signo)}…`,
    `Leyendo tu Luna en ${luna}…`,
    asc ? `Mirando tu Ascendente en ${asc}…` : `Cruzando tu Sol con tu Luna…`,
    `Viendo cómo pesa el ${ELEMENTO_NOMBRE[f.elementoDominante].toLowerCase()} en tu carta…`,
    `Buscando lo que hace única tu carta…`,
  ], [f, luna, asc]);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!esperando) return;
    setN(0);
    const t = setInterval(() => setN((x) => Math.min(x + 1, frases.length - 1)), 2300);
    return () => clearInterval(t);
  }, [esperando, frases.length]);

  const r: ResultadoGratisIA | null = texto?.resultado ?? null;
  const planetaDominante = f.dominantes[0] ? NOMBRE_PUNTO[f.dominantes[0]] : null;

  return (
    <div>
      <div className="entra text-center">
        <p className="text-[14px] uppercase tracking-[.18em] text-[#d9b56a]">Tu carta natal</p>
        {lugar && <p className="mt-1 text-[14px] text-[#efe6d2]/65">{lugar.etiqueta}</p>}
      </div>

      <div className="mt-4">
        <RuedaCarta {...calculo.rueda} />
      </div>

      {(calculo.avisos.horaAmbigua || calculo.avisos.horaInexistente) && (
        <p className="mt-3 text-center text-[13px] text-amber-200/80">Esa hora cae en un cambio de horario; usamos la más probable.</p>
      )}

      {/* Los tres pilares */}
      <div className="mt-6 grid grid-cols-3 gap-2">
        <Pilar titulo="Sol" sub="tu esencia" signo={f.pilares.sol.signo} />
        <Pilar titulo="Luna" sub="tus emociones" signo={f.pilares.luna.signo} texto={f.pilares.luna.incierta ? luna : undefined} demora={0.12} />
        {f.pilares.ascendente
          ? <Pilar titulo="Ascendente" sub="cómo te ven" signo={f.pilares.ascendente.signo} demora={0.24} />
          : <div className="entra rounded-xl border border-dashed border-[#d9b56a]/30 p-3 text-center text-[13px] leading-snug text-[#efe6d2]/60" style={{ animationDelay: ".24s" }}>Ascendente: necesita tu hora</div>}
      </div>

      {/* Lo dominante */}
      <div className="entra mt-4 rounded-xl border border-[#d9b56a]/25 bg-[#0d0b1f]/60 px-4 py-3 text-[15px] leading-relaxed" style={{ animationDelay: ".35s" }}>
        Lo que más pesa en tu carta: el elemento <b className="text-[#f3d27a]">{ELEMENTO_NOMBRE[f.elementoDominante]}</b>
        {planetaDominante && <> y el planeta <b className="text-[#f3d27a]">{planetaDominante}</b></>}.
      </div>

      {/* Texto: espera o párrafos */}
      <div className="mt-8">
        {esperando && (
          <div className="py-6 text-center" aria-live="polite">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[#d9b56a]/25 border-t-[#f3d27a]" />
            <p key={n} className="entra font-serif text-[18px] italic text-[#efe6d2]/90">{frases[n]}</p>
          </div>
        )}

        {errorTexto && <p className="rounded-lg bg-red-500/15 px-3 py-2 text-[15px] text-red-200">{errorTexto}</p>}

        {r && (
          <article className="space-y-6">
            {!texto?.ok && (
              <p className="rounded-lg bg-red-500/15 px-3 py-2 text-[14px] text-red-200">
                Este texto NO pasó el control: a una clienta no se le mostraría. Lo dejamos a la vista solo para revisarlo.
              </p>
            )}
            <p className="entra font-serif text-[20px] leading-snug text-[#f3d27a]">{r.apertura}</p>
            <Parrafo titulo={`Tu Sol en ${signo(f.pilares.sol.signo)}`} texto={r.sol} demora={0.1} />
            <Parrafo titulo={`Tu Luna en ${luna}`} texto={r.luna} demora={0.25} />
            {r.ascendente && asc && <Parrafo titulo={`Tu Ascendente en ${asc}`} texto={r.ascendente} demora={0.4} />}
            <Parrafo titulo="Cómo se combinan" texto={r.combinacion} demora={0.55} />
            <Parrafo titulo="Lo que más se nota de vos" texto={r.rasgo} demora={0.7} />
          </article>
        )}
      </div>

      {/* Adelanto + oferta (sin cobro todavía) */}
      {(r || errorTexto) && (
        <div className="entra mt-10 rounded-2xl border border-[#f3d27a]/45 bg-gradient-to-b from-[#2a1f4a] to-[#151130] p-5" style={{ animationDelay: ".9s" }}>
          {f.adelanto && (
            <>
              <p className="text-[13px] uppercase tracking-[.16em] text-[#d9b56a]">Tu carta tiene algo más</p>
              <p className="mt-2 font-serif text-[19px] leading-snug text-[#efe6d2]">{f.adelanto.texto}</p>
              <p className="mt-2 text-[15px] text-[#efe6d2]/75">Lo que eso significa para vos lo explica tu carta completa.</p>
            </>
          )}
          <button type="button" disabled className="mt-5 w-full rounded-xl bg-[#f3d27a]/70 px-5 py-4 text-[17px] font-semibold text-[#1a1430]">
            Quiero mi carta completa
          </button>
          <p className="mt-2 text-center text-[13px] text-[#efe6d2]/55">Botón de prueba: todavía no cobra ni lleva a ningún lado.</p>
        </div>
      )}

      {/* Datos del laboratorio (solo Admin) */}
      {texto && (
        <div className="mt-8 rounded-lg border border-white/10 bg-black/30 p-3 text-[12px] leading-relaxed text-[#efe6d2]/70">
          <b>Laboratorio</b> · {(texto.ms / 1000).toFixed(1)} s · {texto.intentos.length === 1 ? "pasó al primer intento" : `${texto.intentos.length - 1} reescritura(s)`} ·
          US${texto.costo.toFixed(4)} · {texto.modelo ?? "?"} · {texto.version}
          {texto.intentos.filter((i) => i.fallas.length || i.error).map((i, k) => (
            <div key={k} className="mt-1">· {i.tipo}: {i.error ?? i.fallas.join(" | ")}</div>
          ))}
        </div>
      )}

      <button type="button" onClick={onOtra} className="mt-6 w-full rounded-xl border border-[#d9b56a]/40 px-5 py-3 text-[15px] text-[#efe6d2]/85">
        Probar con otros datos
      </button>
    </div>
  );
}

function Pilar({ titulo, sub, signo: s, texto, demora = 0 }: { titulo: string; sub: string; signo: Signo; texto?: string; demora?: number }) {
  return (
    <div className="entra rounded-xl border border-[#d9b56a]/35 bg-[#0d0b1f]/70 px-2 py-3 text-center" style={{ animationDelay: `${demora}s` }}>
      <div className="text-[26px] leading-none text-[#f3d27a]">{GLIFO_SIGNO[s] + TEXTO}</div>
      <div className="mt-1.5 text-[12px] uppercase tracking-wider text-[#d9b56a]">{titulo}</div>
      <div className="text-[15px] font-semibold leading-tight">{texto ?? NOMBRE_SIGNO[s]}</div>
      <div className="mt-0.5 text-[12px] text-[#efe6d2]/60">{sub}</div>
    </div>
  );
}

function Parrafo({ titulo, texto, demora }: { titulo: string; texto: string; demora: number }) {
  return (
    <section className="entra" style={{ animationDelay: `${demora}s` }}>
      <h2 className="mb-1.5 text-[13px] uppercase tracking-[.16em] text-[#d9b56a]">{titulo}</h2>
      <p className="text-[16px] leading-[1.65] text-[#efe6d2]/90">{texto}</p>
    </section>
  );
}
