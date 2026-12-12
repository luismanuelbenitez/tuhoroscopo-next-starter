// Rueda de la carta natal en dorado (2026-12-11), para la lectura paga y su
// PDF. Los glifos son las imágenes doradas (no tipografía): así se ven igual
// en el celular, en la compu y en el Chrome del servidor que arma el PDF,
// que no trae fuentes con símbolos astrológicos.
import type { CartaCalculada, Posicion } from "@/lib/astro/calculo";
import { SIGNOS, type Planeta, type Punto } from "@/lib/astro/zodiaco";
import { imgPlaneta, imgSigno } from "./modelo";

const R = { borde: 152, signos: 122, casas: 104, planetas: 88, aspectos: 64 };
const ORO = "#d9b45f";
const CREMA = "#f1e4c6";
const COLOR_ASPECTO = { trigono: "#b7a2e6", sextil: "#b7a2e6", cuadratura: "#e59aa6", oposicion: "#e59aa6", conjuncion: "" } as const;
const PLANETAS: Planeta[] = ["sol", "luna", "mercurio", "venus", "marte", "jupiter", "saturno", "urano", "neptuno", "pluton"];

export function RuedaDorada({ carta, className }: { carta: CartaCalculada; className?: string }) {
  const pos = (q: Punto) => carta.posiciones[q] as Posicion | null;
  const asc = pos("ascendente");
  const casas = carta.conHora ? carta.casas : null;
  const base = asc && casas ? asc.longitud : 0;
  const ang = (lon: number) => ((180 + (lon - base)) * Math.PI) / 180;
  const xy = (lon: number, r: number) => [r * Math.cos(ang(lon)), -r * Math.sin(ang(lon))] as const;

  const planetas = PLANETAS.map((p) => ({ p, x: pos(p) })).filter((v): v is { p: Planeta; x: Posicion } => !!v.x)
    .sort((a, b) => a.x.longitud - b.x.longitud);

  // Separa los glifos que caen muy juntos (mínimo 11° entre uno y otro),
  // dando la vuelta completa para que el primero y el último no choquen.
  const mostrar = new Map<Planeta, number>();
  let anterior = -Infinity;
  for (const { p, x } of planetas) {
    const lon = Math.max(x.longitud, anterior + 11);
    mostrar.set(p, lon);
    anterior = lon;
  }

  const lonDe = (q: Punto) => pos(q)?.longitud;
  const g = (lon: number, r: number, s: number) => { const [x, y] = xy(lon, r); return { x: x - s / 2, y: y - s / 2, width: s, height: s }; };

  return (
    <svg viewBox="-160 -160 320 320" className={className} role="img" aria-label="Rueda de tu carta natal">
      <defs>
        <radialGradient id="ruedaFondo" cx="0" cy="0" r="160" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#24164a" />
          <stop offset="1" stopColor="#0e0a24" />
        </radialGradient>
      </defs>
      <circle r={R.borde} fill="url(#ruedaFondo)" />
      <circle r={R.borde} fill="none" stroke={ORO} strokeWidth={1.4} />
      <circle r={R.borde - 3} fill="none" stroke={ORO} strokeOpacity={0.45} strokeWidth={0.6} />
      <circle r={R.signos} fill="none" stroke={ORO} strokeWidth={1} />
      <circle r={R.aspectos} fill="#0b0820" fillOpacity={0.55} stroke={ORO} strokeOpacity={0.5} strokeWidth={0.8} />

      {SIGNOS.map((s, i) => {
        const [x1, y1] = xy(i * 30, R.signos);
        const [x2, y2] = xy(i * 30, R.borde);
        return (
          <g key={s}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ORO} strokeOpacity={0.7} strokeWidth={0.8} />
            <image href={imgSigno(s)} {...g(i * 30 + 15, (R.signos + R.borde) / 2, 21)} />
          </g>
        );
      })}

      {/* Marcas de grado cada 5° */}
      {Array.from({ length: 72 }, (_, i) => {
        const [x1, y1] = xy(i * 5, R.signos);
        const [x2, y2] = xy(i * 5, R.signos - (i % 2 ? 2.5 : 4.5));
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ORO} strokeOpacity={0.55} strokeWidth={0.5} />;
      })}

      {casas?.map((c, i) => {
        const [x1, y1] = xy(c, R.aspectos);
        const [x2, y2] = xy(c, R.signos);
        const siguiente = casas[(i + 1) % 12];
        const medio = c + ((siguiente - c + 360) % 360) / 2;
        const [nx, ny] = xy(medio, R.aspectos + 8);
        const angular = i % 3 === 0;
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={angular ? ORO : CREMA} strokeOpacity={angular ? 0.95 : 0.28} strokeWidth={angular ? 1.3 : 0.7} />
            <text x={nx} y={ny} fontSize={7.5} textAnchor="middle" dominantBaseline="central" fill={CREMA} fillOpacity={0.6} fontFamily="var(--carta-titulos), Georgia, serif">{i + 1}</text>
          </g>
        );
      })}

      {carta.aspectos.map((a, i) => {
        const la = lonDe(a.a);
        const lb = lonDe(a.b);
        if (la === undefined || lb === undefined || a.tipo === "conjuncion") return null;
        if (a.a === "nodo_norte" || a.b === "nodo_norte" || a.a === "medio_cielo" || a.b === "medio_cielo") return null;
        const [x1, y1] = xy(la, R.aspectos - 2);
        const [x2, y2] = xy(lb, R.aspectos - 2);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={COLOR_ASPECTO[a.tipo]} strokeOpacity={0.75} strokeWidth={0.9} />;
      })}

      {planetas.map(({ p, x }) => {
        const [tx, ty] = xy(x.longitud, R.signos);
        const [tx2, ty2] = xy(x.longitud, R.signos - 7);
        const destacado = p === "sol" || p === "luna";
        return (
          <g key={p}>
            <line x1={tx} y1={ty} x2={tx2} y2={ty2} stroke={CREMA} strokeWidth={1} />
            <image href={imgPlaneta(p)} {...g(mostrar.get(p) ?? x.longitud, R.planetas, destacado ? 21 : 17)} />
          </g>
        );
      })}

      {asc && casas && (() => {
        const [x, y] = xy(asc.longitud, R.borde + 1);
        return <text x={x - 2} y={y - 6} fontSize={8.5} textAnchor="end" fill={ORO} fontFamily="var(--carta-titulos), Georgia, serif" fontWeight={700}>AC</text>;
      })()}
      {casas && pos("medio_cielo") && (() => {
        const [x, y] = xy((pos("medio_cielo") as Posicion).longitud, R.borde + 1);
        return <text x={x} y={y - 4} fontSize={8.5} textAnchor="middle" fill={ORO} fontFamily="var(--carta-titulos), Georgia, serif" fontWeight={700}>MC</text>;
      })()}
    </svg>
  );
}
