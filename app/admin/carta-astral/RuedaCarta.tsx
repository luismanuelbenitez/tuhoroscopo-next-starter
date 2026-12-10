"use client";

import { GLIFO_PUNTO, GLIFO_SIGNO, ELEMENTO, SIGNOS, type Punto, type Signo } from "@/lib/astro/zodiaco";

// Rueda de la carta natal (SVG). El Ascendente va a la izquierda, como se
// dibuja siempre; sin hora, 0° de Aries a la izquierda y sin casas.

export interface PosicionRueda {
  punto: Punto;
  longitud: number;
  signo: Signo;
  grado: number;
  casa: number | null;
  retrogrado: boolean;
}

export interface AspectoRueda {
  a: Punto;
  b: Punto;
  tipo: "conjuncion" | "sextil" | "cuadratura" | "trigono" | "oposicion";
}

const TEXTO = "︎"; // fuerza el glifo como texto (sin emoji en el celular)
const COLOR_ELEMENTO = { fuego: "#f0a08a", tierra: "#c9d08f", aire: "#b9d3ef", agua: "#9db8e6" } as const;
const COLOR_ASPECTO = { trigono: "#8fb2ea", sextil: "#8fb2ea", cuadratura: "#ee9a84", oposicion: "#ee9a84", conjuncion: "" } as const;

const R = { borde: 150, signos: 124, casas: 104, planetas: 90, aspectos: 66 };

export function RuedaCarta({ posiciones, casas, aspectos }: { posiciones: PosicionRueda[]; casas: number[] | null; aspectos: AspectoRueda[] }) {
  const asc = posiciones.find((p) => p.punto === "ascendente");
  const base = asc && casas ? asc.longitud : 0;
  const ang = (lon: number) => ((180 + (lon - base)) * Math.PI) / 180;
  const xy = (lon: number, r: number) => [r * Math.cos(ang(lon)), -r * Math.sin(ang(lon))] as const;

  const planetas = posiciones
    .filter((p) => p.punto !== "ascendente" && p.punto !== "medio_cielo" && p.punto !== "nodo_norte")
    .sort((a, b) => a.longitud - b.longitud);

  // Separa los glifos que caen muy juntos (mínimo 9° entre uno y otro).
  const mostrar = new Map<Punto, number>();
  let anterior = -Infinity;
  for (const p of planetas) {
    const lon = Math.max(p.longitud, anterior + 9);
    mostrar.set(p.punto, lon);
    anterior = lon;
  }

  const lonDe = (q: Punto) => posiciones.find((p) => p.punto === q)?.longitud;

  return (
    <svg viewBox="-160 -160 320 320" className="w-full max-w-[340px] mx-auto rueda-entra" role="img" aria-label="Rueda de tu carta natal">
      <circle r={R.borde} fill="none" stroke="#d9b56a" strokeOpacity={0.55} strokeWidth={1.2} />
      <circle r={R.signos} fill="none" stroke="#d9b56a" strokeOpacity={0.35} />
      <circle r={R.aspectos} fill="#0d0b1f" fillOpacity={0.6} stroke="#d9b56a" strokeOpacity={0.25} />

      {/* Signos */}
      {SIGNOS.map((s, i) => {
        const [x1, y1] = xy(i * 30, R.signos);
        const [x2, y2] = xy(i * 30, R.borde);
        const [gx, gy] = xy(i * 30 + 15, (R.signos + R.borde) / 2);
        return (
          <g key={s}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d9b56a" strokeOpacity={0.35} />
            <text x={gx} y={gy} fontSize={15} textAnchor="middle" dominantBaseline="central" fill={COLOR_ELEMENTO[ELEMENTO[s]]}>
              {GLIFO_SIGNO[s] + TEXTO}
            </text>
          </g>
        );
      })}

      {/* Casas */}
      {casas?.map((c, i) => {
        const [x1, y1] = xy(c, R.aspectos);
        const [x2, y2] = xy(c, R.signos);
        const siguiente = casas[(i + 1) % 12];
        const medio = c + (((siguiente - c + 360) % 360) / 2);
        const [nx, ny] = xy(medio, R.aspectos + 9);
        const angular = i % 3 === 0;
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#efe6d2" strokeOpacity={angular ? 0.7 : 0.2} strokeWidth={angular ? 1.3 : 0.8} />
            <text x={nx} y={ny} fontSize={7} textAnchor="middle" dominantBaseline="central" fill="#efe6d2" fillOpacity={0.45}>{i + 1}</text>
          </g>
        );
      })}

      {/* Aspectos */}
      {aspectos.map((a, i) => {
        const la = lonDe(a.a);
        const lb = lonDe(a.b);
        if (la === undefined || lb === undefined || a.tipo === "conjuncion") return null;
        const [x1, y1] = xy(la, R.aspectos);
        const [x2, y2] = xy(lb, R.aspectos);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={COLOR_ASPECTO[a.tipo]} strokeOpacity={0.55} strokeWidth={1} />;
      })}

      {/* Planetas */}
      {planetas.map((p) => {
        const [tx, ty] = xy(p.longitud, R.aspectos);
        const [tx2, ty2] = xy(p.longitud, R.aspectos + 5);
        const [gx, gy] = xy(mostrar.get(p.punto) ?? p.longitud, R.planetas);
        const destacado = p.punto === "sol" || p.punto === "luna";
        return (
          <g key={p.punto}>
            <line x1={tx} y1={ty} x2={tx2} y2={ty2} stroke="#efe6d2" strokeOpacity={0.6} />
            <text x={gx} y={gy} fontSize={destacado ? 17 : 14} textAnchor="middle" dominantBaseline="central" fill={destacado ? "#f3d27a" : "#efe6d2"}>
              {GLIFO_PUNTO[p.punto] + TEXTO}
            </text>
          </g>
        );
      })}

      {/* Ascendente */}
      {asc && casas && (
        <text x={-158} y={-6} fontSize={8} textAnchor="start" fill="#f3d27a" letterSpacing={0.5}>AC</text>
      )}
    </svg>
  );
}
