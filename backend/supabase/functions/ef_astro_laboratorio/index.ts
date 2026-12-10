// ============================================================
// ef_astro_laboratorio — Motor astral, laboratorio fase 1 (2026-12-10)
// Ejecuta generaciones de PRUEBA del resultado gratis de la carta astral.
// Usa el mismo secreto ANTHROPIC_API_KEY que el motor del tarot.
//
// REGLAS:
//   1. Solo acepta llamadas con x-internal-key válida (TAROT_INTERNAL_KEY).
//   2. Solo modelos permitidos (Haiku 5.5 y Sonnet 5.5) y max_tokens ≤ 4000.
//      Acepta thinking y output_config (Sonnet 5.5 razona por defecto: se puede apagar o bajar el esfuerzo).
//   3. No escribe en la base, no crea órdenes, no manda nada a nadie.
//   4. El pedido (instrucciones + ficha) y el control del texto se arman
//      afuera, con lib/astro; esta función solo agrega la clave y mide el tiempo.
//   5. El tope de gasto lo lleva quien la llama (laboratorio con corte en US$3).
// ============================================================
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const TAROT_INTERNAL_KEY = Deno.env.get("TAROT_INTERNAL_KEY") ?? "";

const MODELOS_PERMITIDOS = new Set(["claude-haiku-5-5", "claude-sonnet-5-5"]);
const MAX_TOKENS = 4000;
const MAX_CUERPO = 40_000; // caracteres

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "solo POST" }, 405);
  if (!TAROT_INTERNAL_KEY || req.headers.get("x-internal-key") !== TAROT_INTERNAL_KEY) {
    return json({ ok: false, error: "no autorizado" }, 401);
  }
  if (!ANTHROPIC_API_KEY) return json({ ok: false, error: "falta ANTHROPIC_API_KEY" }, 500);

  const texto = await req.text();
  if (texto.length > MAX_CUERPO) return json({ ok: false, error: "pedido demasiado largo" }, 413);

  let p: { model?: string; max_tokens?: number; system?: string; tools?: unknown[]; tool_choice?: unknown; messages?: unknown[]; thinking?: unknown; output_config?: unknown };
  try { p = JSON.parse(texto); } catch { return json({ ok: false, error: "JSON inválido" }, 400); }
  if (!p.model || !MODELOS_PERMITIDOS.has(p.model)) return json({ ok: false, error: "modelo no permitido" }, 400);
  if (!Array.isArray(p.messages) || !p.system) return json({ ok: false, error: "faltan system o messages" }, 400);

  const inicio = Date.now();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: p.model,
      max_tokens: Math.min(p.max_tokens ?? MAX_TOKENS, MAX_TOKENS),
      system: p.system,
      tools: p.tools,
      tool_choice: p.tool_choice,
      messages: p.messages,
      ...(p.thinking ? { thinking: p.thinking } : {}),
      ...(p.output_config ? { output_config: p.output_config } : {}),
    }),
  });
  const ms = Date.now() - inicio;
  const respuesta = await r.json().catch(() => null);
  return json({ ok: r.ok, status: r.status, ms, respuesta }, r.ok ? 200 : 502);
});
