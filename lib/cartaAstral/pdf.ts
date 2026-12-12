// Carta astral — PDF armado A PARTIR DE LA PÁGINA WEB (2026-12-11).
// SERVER-ONLY. Un Chrome sin pantalla abre la versión para imprimir
// (/carta-astral/imprimir/[orden] con firma que vence en 10 min), la imprime
// en A4 con los fondos y guarda el PDF en el bucket privado carta-pdfs.
//
// En Vercel usa @sparticuz/chromium; en una compu, el Edge/Chrome instalado
// (o CHROME_PATH). Si el deploy tiene "Deployment Protection", se usa
// VERCEL_AUTOMATION_BYPASS_SECRET para que el Chrome pueda entrar.
import { existsSync } from "node:fs";
import { rest, subirAStorage } from "./datos";
import { rutaImpresion } from "./seguridad";

const BUCKET = "carta-pdfs";
const CANDIDATOS_LOCALES = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

async function abrirNavegador() {
  const puppeteer = (await import("puppeteer-core")).default;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const chromium = (await import("@sparticuz/chromium")).default;
    return puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
      defaultViewport: { width: 794, height: 1123, deviceScaleFactor: 1 },
    });
  }
  const local = process.env.CHROME_PATH || CANDIDATOS_LOCALES.find((p) => existsSync(p));
  if (!local) throw new Error("No hay Chrome/Edge local para armar el PDF (definí CHROME_PATH).");
  return puppeteer.launch({ executablePath: local, headless: true, args: ["--no-sandbox"], defaultViewport: { width: 794, height: 1123 } });
}

export interface ResultadoPdf {
  ok: boolean;
  id: string | null;
  bytes?: number;
  paginas?: number;
  ms?: number;
  error?: string;
}

/** Arma el PDF de una orden y lo deja guardado. `origen` es el sitio desde
 * donde se sirve la página (p. ej. https://tuoraculo.uy). */
export async function generarPdfCarta(ordenId: string, origen: string): Promise<ResultadoPdf> {
  const inicio = Date.now();
  const lectura = (await rest<{ id: string }[]>(`carta_lecturas?select=id&orden_id=eq.${ordenId}&es_vigente=is.true`))[0];
  if (!lectura) return { ok: false, id: null, error: "La orden no tiene lectura." };

  const fila = (await rest<{ id: string }[]>("carta_pdfs?select=id", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ orden_id: ordenId, lectura_id: lectura.id, estado: "generando", storage_bucket: BUCKET }),
  }))[0];

  let navegador: Awaited<ReturnType<typeof abrirNavegador>> | null = null;
  try {
    navegador = await abrirNavegador();
    const pagina = await navegador.newPage();
    const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    if (bypass) await pagina.setExtraHTTPHeaders({ "x-vercel-protection-bypass": bypass });
    await pagina.emulateMediaType("print");
    const r = await pagina.goto(origen.replace(/\/$/, "") + rutaImpresion(ordenId), { waitUntil: "networkidle0", timeout: 90_000 });
    if (!r || !r.ok()) throw new Error(`La página para imprimir respondió ${r?.status() ?? "sin respuesta"}`);

    // Todas las imágenes cargadas y las fuentes listas antes de imprimir.
    await pagina.evaluate(async () => {
      const imgs = Array.from(document.images);
      imgs.forEach((i) => { i.loading = "eager"; });
      await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((ok) => { i.onload = i.onerror = () => ok(null); }))));
      await document.fonts.ready;
    });

    const pdf = await pagina.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    const datos = new Uint8Array(pdf);
    const paginas = (Buffer.from(datos).toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    const path = `${ordenId}/carta-${Date.now()}.pdf`;
    await subirAStorage(BUCKET, path, datos, "application/pdf");

    const ms = Date.now() - inicio;
    await rest(`carta_pdfs?id=eq.${fila.id}`, {
      method: "PATCH",
      body: JSON.stringify({ estado: "listo", storage_path: path, bytes: datos.length, paginas, ms }),
    });
    return { ok: true, id: fila.id, bytes: datos.length, paginas, ms };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await rest(`carta_pdfs?id=eq.${fila.id}`, {
      method: "PATCH",
      body: JSON.stringify({ estado: "error", error: error.slice(0, 500), ms: Date.now() - inicio }),
    }).catch(() => undefined);
    return { ok: false, id: fila.id, error };
  } finally {
    await navegador?.close().catch(() => undefined);
  }
}

/** Nombre del archivo que baja la clienta (sin tildes ni espacios). */
export function nombreArchivo(nombre: string): string {
  const limpio = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return `Carta-Astral${limpio ? `-${limpio}` : ""}-Tu-Oraculo.pdf`;
}
