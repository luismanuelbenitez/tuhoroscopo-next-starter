// Arma lib/astro/datos/lugares.json desde GeoNames (CC BY 4.0).
// Uso: node scripts/astro-armar-lugares.cjs <carpeta con UY.txt, cities15000.txt y admin1CodesASCII.txt> lib/astro/datos/lugares.json
// Los archivos se bajan de https://download.geonames.org/export/dump/ (UY.zip, cities15000.zip, admin1CodesASCII.txt).
const fs = require("fs"); const path = require("path");
const [dir, salida] = process.argv.slice(2);
const leer = (f) => fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));
const limpiarRegion = (r) => r.replace(/ Department$/, "").replace(/^Buenos Aires F\.D\.$/, "Ciudad de Buenos Aires");
const admin1 = new Map(leer("admin1CodesASCII.txt").map((c) => [c[0], limpiarRegion(c[1])]));
const AMERICA_IBERIA = new Set("UY AR BR CL PY BO PE EC CO VE MX CU DO PR GT HN SV NI CR PA US CA ES PT IT FR DE GB".split(" "));
const zonas = []; const iz = (z) => { let i = zonas.indexOf(z); if (i < 0) { zonas.push(z); i = zonas.length - 1; } return i; };
const lugares = new Map(); // geonameid → registro
const sinTildes = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function agregar(c, conAlternos) {
  const [id, nombre, , alternos, lat, lon, , , pais, , a1, , , , pob, , , zona] = c;
  if (!zona) return;
  const r = { n: nombre, d: admin1.get(`${pais}.${a1}`) ?? "", p: pais, la: +(+lat).toFixed(4), lo: +(+lon).toFixed(4), z: iz(zona), h: +pob || 0 };
  if (conAlternos && alternos) {
    const base = new Set([sinTildes(nombre)]);
    const alt = alternos.split(",").filter((a) => /^[\p{Script=Latin}\s'.-]+$/u.test(a) && a.length > 2 && !base.has(sinTildes(a)));
    const unicos = [...new Set(alt.map(sinTildes))];
    if (unicos.length) r.a = unicos;
  }
  lugares.set(id, r);
}
// Uruguay: todos los centros poblados (sin barrios PPLX ni históricos PPLH)
for (const c of leer("UY.txt")) if (c[6] === "P" && !["PPLX", "PPLH", "PPLQ", "PPLW"].includes(c[7])) agregar(c, false);
// Resto: ≥15.000 hab. en América, España, Portugal, Italia, Francia, Alemania y Reino Unido; ≥100.000 en el mundo
for (const c of leer("cities15000.txt")) {
  if (c[8] === "UY") { agregar(c, false); continue; }
  const pob = +c[14] || 0;
  if (AMERICA_IBERIA.has(c[8]) || pob >= 100000) agregar(c, pob >= 1000000);
}
// Faltantes en GeoNames como centro poblado (solo figuran como zona administrativa)
lugares.set("manual-chuy", { n: "Chuy", d: "Rocha", p: "UY", la: -33.6971, lo: -53.4616, z: iz("America/Montevideo"), h: 10000 });
// Alias de uso común en Uruguay que GeoNames no trae
const ALIAS = { "3442206": ["juan lacaze"], "3448439": ["san pablo"], "3451190": ["rio"] };
for (const [id, al] of Object.entries(ALIAS)) { const r = lugares.get(id); if (r) r.a = [...new Set([...(r.a ?? []), ...al])]; }
const lista = [...lugares.values()].sort((a, b) => (a.p === "UY") === (b.p === "UY") ? b.h - a.h : a.p === "UY" ? -1 : 1);
fs.writeFileSync(salida, JSON.stringify({
  fuente: "GeoNames (geonames.org), licencia CC BY 4.0 — armado el 2026-12-10",
  zonas, lugares: lista,
}));
console.log("lugares:", lista.length, "UY:", lista.filter((x) => x.p === "UY").length, "zonas:", zonas.length, "bytes:", fs.statSync(salida).size);
