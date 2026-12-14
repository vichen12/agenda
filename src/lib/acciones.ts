// Pasa las acciones (de la voz, de Claude Duet o de la app) a filas de la base.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Accion } from "./claude";
import { enZona, sumarDias, hoy } from "./tiempo";
import type { Calendario } from "./tipos";

const DIAS_RRULE = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

/**
 * Regla de repetición. Las reglas se calculan en UTC: si el evento cae en otro día en UTC
 * (por ejemplo 22:00 en Mendoza = 01:00 UTC del día siguiente), se corren los días.
 */
export function reglaRepeticion(repetir: Accion["repetir"], inicio: Date, diaLocal: string): string | null {
  switch (repetir) {
    case "diario":
      return "FREQ=DAILY";
    case "semanal":
      return "FREQ=WEEKLY";
    case "mensual":
      return "FREQ=MONTHLY";
    case "lunes_a_viernes": {
      const local = new Date(`${diaLocal}T12:00:00Z`).getUTCDay();
      const utc = inicio.getUTCDay();
      const corrimiento = (utc - local + 7) % 7; // 0 o 1 (o 6 = -1)
      const dias = [0, 1, 2, 3, 4].map((i) => DIAS_RRULE[(i + (corrimiento === 6 ? -1 : corrimiento) + 7) % 7]);
      return `FREQ=WEEKLY;BYDAY=${dias.join(",")}`;
    }
    default:
      return null;
  }
}

export interface ResultadoGuardar {
  eventos: { id: string; titulo: string; inicio: string; todo_el_dia: boolean }[];
  pendientes: { id: string; titulo: string }[];
  errores: string[];
}

const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function guardarAcciones(
  sb: SupabaseClient,
  userId: string,
  acciones: Accion[],
  calendarios: Calendario[],
  origen: "voz" | "claude" | "app",
): Promise<ResultadoGuardar> {
  const res: ResultadoGuardar = { eventos: [], pendientes: [], errores: [] };
  const propios = calendarios.filter((c) => c.tipo === "propio");
  const porNombre = (n: string | null) =>
    (n && propios.find((c) => c.nombre.toLowerCase() === n.toLowerCase())) || propios[0] || null;

  for (const a of acciones) {
    const titulo = a.titulo?.trim();
    if (!titulo) {
      res.errores.push("Una acción vino sin título.");
      continue;
    }
    const cal = porNombre(a.calendario);
    if (a.tipo === "pendiente") {
      const { data, error } = await sb
        .from("pendientes")
        .insert({
          user_id: userId,
          titulo,
          notas: a.notas,
          prioridad: a.prioridad ?? "media",
          vence: a.dia && DIA.test(a.dia) ? a.dia : null,
          duracion_min: Math.min(600, Math.max(5, a.duracion_min ?? 30)),
          calendario_id: cal?.id ?? null,
          origen: origen === "app" ? "app" : origen,
        })
        .select("id,titulo")
        .single();
      if (error) res.errores.push(`«${titulo}»: ${error.message}`);
      else res.pendientes.push(data);
      continue;
    }

    const dia = a.dia && DIA.test(a.dia) ? a.dia : hoy();
    let inicio: Date;
    let fin: Date;
    if (a.todo_el_dia || !a.desde || !HORA.test(a.desde)) {
      inicio = enZona(dia);
      fin = enZona(sumarDias(dia, 1));
    } else {
      inicio = enZona(dia, a.desde);
      fin = a.hasta && HORA.test(a.hasta) ? enZona(dia, a.hasta) : new Date(inicio.getTime() + 3600000);
      if (fin <= inicio) fin = new Date(fin.getTime() + 86400000); // "de 23 a 1"
    }
    const todoElDia = a.todo_el_dia || !a.desde;
    const { data, error } = await sb
      .from("eventos")
      .insert({
        user_id: userId,
        titulo,
        notas: a.notas,
        lugar: a.lugar,
        tipo: a.tipo,
        inicio: inicio.toISOString(),
        fin: fin.toISOString(),
        todo_el_dia: todoElDia,
        rrule: reglaRepeticion(a.repetir, inicio, dia),
        avisos_min: a.tipo === "descanso" || todoElDia ? [] : [a.aviso_min ?? 60],
        calendario_id: cal?.id ?? null,
        origen: origen === "app" ? "app" : origen,
      })
      .select("id,titulo,inicio,todo_el_dia")
      .single();
    if (error) res.errores.push(`«${titulo}»: ${error.message}`);
    else res.eventos.push(data);
  }
  return res;
}
