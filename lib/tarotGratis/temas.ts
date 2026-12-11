// Tirada gratis: los mismos temas del checkout (mismo valor, emoji y nombre corto),
// para que quien siga a la tirada completa encuentre lo mismo.
export type TemaGratis = "general" | "amor" | "trabajo" | "dinero" | "salud" | "decision";

export const TEMAS_GRATIS: { value: TemaGratis; emoji: string; corto: string; frase: string; ejemplo: string }[] = [
  { value: "general", emoji: "🧿", corto: "Mi momento", frase: "su momento actual en general", ejemplo: "¿Qué energía me acompaña en este momento de mi vida?" },
  { value: "amor", emoji: "❤️", corto: "Amor y vínculos", frase: "el amor y sus vínculos", ejemplo: "¿Tiene futuro esta relación?" },
  { value: "trabajo", emoji: "💼", corto: "Trabajo", frase: "su trabajo", ejemplo: "¿Qué me frena en mi carrera?" },
  { value: "dinero", emoji: "💰", corto: "Dinero", frase: "su relación con el dinero", ejemplo: "¿Cómo ordeno mi economía?" },
  { value: "salud", emoji: "🌿", corto: "Salud y bienestar", frase: "su bienestar (solo lo emocional y el ánimo; nada médico)", ejemplo: "¿Cómo recupero mi energía?" },
  { value: "decision", emoji: "🔮", corto: "Una decisión", frase: "una decisión que tiene que tomar", ejemplo: "¿Acepto esta propuesta?" },
];
