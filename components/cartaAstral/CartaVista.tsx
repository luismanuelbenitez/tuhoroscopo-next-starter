// Carta astral — la lectura completa (2026-12-11). Una sola vista para la
// web (móvil primero, después computadora) y para el PDF: el PDF es esta
// misma página impresa en A4 (ver @media print en carta.module.css).
// Sin JavaScript en el navegador: todo es HTML + CSS + las piezas gráficas.
import type { CartaCalculada } from "@/lib/astro/calculo";
import { NOMBRE_SIGNO } from "@/lib/astro/zodiaco";
import { RuedaDorada } from "./RuedaDorada";
import { RAIZ, imgCabecera, imgIcono, imgPlaneta, imgSigno, type Capitulo, type Glifo, type ModeloCarta, type Seccion } from "./modelo";
import s from "./carta.module.css";
import "./carta-impresion.css";

const ROMANOS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export function CartaVista({ modelo: m, carta, pdfHref, fuentes }: {
  modelo: ModeloCarta;
  carta: CartaCalculada;
  /** Link de descarga del PDF; null en la versión para imprimir. */
  pdfHref: string | null;
  /** Clases de next/font que definen --carta-titulos y --carta-texto. */
  fuentes: string;
}) {
  return (
    <div className={`${s.pagina} ${fuentes}`}>
      <div className={s.fondoImpresion} aria-hidden />

      <Portada m={m} />

      {pdfHref && (
        <div className={s.accionesPortada}>
          <a className={s.boton} href={pdfHref}>
            <img src={imgIcono("pluma")} alt="" width={26} height={26} />
            Descargar mi carta en PDF
          </a>
        </div>
      )}

      <div className={s.contenido}>
        <img className={s.glicinaIzq} src={`${RAIZ}/glicinas.webp`} alt="" aria-hidden />
        <img className={s.glicinaDer} src={`${RAIZ}/glicinas.webp`} alt="" aria-hidden />

        <Vistazo m={m} carta={carta} />

        {m.capitulos.map((k) => <CapituloVista key={k.id} k={k} />)}

        <Cierre m={m} pdfHref={pdfHref} />
      </div>
    </div>
  );
}

function Portada({ m }: { m: ModeloCarta }) {
  return (
    <header className={s.portada}>
      <picture>
        <source media="print" srcSet={`${RAIZ}/portada-movil-1024.jpg`} />
        <source media="(min-width: 900px)" srcSet={`${RAIZ}/portada-web-960.jpg 960w, ${RAIZ}/portada-web-1536.jpg 1536w`} sizes="100vw" />
        <img className={s.portadaImg} src={`${RAIZ}/portada-movil-1024.jpg`} srcSet={`${RAIZ}/portada-movil-640.jpg 640w, ${RAIZ}/portada-movil-1024.jpg 1024w`}
          sizes="(max-width: 640px) 100vw, 640px" alt="" fetchPriority="high" />
      </picture>
      <div className={s.portadaVelo} aria-hidden />
      <div className={s.marca}><span>Tu Oráculo</span></div>
      <h1 className={s.titulo}>
        <span className={`${s.tituloTu} ${s.oro}`}>Tu</span>
        <span className={`${s.tituloCarta} ${s.oro}`}>Carta Astral</span>
      </h1>
      <div className={s.nombreBloque}>
        <p className={`${s.nombre} ${s.oro}`}>{m.nombre}</p>
        <p className={s.nacimiento}>{m.lineaNacimiento}</p>
        {m.lugar && <p className={s.nacimiento}>{m.lugar}</p>}
      </div>
    </header>
  );
}

function Encabezado({ numero, titulo, glifo }: { numero: number; titulo: string; glifo: Glifo | null }) {
  return (
    <div className={s.encabezado}>
      {glifo && <div className={s.medallon}><GlifoImg g={glifo} grande /></div>}
      <p className={s.numero}>{ROMANOS[numero]}</p>
      <h2 className={`${s.tituloCap} ${s.oro}`}>{titulo}</h2>
      <img className={s.separador} src={`${RAIZ}/separador.webp`} alt="" aria-hidden />
    </div>
  );
}

function Cabecera({ nombre }: { nombre: Capitulo["cabecera"] }) {
  return (
    <picture>
      <source media="print" srcSet={`${RAIZ}/cabeceras/${nombre}-impresion.jpg`} />
      <img className={s.cabecera} src={imgCabecera(nombre, 1536)} srcSet={`${imgCabecera(nombre, 800)} 800w, ${imgCabecera(nombre, 1536)} 1536w`}
        sizes="(max-width: 792px) 100vw, 760px" alt="" loading="lazy" decoding="async" />
    </picture>
  );
}

function Vistazo({ m, carta }: { m: ModeloCarta; carta: CartaCalculada }) {
  return (
    <section id="vistazo" className={`${s.capitulo} ${s.primerCapitulo}`}>
      <Cabecera nombre="vistazo" />
      <Encabezado numero={1} titulo="Un vistazo general" glifo={{ tipo: "icono", icono: "estrella" }} />

      <div className={s.ruedaMarco}>
        <RuedaDorada carta={carta} className={s.rueda} />
        <img className={s.anillo} src={`${RAIZ}/anillo.webp`} alt="" aria-hidden />
      </div>
      {!m.conHora && <p className={s.notaRueda}>Sin hora de nacimiento, la rueda muestra los signos sin casas ni Ascendente.</p>}

      <article className={`${s.pergamino} ${s.capitular}`}>
        <div className={s.texto}>{m.apertura.map((p, i) => <p key={i}>{p}</p>)}</div>

        <div className={s.pilares}>
          {m.pilares.map((p) => (
            <div key={p.etiqueta} className={s.pilar}>
              {p.signo ? <img src={imgSigno(p.signo)} alt="" width={54} height={54} /> : <span className={s.pilarVacio} />}
              <span className={s.pilarEtiqueta}>{p.etiqueta}</span>
              <span className={s.pilarSigno}>{p.detalle}</span>
            </div>
          ))}
        </div>

        <dl className={s.destacados}>
          {m.destacados.map((d) => (
            <div key={d.etiqueta}><dt>{d.etiqueta}</dt><dd>{d.valor}</dd></div>
          ))}
        </dl>

        <h3 className={s.indiceTitulo}>Índice de tu carta</h3>
        <ol className={s.indice}>
          {m.capitulos.map((k) => (
            <li key={k.id}><a href={`#${k.id}`}><span className={s.indiceNum}>{ROMANOS[k.numero]}</span><span>{k.corto}</span><span className={s.puntos} /></a></li>
          ))}
          <li><a href="#cierre"><span className={s.indiceNum}>{ROMANOS[m.capitulos.length + 2]}</span><span>Cierre y posiciones exactas</span><span className={s.puntos} /></a></li>
        </ol>
      </article>
    </section>
  );
}

function CapituloVista({ k }: { k: Capitulo }) {
  return (
    <section id={k.id} className={s.capitulo}>
      <Cabecera nombre={k.cabecera} />
      <Encabezado numero={k.numero} titulo={k.titulo} glifo={k.glifo} />
      {k.secciones.map((sec, i) => (
        <SeccionVista key={sec.id} sec={sec} capitular={i === 0} separada={i > 0} />
      ))}
    </section>
  );
}

function SeccionVista({ sec, capitular, separada }: { sec: Seccion; capitular: boolean; separada: boolean }) {
  return (
    <>
      {separada && <img className={s.separadorChico} src={`${RAIZ}/separador.webp`} alt="" aria-hidden />}
      <article className={`${s.pergamino} ${capitular ? s.capitular : ""}`}>
        {sec.titulo && (
          <h3 className={s.subtitulo}>
            {sec.glifo && <GlifoImg g={sec.glifo} />}
            <span>{sec.titulo}</span>
          </h3>
        )}
        <div className={s.texto}>{sec.parrafos.map((p, i) => <p key={i}>{p}</p>)}</div>
      </article>
    </>
  );
}

function Cierre({ m, pdfHref }: { m: ModeloCarta; pdfHref: string | null }) {
  const numero = m.capitulos.length + 2;
  return (
    <section id="cierre" className={`${s.capitulo} ${s.capituloCierre}`}>
      <img className={s.brujula} src={`${RAIZ}/brujula.webp`} alt="" aria-hidden />
      <Encabezado numero={numero} titulo="Para cerrar" glifo={null} />
      {m.cierre.length > 0 && (
        <article className={`${s.pergamino} ${s.capitular}`}>
          <div className={s.texto}>{m.cierre.map((p, i) => <p key={i}>{p}</p>)}</div>
        </article>
      )}

      <img className={s.separadorChico} src={`${RAIZ}/separador.webp`} alt="" aria-hidden />

      <article className={`${s.pergamino} ${s.tablaPergamino}`}>
        <h3 className={s.subtitulo}><GlifoImg g={{ tipo: "icono", icono: "estrella" }} /><span>Tus posiciones exactas</span></h3>
        <table className={s.tabla}>
          <thead>
            <tr><th>Punto</th><th>Signo</th><th className={s.num}>Grado</th>{m.conHora && <th className={s.num}>Casa</th>}</tr>
          </thead>
          <tbody>
            {m.posiciones.map((p) => (
              <tr key={p.punto}>
                <td className={s.celdaPunto}>
                  {p.planeta ? <img src={imgPlaneta(p.planeta)} alt="" width={20} height={20} /> : <span className={s.sinGlifo} />}
                  {p.nombre}{p.retrogrado && <span className={s.retro} title="Retrógrado"> R</span>}
                </td>
                <td className={s.celdaSigno}><img src={imgSigno(p.signo)} alt="" width={20} height={20} />{NOMBRE_SIGNO[p.signo]}</td>
                <td className={s.num}>{p.grado}</td>
                {m.conHora && <td className={s.num}>{p.casa ?? "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {m.posiciones.some((p) => p.retrogrado) && <p className={s.leyenda}>R: planeta retrógrado.</p>}
      </article>

      <footer className={s.pie}>
        <p className={s.pieNombre}>{m.nombre}</p>
        <p>{m.lineaNacimiento}{m.lugar ? ` · ${m.lugar}` : ""}</p>
        {pdfHref && (
          <a className={s.boton} href={pdfHref}>
            <img src={imgIcono("pluma")} alt="" width={26} height={26} />
            Descargar mi carta en PDF
          </a>
        )}
        <p className={s.nota}>
          Esta carta es una guía de autoconocimiento. Te muestra tendencias y talentos; las decisiones siguen siendo tuyas.
        </p>
        <p className={s.marcaPie}>Tu Oráculo · tuoraculo.uy</p>
      </footer>
    </section>
  );
}

function GlifoImg({ g, grande = false }: { g: Glifo; grande?: boolean }) {
  const t = grande ? 58 : 34;
  if (g.tipo === "par") {
    return (
      <span className={s.glifoPar}>
        <img src={imgPlaneta(g.a)} alt="" width={t * 0.85} height={t * 0.85} />
        <img src={imgPlaneta(g.b)} alt="" width={t * 0.85} height={t * 0.85} />
      </span>
    );
  }
  const src = g.tipo === "signo" ? imgSigno(g.signo) : g.tipo === "planeta" ? imgPlaneta(g.planeta) : imgIcono(g.icono);
  return <img className={grande ? s.glifoGrande : s.glifo} src={src} alt="" width={t} height={t} />;
}
