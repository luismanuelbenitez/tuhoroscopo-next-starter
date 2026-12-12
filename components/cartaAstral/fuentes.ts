// Tipografías de la carta astral (las de la lámina): Cormorant Garamond para
// títulos y Source Serif 4 para leer. Se sirven desde el propio sitio
// (next/font), así el Chrome que arma el PDF las tiene igual que el celular.
import { Cormorant_Garamond, Source_Serif_4 } from "next/font/google";

const titulos = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--carta-titulos",
  display: "swap",
});

const texto = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--carta-texto",
  display: "swap",
});

export const FUENTES_CARTA = `${titulos.variable} ${texto.variable}`;
