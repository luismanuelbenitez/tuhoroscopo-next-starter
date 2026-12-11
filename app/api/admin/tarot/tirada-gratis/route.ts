import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminSession";
import { restSupabase } from "@/lib/asistenteParte";
import { REGLAS, COOKIE_DISPOSITIVO, entorno } from "@/lib/tarotGratis/registro";
import { tiradaGratisHabilitada } from "@/lib/tarotGratis/guardas";
import { cartasDelMazo } from "@/lib/tarotGratis/sorteo";
import { LIMITES, MODELO, PRECIO_POR_MILLON, VERSION_TIRADA_GRATIS } from "@/lib/tarotGratis/texto";

// Admin → Tirada gratis (2026-12-10, Manuel): reglas vigentes, cómo se arma,
// cuánto cuesta y qué datos deja. SOLO LECTURA: no genera cartas ni gasta IA.
export const dynamic = "force-dynamic";

interface Fila {
  id: string; creado: string; entorno: string; carta_id: string; invertida: boolean; tema: string; trato: string | null;
  texto_ok: boolean | null; costo_usd: number | null; version: string | null; email: string | null; email_norm: string | null;
  acepta_marketing: boolean | null;
}
interface Cliente { email: string | null; tarot_ordenes: { estado: string; tipo_orden: string | null; created_at: string; precio_cobrado: number | null }[] }

const NO_PAGADAS = ["formulario_completo", "pago_iniciado", "pago_rechazado", "pago_expirado"];
const ENTORNOS = ["production", "preview", "local"];

export async function GET(req: NextRequest) {
  if (!(await requireAdminSession())) return NextResponse.json({ ok: false, motivo: "unauthorized" }, { status: 401 });
  const rest = restSupabase();
  if (!rest) return NextResponse.json({ ok: false, motivo: "config_error" }, { status: 500 });
  const pedido = req.nextUrl.searchParams.get("entorno");
  const ent = pedido && ENTORNOS.includes(pedido) ? pedido : "production";
  try {
    const filas = (await rest(
      `tarot_gratis_tiradas?select=id,creado,entorno,carta_id,invertida,tema,trato,texto_ok,costo_usd,version,email,email_norm,acepta_marketing&order=creado.desc&limit=5000`,
    )) as Fila[];
    const porEntorno = Object.fromEntries(ENTORNOS.map((e) => [e, filas.filter((f) => f.entorno === e).length]));
    const lista = filas.filter((f) => f.entorno === ent);

    const nombres = new Map((await cartasDelMazo().catch(() => [])).map((c) => [c.id, c.nombre]));
    const ahora = Date.now();
    const hace24 = lista.filter((f) => ahora - Date.parse(f.creado) < 864e5).length;

    // Por día (últimos 14, hora de Uruguay).
    const dia = (iso: string) => new Date(Date.parse(iso) - 3 * 36e5).toISOString().slice(0, 10);
    const dias: { dia: string; cartas: number; costo: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = dia(new Date(ahora - i * 864e5).toISOString());
      const del = lista.filter((f) => dia(f.creado) === d);
      dias.push({ dia: d, cartas: del.length, costo: del.reduce((s, f) => s + (f.costo_usd ?? 0), 0) });
    }

    const conTexto = lista.filter((f) => f.texto_ok !== null);
    const costoTotal = lista.reduce((s, f) => s + (f.costo_usd ?? 0), 0);
    const conCosto = lista.filter((f) => (f.costo_usd ?? 0) > 0);
    const temas: Record<string, number> = {};
    for (const f of lista) temas[f.tema] = (temas[f.tema] ?? 0) + 1;

    // Conversión: emails de la tirada que después compraron (cliente con orden pagada posterior).
    const emails = Array.from(new Set(lista.map((f) => f.email_norm ?? f.email?.toLowerCase()).filter((e): e is string => !!e)));
    const compraron = new Map<string, { fecha: string; monto: number | null }>();
    if (emails.length) {
      const lotes: string[][] = [];
      for (let i = 0; i < emails.length; i += 100) lotes.push(emails.slice(i, i + 100));
      for (const lote of lotes) {
        const enLista = lote.map((e) => `"${e.replace(/"/g, "")}"`).join(",");
        const clientes = (await rest(
          `tarot_clientes?select=email,tarot_ordenes(estado,tipo_orden,created_at,precio_cobrado)&email=in.(${encodeURIComponent(enLista)})`,
        ).catch(() => [])) as Cliente[];
        for (const c of clientes) {
          const e = c.email?.toLowerCase();
          if (!e) continue;
          const primera = lista.filter((f) => (f.email_norm ?? f.email?.toLowerCase()) === e).map((f) => f.creado).sort()[0];
          const pagada = (c.tarot_ordenes ?? [])
            .filter((o) => !NO_PAGADAS.includes(o.estado) && o.tipo_orden !== "cortesia" && o.created_at >= primera)
            .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
          if (pagada) compraron.set(e, { fecha: pagada.created_at, monto: pagada.precio_cobrado });
        }
      }
    }

    const recientes = lista.slice(0, 100).map((f) => {
      const e = f.email_norm ?? f.email?.toLowerCase() ?? null;
      return {
        id: f.id, creado: f.creado, tema: f.tema, trato: f.trato, carta: nombres.get(f.carta_id) ?? f.carta_id.slice(0, 8),
        invertida: f.invertida, email: f.email, marketing: !!f.acepta_marketing, textoOk: f.texto_ok, costo: f.costo_usd,
        compro: e ? compraron.get(e) ?? null : null,
      };
    });

    return NextResponse.json({
      ok: true,
      entorno: ent,
      entornoActual: entorno(),
      config: {
        habilitadaAca: tiradaGratisHabilitada(),
        publicaEnProduccion: process.env.TIRADA_GRATIS_PUBLICA === "1",
        maxPorIpDia: REGLAS.maxPorIpDia,
        maxTotalDia: REGLAS.maxTotalDia,
        maxTotalDiaDesdeVercel: process.env.TIRADA_GRATIS_MAX_DIA != null,
        cookie: COOKIE_DISPOSITIVO,
        modelo: MODELO,
        version: VERSION_TIRADA_GRATIS,
        precio: PRECIO_POR_MILLON,
        limites: LIMITES,
      },
      resumen: {
        total: lista.length,
        ultimas24h: hace24,
        emails: emails.length,
        aceptanMarketing: lista.filter((f) => f.acepta_marketing).length,
        textoOk: conTexto.filter((f) => f.texto_ok).length,
        conTexto: conTexto.length,
        costoTotal,
        costoPromedio: conCosto.length ? costoTotal / conCosto.length : null,
        compraron: compraron.size,
      },
      porEntorno,
      dias,
      temas,
      recientes,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, motivo: "error", detalle: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
