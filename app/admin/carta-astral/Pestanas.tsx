import Link from "next/link";

// Pestañas de Admin → Carta astral (2026-12-11).
export function PestanasCarta({ actual }: { actual: "previa" | "cartas" }) {
  const item = (href: "/admin/carta-astral" | "/admin/carta-astral/cartas", clave: typeof actual, texto: string) => (
    <Link href={href} className={`rounded-full px-4 py-2 text-[14px] font-medium ${actual === clave ? "bg-[#d9b45f] text-[#1b1233]" : "bg-white/5 text-[#efe6d2] hover:bg-white/10"}`}>
      {texto}
    </Link>
  );
  return (
    <nav className="flex flex-wrap gap-2 px-5 pt-5 bg-[#120e26]">
      {item("/admin/carta-astral", "previa", "Vista previa (gratis)")}
      {item("/admin/carta-astral/cartas", "cartas", "Cartas pagas")}
    </nav>
  );
}
