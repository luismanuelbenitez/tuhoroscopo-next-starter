// Carta astral — pantallas de estado del link (vencido / no encontrado).
import { linkWhatsApp } from "@/lib/contacto";
import { RAIZ } from "./modelo";
import s from "./estado.module.css";

export function EstadoCarta({ variante, waNumero, fuentes }: { variante: "expirado" | "no_encontrado"; waNumero: string; fuentes: string }) {
  const vencido = variante === "expirado";
  const mensaje = vencido ? "Hola! Se venció el acceso a mi carta astral." : "Hola! No puedo abrir mi carta astral.";
  return (
    <main className={`${s.fondo} ${fuentes}`}>
      <div className={s.caja}>
        <div className={s.marca}><span>Tu Oráculo</span></div>
        <img className={s.icono} src={`${RAIZ}/iconos/${vencido ? "reloj" : "estrella"}.webp`} alt="" width={96} height={96} />
        <h1 className={s.titulo}>{vencido ? "Este acceso online venció" : "No encontramos esta carta"}</h1>
        <p className={s.texto}>
          {vencido
            ? "El acceso web a tu carta astral estuvo disponible durante 30 días. Si descargaste el PDF, tu carta sigue completa ahí. Si no, escribinos y te lo reactivamos."
            : "Este enlace no existe o está incompleto. Revisá que esté igual a como lo recibiste por email o WhatsApp."}
        </p>
        <p className={s.texto}>
          {waNumero ? (
            <><a href={linkWhatsApp(waNumero, mensaje)} target="_blank" rel="noopener noreferrer">Escribinos por WhatsApp</a> o a </>
          ) : "Escribinos a "}
          <a href="mailto:hola@tuoraculo.uy?subject=Mi%20carta%20astral">hola@tuoraculo.uy</a>.
        </p>
      </div>
    </main>
  );
}
