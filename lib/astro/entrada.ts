// Valida los datos de nacimiento que llegan de la página (2026-12-10).
import type { DatosNacimiento } from "./calculo";
import type { Trato } from "./resultadoGratis";
import { zonaValida } from "./zonaHoraria";

export interface EntradaCarta {
  datos: DatosNacimiento;
  trato: Trato;
}

export function leerEntrada(b: unknown): EntradaCarta | string {
  const x = (b ?? {}) as Record<string, unknown>;
  const fecha = typeof x.fecha === "string" ? x.fecha : "";
  const hora = x.hora == null || x.hora === "" ? null : String(x.hora);
  const latitud = Number(x.latitud);
  const longitud = Number(x.longitud);
  const zona = typeof x.zona === "string" ? x.zona : "";
  const trato = x.trato === "femenino" || x.trato === "masculino" ? x.trato : null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "Falta la fecha de nacimiento.";
  const anio = Number(fecha.slice(0, 4));
  if (anio < 1900 || anio > new Date().getFullYear()) return "La fecha tiene que estar entre 1900 y hoy.";
  if (hora !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return "La hora no es válida.";
  if (!Number.isFinite(latitud) || !Number.isFinite(longitud) || Math.abs(latitud) > 90 || Math.abs(longitud) > 180) {
    return "Elegí el lugar de nacimiento de la lista.";
  }
  if (!zonaValida(zona)) return "Elegí el lugar de nacimiento de la lista.";

  return { datos: { fecha, hora, latitud, longitud, zona }, trato };
}
