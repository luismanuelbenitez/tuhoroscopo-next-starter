"use client";

import { useCallback, useEffect, useState } from "react";

// Admin → Carta astral → Cartas pagas (2026-12-11).
// Lista + acciones (abrir, copiar link, link nuevo, PDF, borrar prueba) y un
// formulario para crear una carta (usa IA ≈ US$0,09). No envía nada a nadie.

interface Fila {
  id: string;
  created_at: string;
  tipo_orden: "venta" | "cortesia" | "prueba";
  estado: string;
  es_prueba: boolean;
  nombre: string;
  email: string | null;
  fecha_nacimiento: string;
  hora_nacimiento: string | null;
  lugar_nombre: string | null;
  carta_accesos_web: { estado: string; expira_at: string; aperturas: number; ultima_apertura_at: string | null } | null;
  carta_lecturas: { version: string; costo_usd: number | null; avisos: string[] }[];
  carta_pdfs: { estado: string; created_at: string; bytes: number | null; paginas: number | null; ms: number | null; error: string | null }[];
}
interface Lugar { etiqueta: string; latitud: number; longitud: number; zona: string }

const fecha = (iso: string) => new Date(iso).toLocaleString("es-UY", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
const TIPO = { venta: "Venta", cortesia: "Cortesía", prueba: "Prueba" } as const;

export function CartasPagas() {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const r = await fetch("/api/admin/carta-astral/cartas", { cache: "no-store" }).then((x) => x.json()).catch(() => null);
    if (!r?.ok) setError(r?.error ?? "No se pudo leer la lista.");
    else { setError(null); setFilas(r.cartas); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  async function accion(id: string, a: "link" | "rotar" | "pdf" | "borrar", abrir = false) {
    if (a === "rotar" && !confirm("Esto emite un link NUEVO y el anterior deja de abrir. ¿Seguir?")) return;
    if (a === "borrar" && !confirm("¿Borrar esta carta de prueba (y su PDF)?")) return;
    const ventana = abrir ? window.open("about:blank", "_blank") : null;
    setOcupado(id + a);
    const r = await fetch("/api/admin/carta-astral/cartas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: a, id }) })
      .then((x) => x.json()).catch(() => null);
    setOcupado(null);
    if (!r?.ok) { ventana?.close(); setAviso(r?.error ?? "No se pudo."); return; }
    if (r.ruta) {
      const url = `${window.location.origin}${r.ruta}`;
      if (ventana) ventana.location.href = url;
      else {
        try { await navigator.clipboard.writeText(url); setAviso("Link copiado: " + url); }
        catch { setAviso(url); }
      }
    }
    if (a === "pdf") setAviso(`PDF listo: ${r.paginas} páginas, ${Math.round((r.bytes ?? 0) / 1024)} KB, ${(r.ms / 1000).toFixed(1)} s.`);
    cargar();
  }

  return (
    <div className="min-h-screen bg-[#120e26] text-[#efe6d2]">
      <div className="mx-auto max-w-[1100px] px-5 pb-16 pt-5">
        <h1 className="font-serif text-[28px] text-[#f2d083]">Cartas astrales pagas</h1>
        <p className="mt-1 max-w-[720px] text-[14px] text-[#efe6d2]/70">
          Se guardan en tablas propias (carta_*), separadas de tarot. El link de cada carta vence a los 30 días y el PDF se arma
          a partir de la misma página. Nada se envía desde acá: el link lo copiás vos.
        </p>

        {aviso && <div className="mt-4 break-all rounded-lg border border-[#d9b45f]/40 bg-[#d9b45f]/10 px-3 py-2 text-[14px]">{aviso}</div>}
        {error && <div className="mt-4 rounded-lg border border-red-400/40 bg-red-400/10 px-3 py-2 text-[14px]">{error}</div>}

        <div className="mt-6 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[860px] text-[14px]">
            <thead className="bg-white/5 text-left text-[13px] text-[#efe6d2]/70">
              <tr><th className="p-3">Creada</th><th className="p-3">Nombre</th><th className="p-3">Tipo</th><th className="p-3">Nacimiento</th><th className="p-3">Link</th><th className="p-3">PDF</th><th className="p-3">Acciones</th></tr>
            </thead>
            <tbody>
              {filas === null && <tr><td className="p-4 text-[#efe6d2]/60" colSpan={7}>Cargando…</td></tr>}
              {filas?.length === 0 && <tr><td className="p-4 text-[#efe6d2]/60" colSpan={7}>Todavía no hay cartas.</td></tr>}
              {filas?.map((f) => {
                const acc = f.carta_accesos_web;
                const pdf = f.carta_pdfs[0];
                const vencido = acc ? new Date(acc.expira_at) < new Date() : false;
                return (
                  <tr key={f.id} className="border-t border-white/10 align-top">
                    <td className="p-3 whitespace-nowrap">{fecha(f.created_at)}</td>
                    <td className="p-3">
                      <div className="font-medium">{f.nombre}</div>
                      {f.email && <div className="text-[12px] text-[#efe6d2]/60">{f.email}</div>}
                    </td>
                    <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-[12px] ${f.es_prueba ? "bg-sky-400/15 text-sky-200" : "bg-emerald-400/15 text-emerald-200"}`}>{TIPO[f.tipo_orden]}</span></td>
                    <td className="p-3 whitespace-nowrap">{f.fecha_nacimiento}{f.hora_nacimiento ? ` ${f.hora_nacimiento}` : " (sin hora)"}<div className="text-[12px] text-[#efe6d2]/60">{f.lugar_nombre}</div></td>
                    <td className="p-3 whitespace-nowrap">
                      {acc ? (
                        <>
                          <div>{vencido ? <span className="text-red-300">Vencido</span> : `Vence ${new Date(acc.expira_at).toLocaleDateString("es-UY")}`}</div>
                          <div className="text-[12px] text-[#efe6d2]/60">{acc.aperturas} {acc.aperturas === 1 ? "apertura" : "aperturas"}</div>
                        </>
                      ) : "—"}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {pdf ? (
                        pdf.estado === "listo" ? <><div>Listo · {pdf.paginas} pág.</div><div className="text-[12px] text-[#efe6d2]/60">{Math.round((pdf.bytes ?? 0) / 1024)} KB · {((pdf.ms ?? 0) / 1000).toFixed(0)} s</div></>
                          : pdf.estado === "generando" ? "Armándose…" : <span className="text-red-300" title={pdf.error ?? ""}>Error</span>
                      ) : "—"}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Boton onClick={() => accion(f.id, "link", true)} ocupado={ocupado === f.id + "link"}>Abrir</Boton>
                        <Boton onClick={() => accion(f.id, "link")}>Copiar link</Boton>
                        <Boton onClick={() => accion(f.id, "pdf")} ocupado={ocupado === f.id + "pdf"}>{pdf?.estado === "listo" ? "Rearmar PDF" : "Armar PDF"}</Boton>
                        <Boton onClick={() => accion(f.id, "rotar")} ocupado={ocupado === f.id + "rotar"}>Link nuevo</Boton>
                        {f.es_prueba && <Boton onClick={() => accion(f.id, "borrar")} ocupado={ocupado === f.id + "borrar"} peligro>Borrar</Boton>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <CrearCarta onCreada={(ruta) => { setAviso(`Carta creada. El PDF se está armando. Link: ${window.location.origin}${ruta}`); cargar(); }} />
      </div>
    </div>
  );
}

function Boton({ children, onClick, ocupado = false, peligro = false }: { children: React.ReactNode; onClick: () => void; ocupado?: boolean; peligro?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={ocupado}
      className={`rounded-md px-2.5 py-1.5 text-[13px] ${peligro ? "bg-red-500/15 text-red-200 hover:bg-red-500/25" : "bg-white/8 bg-white/10 hover:bg-white/20"} disabled:opacity-50`}>
      {ocupado ? "…" : children}
    </button>
  );
}

function CrearCarta({ onCreada }: { onCreada: (ruta: string) => void }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [tipo, setTipo] = useState<"prueba" | "cortesia">("prueba");
  const [trato, setTrato] = useState<"" | "femenino" | "masculino">("");
  const [fechaN, setFechaN] = useState("");
  const [hora, setHora] = useState("");
  const [consulta, setConsulta] = useState("");
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [sugerencias, setSugerencias] = useState<Lugar[]>([]);
  const [estado, setEstado] = useState<"" | "creando">("");
  const [error, setError] = useState<string | null>(null);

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

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nombre.trim() || !fechaN || !lugar) return setError("Completá nombre, fecha y lugar (elegido de la lista).");
    if (!confirm("Crear la carta usa IA (≈ US$0,09) y tarda cerca de 1 minuto. ¿Seguir?")) return;
    setEstado("creando");
    const r = await fetch("/api/admin/carta-astral/cartas", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accion: "crear", nombre, email, tipo, trato: trato || null, fecha: fechaN, hora: hora || null,
        latitud: lugar.latitud, longitud: lugar.longitud, zona: lugar.zona, lugarNombre: lugar.etiqueta,
      }),
    }).then((x) => x.json()).catch(() => null);
    setEstado("");
    if (!r?.ok) return setError(r?.error ?? "No se pudo crear.");
    onCreada(r.ruta);
    setNombre(""); setEmail(""); setFechaN(""); setHora(""); setConsulta(""); setLugar(null);
  }

  const campo = "w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-[16px] text-[#efe6d2] outline-none focus:border-[#d9b45f]";
  return (
    <form onSubmit={enviar} className="mt-10 max-w-[720px] rounded-xl border border-white/10 bg-white/[.03] p-5">
      <h2 className="font-serif text-[22px] text-[#f2d083]">Crear una carta</h2>
      <p className="mt-1 text-[13px] text-[#efe6d2]/65">De prueba o de cortesía. Genera el texto completo con IA (≈ US$0,09), guarda la carta, crea el link y arma el PDF.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-[13px]">Nombre<input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} /></label>
        <label className="text-[13px]">Email (opcional, no se envía nada)<input className={campo} value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" /></label>
        <label className="text-[13px]">Fecha de nacimiento<input type="date" className={campo} value={fechaN} onChange={(e) => setFechaN(e.target.value)} /></label>
        <label className="text-[13px]">Hora (vacía si no la sabe)<input type="time" className={campo} value={hora} onChange={(e) => setHora(e.target.value)} /></label>
        <label className="relative text-[13px] sm:col-span-2">Lugar de nacimiento
          <input className={campo} value={consulta} onChange={(e) => { setConsulta(e.target.value); setLugar(null); }} placeholder="Escribí la ciudad" />
          {sugerencias.length > 0 && !lugar && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-white/15 bg-[#1b1435]">
              {sugerencias.map((l) => (
                <li key={l.etiqueta}><button type="button" className="w-full px-3 py-2 text-left text-[14px] hover:bg-white/10" onClick={() => { setLugar(l); setConsulta(l.etiqueta); setSugerencias([]); }}>{l.etiqueta}</button></li>
              ))}
            </ul>
          )}
        </label>
        <label className="text-[13px]">¿Cómo le hablamos?
          <select className={campo} value={trato} onChange={(e) => setTrato(e.target.value as typeof trato)}>
            <option value="">Neutro</option><option value="femenino">Femenino</option><option value="masculino">Masculino</option>
          </select>
        </label>
        <label className="text-[13px]">Tipo
          <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
            <option value="prueba">Prueba (se puede borrar)</option><option value="cortesia">Cortesía</option>
          </select>
        </label>
      </div>
      {error && <p className="mt-3 text-[14px] text-red-300">{error}</p>}
      <button disabled={estado === "creando"} className="mt-4 rounded-full bg-[#d9b45f] px-5 py-2.5 font-medium text-[#1b1233] disabled:opacity-60">
        {estado === "creando" ? "Creando… (cerca de 1 minuto)" : "Crear carta"}
      </button>
    </form>
  );
}
