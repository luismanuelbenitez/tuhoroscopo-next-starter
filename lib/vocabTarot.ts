"use client";

import { useEffect, useSyncExternalStore } from "react";

// "Tirada" o "lectura" en el checkout (2026-12-09, Manuel). Quien llega desde
// /tarot/tirada-de-tarot (la página de Google Ads de diciembre) leyó
// "tirada" en toda la página; el checkout, que es el mismo para todas,
// decía "lectura" y podía hacer dudar si era lo mismo. Esa página deja una
// marca en la pestaña (sessionStorage) y el checkout cambia la palabra.
// /tarot y el resto no cambian: sin marca, todo sigue diciendo "lectura".
//
// useSyncExternalStore: en el servidor y al hidratar una carga directa se usa
// "lectura" (lo mismo que trae el HTML); al navegar desde la página, ya
// sale "tirada" desde el primer pintado, sin parpadeo.

export type VocabTarot = "lectura" | "tirada";
const CLAVE = "tuo_vocab";

function leer(): VocabTarot {
  try {
    return sessionStorage.getItem(CLAVE) === "tirada" ? "tirada" : "lectura";
  } catch {
    return "lectura";
  }
}

const sinSuscripcion = () => () => {};

export function useVocabTarot(): VocabTarot {
  return useSyncExternalStore(sinSuscripcion, leer, () => "lectura");
}

/** Cambia "lectura"/"Lectura" por "tirada"/"Tirada" (mismo género: "tu", "la", "mi"). */
export function conVocab(texto: string, vocab: VocabTarot): string {
  return vocab === "tirada" ? texto.replace(/lectura/g, "tirada").replace(/Lectura/g, "Tirada") : texto;
}

/** Se monta en /tarot/tirada-de-tarot: deja la marca para el checkout. */
export function MarcaVocabTirada() {
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE, "tirada");
    } catch {
      /* sin sessionStorage: el checkout dice "lectura", como siempre */
    }
  }, []);
  return null;
}
