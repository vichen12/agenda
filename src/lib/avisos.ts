// Qué avisos tocan ahora. Lógica pura: el cron llama cada 5 minutos y manda lo que cayó en la ventana.
import { porDia } from "./agenda";
import { diaClave, enZona, fmtHora, horaClave, sumarDias } from "./tiempo";
import type { ItemAgenda, Preferencias } from "./tipos";

export interface Aviso {
  clave: string;
  titulo: string;
  cuerpo: string;
  url: string;
}

/** Minutos de aviso para lo que no es propio (STOKA y otras agendas). */
export const AVISO_EXTERNO_MIN = 30;

export function avisosQueTocan(params: {
  items: ItemAgenda[];
  /** avisos_min de cada evento propio, por id de fila */
  avisosPropios: Map<string, number[]>;
  prefs: Preferencias;
  ahora: Date;
  ventanaMin?: number;
}): Aviso[] {
  const { items, avisosPropios, prefs, ahora } = params;
  const ventana = (params.ventanaMin ?? 10) * 60000;
  const t = ahora.getTime();
  const out: Aviso[] = [];

  for (const it of items) {
    if (it.todoElDia || it.origen === "rutina" || it.tipo === "descanso" || it.tipo === "ocupado") continue;
    const ini = new Date(it.inicio).getTime();
    const minutos = it.origen === "propio" ? (avisosPropios.get(it.filaId!) ?? []) : [AVISO_EXTERNO_MIN];
    for (const m of minutos) {
      const cuando = ini - m * 60000;
      if (cuando <= t && cuando > t - ventana) {
        const falta = Math.max(0, Math.round((ini - t) / 60000));
        out.push({
          clave: `ev:${it.clave}:${m}`,
          titulo: it.titulo,
          cuerpo: `${falta <= 1 ? "Ahora" : `En ${falta >= 60 && falta % 60 === 0 ? `${falta / 60} h` : `${falta} min`}`}, a las ${fmtHora(new Date(ini))}${it.lugar ? ` · ${it.lugar}` : ""}`,
          url: "/",
        });
      }
    }
  }

  // Resumen de mañana, a la hora de la noche que elegiste.
  if (prefs.aviso_noche) {
    const hoyDia = diaClave(ahora);
    const cuando = enZona(hoyDia, prefs.aviso_noche.slice(0, 5)).getTime();
    if (cuando <= t && cuando > t - ventana) {
      const manana = sumarDias(hoyDia, 1);
      const delDia = (porDia(items, manana, manana).get(manana) ?? []).filter(
        (i) => i.origen !== "rutina" && i.tipo !== "descanso",
      );
      const primeros = delDia.slice(0, 3).map((i) => (i.todoElDia ? i.titulo : `${horaClave(new Date(i.inicio))} ${i.titulo}`));
      out.push({
        clave: `noche:${hoyDia}`,
        titulo: delDia.length ? `Mañana tenés ${delDia.length} ${delDia.length === 1 ? "cosa" : "cosas"}` : "Mañana tenés el día libre",
        cuerpo: delDia.length ? primeros.join(" · ") + (delDia.length > 3 ? " · …" : "") : "No hay nada cargado para mañana.",
        url: "/?dia=" + manana,
      });
    }
  }
  return out;
}
