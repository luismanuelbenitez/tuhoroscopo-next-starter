"use client";
import { useCallback, useEffect, useState } from "react";
import { Gift, RefreshCw, ShieldCheck, Workflow, DollarSign, Database, ExternalLink } from "lucide-react";
import { TarotAdminShell } from "@/components/admin/TarotAdminShell";

// Admin → Tirada gratis (2026-12-10, Manuel): reglas, cómo se arma, costo y
// datos de /tirada-tarot-gratis. Solo lectura.

interface Datos {
  entorno: string;
  entornoActual: string;
  config: {
    habilitadaAca: boolean; publicaEnProduccion: boolean; maxPorIpDia: number; maxTotalDia: number; maxTotalDiaDesdeVercel: boolean;
    cookie: string; modelo: string; version: string; precio: { entrada: number; salida: number };
    limites: Record<string, readonly [number, number]>;
  };
  resumen: {
    total: number; ultimas24h: number; emails: number; aceptanMarketing: number; textoOk: number; conTexto: number;
    costoTotal: number; costoPromedio: number | null; compraron: number;
  };
  porEntorno: Record<string, number>;
  dias: { dia: string; cartas: number; costo: number }[];
  temas: Record<string, number>;
  recientes: {
    id: string; creado: string; tema: string; trato: string | null; carta: string; invertida: boolean; email: string | null;
    marketing: boolean; textoOk: boolean | null; costo: number | null; compro: { fecha: string; monto: number | null } | null;
  }[];
}

const usd = (n: number | null | undefined, dec = 3) => (n == null ? "—" : `US$ ${n.toFixed(dec)}`);
const fecha = (iso: string) => new Date(iso).toLocaleString("es-UY", { timeZone: "America/Montevideo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "—");
const ENTORNOS = [
  { v: "production", l: "Producción (real)" },
  { v: "preview", l: "Vista previa (pruebas)" },
  { v: "local", l: "Local (pruebas)" },
];

function Tarjeta({ titulo, icono, children }: { titulo: string; icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-800 bg-gray-900/60 p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">{icono} {titulo}</h2>
      {children}
    </section>
  );
}
function Dato({ label, valor, nota }: { label: string; valor: string | number; nota?: string }) {
  return (
    <div className="rounded border border-gray-800 bg-gray-950/60 px-3 py-2">
      <div className="text-[11px] text-gray-500">{label}</div>
      <div className="text-lg font-semibold text-white">{valor}</div>
      {nota && <div className="text-[11px] text-gray-500">{nota}</div>}
    </div>
  );
}

export default function TiradaGratisAdmin() {
  const [ent, setEnt] = useState("production");
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    const r = await fetch(`/api/admin/tarot/tirada-gratis?entorno=${ent}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
    if (r?.ok) { setD(r); setError(null); } else setError(r?.detalle ?? r?.motivo ?? "No se pudieron cargar los datos.");
    setCargando(false);
  }, [ent]);
  useEffect(() => { cargar(); }, [cargar]);

  const c = d?.config;
  const r = d?.resumen;
  const maxDia = Math.max(1, ...(d?.dias.map((x) => x.cartas) ?? [1]));

  return (
    <TarotAdminShell>
      <div className="p-4 sm:p-6 max-w-6xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-white"><Gift size={18} className="text-amber-400" /> Tirada gratis</h1>
            <p className="text-xs text-gray-500">
              Página /tirada-tarot-gratis: 1 carta gratis a cambio del email. Pipeline propio; no toca el de la lectura paga.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select value={ent} onChange={(e) => setEnt(e.target.value)} className="rounded border border-gray-700 bg-gray-900 px-2 py-1.5 text-xs text-gray-200">
              {ENTORNOS.map((x) => <option key={x.v} value={x.v}>{x.l}{d ? ` · ${d.porEntorno[x.v] ?? 0}` : ""}</option>)}
            </select>
            <button onClick={cargar} className="rounded border border-gray-700 p-1.5 text-gray-300 hover:bg-gray-800" title="Actualizar">
              <RefreshCw size={14} className={cargando ? "animate-spin" : ""} />
            </button>
            <a href="/tirada-tarot-gratis" target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded border border-gray-700 px-2 py-1.5 text-xs text-gray-300 hover:bg-gray-800">
              Abrir página <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {error && <div className="rounded border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</div>}

        {c && (
          <div className={`rounded border px-3 py-2 text-sm ${c.publicaEnProduccion ? "border-emerald-800 bg-emerald-950/30 text-emerald-200" : "border-amber-800 bg-amber-950/30 text-amber-200"}`}>
            {c.publicaEnProduccion
              ? "Pública en producción (TIRADA_GRATIS_PUBLICA=1 en Vercel)."
              : "Apagada en producción: la página da 404 en tuoraculo.uy. Solo funciona en local y en las vistas previas de la rama. Para prenderla: TIRADA_GRATIS_PUBLICA=1 en Vercel (con tu OK)."}
          </div>
        )}

        {r && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Dato label="Cartas sacadas" valor={r.total} nota={`${r.ultimas24h} en las últimas 24 h`} />
            <Dato label="Emails captados" valor={r.emails} nota={`${r.aceptanMarketing} aceptan novedades (${pct(r.aceptanMarketing, r.total)})`} />
            <Dato label="Compraron después" valor={r.compraron} nota={`${pct(r.compraron, r.emails)} de los emails`} />
            <Dato label="Gasto en IA" valor={usd(r.costoTotal, 2)} nota={`promedio ${usd(r.costoPromedio)} por carta`} />
          </div>
        )}

        {d && (
          <Tarjeta titulo="Cartas por día (últimos 14 días)" icono={<Database size={14} className="text-sky-400" />}>
            <div className="flex h-32 items-end gap-1" role="img" aria-label="Cartas por día">
              {d.dias.map((x) => (
                <div key={x.dia} className="group relative flex flex-1 flex-col items-center justify-end" title={`${x.dia.slice(8)}/${x.dia.slice(5, 7)}: ${x.cartas} cartas · ${usd(x.costo)}`}>
                  {x.cartas > 0 && <span className="mb-0.5 text-[10px] text-gray-400">{x.cartas}</span>}
                  <div className="w-full max-w-[22px] rounded-t bg-sky-500/80" style={{ height: `${(x.cartas / maxDia) * 100}%`, minHeight: x.cartas ? 3 : 1 }} />
                  <span className="mt-1 text-[9px] text-gray-600">{x.dia.slice(8)}</span>
                </div>
              ))}
            </div>
            {r && (
              <p className="mt-3 text-xs text-gray-400">
                Temas: {Object.entries(d.temas).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(" · ") || "—"}
                {" · "}Texto aprobado por el control: {r.textoOk}/{r.conTexto}
              </p>
            )}
          </Tarjeta>
        )}

        {c && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Restricciones (quién puede sacar carta)" icono={<ShieldCheck size={14} className="text-emerald-400" />}>
              <ol className="list-decimal space-y-1.5 pl-5 text-xs text-gray-300">
                <li><b>1 carta por email.</b> El email se normaliza (Gmail sin puntos ni +etiquetas). Se rechazan emails mal escritos, dominios sin correo (chequeo MX) y casillas temporales.</li>
                <li><b>1 carta por navegador.</b> Cookie propia <code className="text-gray-400">{c.cookie}</code> (1 año); en la base solo queda su huella (hash).</li>
                <li><b>Máximo {c.maxPorIpDia} cartas por conexión (IP) cada 24 h.</b> No se bloquea para siempre porque en Uruguay la IP rota y se comparte. La IP se guarda solo como hash.</li>
                <li><b>Tope total: {c.maxTotalDia} cartas cada 24 h</b> entre todos (freno contra robots). {c.maxTotalDiaDesdeVercel ? "Valor puesto en Vercel." : "Valor por defecto; se cambia con TIRADA_GRATIS_MAX_DIA en Vercel."}</li>
                <li><b>Volver a ver la carta:</b> solo con el mismo email <i>y</i> desde la misma conexión o el mismo navegador. Si no, ve el aviso &quot;con este email ya se sacó una carta&quot; y el enlace a la lectura completa.</li>
                <li><b>Consentimiento:</b> casilla obligatoria de +18 / Términos / Privacidad; casilla aparte y opcional (sin marcar) para recibir novedades por email.</li>
                <li><b>Producción apagada</b> salvo TIRADA_GRATIS_PUBLICA=1; la página no se indexa en Google (noindex).</li>
                <li><b>Pruebas separadas:</b> cada carta guarda su entorno (producción, vista previa, local); arriba se elige cuál mirar.</li>
              </ol>
            </Tarjeta>

            <Tarjeta titulo="Cómo se construye" icono={<Workflow size={14} className="text-violet-400" />}>
              <ol className="list-decimal space-y-1.5 pl-5 text-xs text-gray-300">
                <li>La persona elige tema, pone nombre y email (pregunta y forma de hablarle, opcionales).</li>
                <li>El servidor valida email y reglas, y <b>sortea 1 carta</b> del mismo mazo de la lectura paga (25 % sale invertida). Se guarda en <code className="text-gray-400">tarot_gratis_tiradas</code>.</li>
                <li>La carta se da vuelta en pantalla mientras la IA escribe (música y audio: los mismos de la lectura paga).</li>
                <li>Texto con <b>{c.modelo}</b> (versión {c.version}): título ({c.limites.titulo?.join("–")} palabras), mensaje ({c.limites.mensaje?.join("–")}) y &quot;lo que una carta no muestra&quot; ({c.limites.abierto?.join("–")}).</li>
                <li><b>Control automático</b> (sin IA): voseo, género, temas prohibidos, largo, que nombre la carta y que no venda. Si falla, hasta 2 reparaciones.</li>
                <li>El texto queda guardado: si vuelve a verla, no se paga de nuevo.</li>
                <li>Debajo, la oferta de la tirada completa de 5 cartas → <b>mismo checkout de siempre</b> con tema y nombre ya cargados.</li>
              </ol>
              <p className="mt-3 text-[11px] text-gray-500">No toca: /tarot, el checkout, la creación de órdenes ni la generación de la lectura paga.</p>
            </Tarjeta>

            <Tarjeta titulo="Costo" icono={<DollarSign size={14} className="text-amber-400" />}>
              <ul className="space-y-1.5 text-xs text-gray-300">
                <li>IA: US$ {c.precio.entrada} por millón de tokens de entrada y US$ {c.precio.salida} de salida ({c.modelo}).</li>
                <li>Por carta: <b>≈ US$ 0,008</b> (medido en las pruebas; con reparación sube a ≈ US$ 0,015).{r?.costoPromedio != null && <> Real en este entorno: <b>{usd(r.costoPromedio)}</b>.</>}</li>
                <li>Peor día posible con el tope: {c.maxTotalDia} × 0,008 ≈ <b>US$ {(c.maxTotalDia * 0.008).toFixed(1)}</b>.</li>
                <li>1.000 emails captados ≈ US$ 8 de IA. Lo demás (página, base, mazo) no suma costo.</li>
                <li>Hoy pasa por la función de laboratorio (ef_astro_laboratorio). Antes de publicar: función propia con tope de gasto.</li>
              </ul>
            </Tarjeta>

            <Tarjeta titulo="Datos que se guardan" icono={<Database size={14} className="text-sky-400" />}>
              <ul className="space-y-1.5 text-xs text-gray-300">
                <li>Fecha, entorno, carta y orientación, tema, forma de hablarle.</li>
                <li>Email tal cual + email normalizado, y si aceptó novedades.</li>
                <li>Texto generado, si pasó el control y su costo.</li>
                <li>IP y navegador <b>solo como huella</b> (hash con clave secreta): no se puede volver a la IP real.</li>
                <li>No se guardan nombre ni pregunta (solo se usan para escribir el texto).</li>
              </ul>
            </Tarjeta>
          </div>
        )}

        {d && (
          <Tarjeta titulo={`Últimas cartas (${d.recientes.length})`} icono={<Gift size={14} className="text-amber-400" />}>
            {d.recientes.length === 0 ? (
              <p className="text-xs text-gray-500">Todavía no hay cartas en este entorno.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="py-1 pr-3 font-normal">Fecha</th><th className="pr-3 font-normal">Email</th><th className="pr-3 font-normal">Tema</th>
                      <th className="pr-3 font-normal">Carta</th><th className="pr-3 font-normal">Novedades</th><th className="pr-3 font-normal">Control</th>
                      <th className="pr-3 font-normal">Costo</th><th className="font-normal">¿Compró?</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-300">
                    {d.recientes.map((x) => (
                      <tr key={x.id} className="border-t border-gray-800">
                        <td className="py-1 pr-3 whitespace-nowrap">{fecha(x.creado)}</td>
                        <td className="pr-3">{x.email ?? <span className="text-gray-600">—</span>}</td>
                        <td className="pr-3">{x.tema}</td>
                        <td className="pr-3 whitespace-nowrap">{x.carta}{x.invertida ? " (inv.)" : ""}</td>
                        <td className="pr-3">{x.marketing ? "Sí" : "No"}</td>
                        <td className="pr-3">{x.textoOk == null ? "Sin texto" : x.textoOk ? "OK" : "Falló"}</td>
                        <td className="pr-3">{usd(x.costo)}</td>
                        <td>{x.compro ? <span className="text-emerald-300">Sí · {fecha(x.compro.fecha)}</span> : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Tarjeta>
        )}
      </div>
    </TarotAdminShell>
  );
}
