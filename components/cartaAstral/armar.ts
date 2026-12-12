// Carta guardada → modelo de la vista. SERVER-ONLY (lee la base).
import { cargarCarta } from "@/lib/cartaAstral/datos";
import { armarModelo, type ModeloCarta } from "./modelo";
import type { CartaCalculada } from "@/lib/astro/calculo";

export async function modeloDeOrden(ordenId: string): Promise<{ modelo: ModeloCarta; carta: CartaCalculada } | null> {
  const d = await cargarCarta(ordenId);
  if (!d) return null;
  const modelo = armarModelo({
    nombre: d.orden.nombre,
    trato: d.orden.trato,
    fecha: d.orden.fecha_nacimiento,
    hora: d.orden.hora_nacimiento,
    lugar: d.orden.lugar_nombre,
    contenido: d.contenido,
    carta: d.carta,
    ficha: d.ficha,
  });
  return { modelo, carta: d.carta };
}
