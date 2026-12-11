// Tirada gratis: temas (los mismos valores que el checkout, sin "salud").
export type TemaGratis = "general" | "amor" | "trabajo" | "dinero" | "decision";

export const TEMAS_GRATIS: { value: TemaGratis; corto: string; frase: string; ejemplo: string }[] = [
  { value: "general", corto: "Mi momento", frase: "su momento actual en general", ejemplo: "¿Qué energía me acompaña en este momento?" },
  { value: "amor", corto: "Amor y vínculos", frase: "el amor y sus vínculos", ejemplo: "¿Tiene futuro esta relación?" },
  { value: "trabajo", corto: "Trabajo", frase: "su trabajo", ejemplo: "¿Qué me frena en mi trabajo?" },
  { value: "dinero", corto: "Dinero", frase: "su relación con el dinero", ejemplo: "¿Cómo ordeno mi economía?" },
  { value: "decision", corto: "Una decisión", frase: "una decisión que tiene que tomar", ejemplo: "¿Acepto esta propuesta?" },
];
