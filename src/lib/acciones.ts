// Pasa las acciones (de la voz, de Claude Duet o de la app) a filas de la base.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Accion } from "./claude";
import { diaClave, enZona, sumarDias, hoy } from "./tiempo";

const hoyDe = (iso: string) => diaClave(new Date(iso));
import type { Calendario } from "./tipos";

const DIAS_RRULE = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

/**
 * Regla de repetición. Las reglas se calculan en UTC: si el evento cae en otro día en UTC
 * (por ejemplo 22:00 en Mendoza = 01:00 UTC del día siguiente), se corren los días.
 */
const DIAS_LOCALES = ["lu", "ma", "mi", "ju", "vi", "sa", "do"] as const;
export type DiaLocal = (typeof DIAS_LOCALES)[number];

export function reglaRepeticion(
  repetir: Accion["repetir"],
  inicio: Date,
  diaLocal: string,
  extra: { dias?: DiaLocal[] | null; hasta?: string | null } = {},
): string | null {
  // Días de la semana (0 = lunes) en hora de Mendoza → corridos a UTC.
  const porDias = (dias: number[]) => {
    const local = new Date(`${diaLocal}T12:00:00Z`).getUTCDay();
    const utc = inicio.getUTCDay();
    const c = (utc - local + 7) % 7; // 0 o 1 (o 6 = -1)
    const corr = c === 6 ? -1 : c;
    return `FREQ=WEEKLY;BYDAY=${[...new Set(dias)].sort().map((i) => DIAS_RRULE[(i + corr + 7) % 7]).join(",")}`;
  };
  let regla: string | null;
  switch (repetir) {
    case "diario":
      regla = "FREQ=DAILY";
      break;
    case "semanal":
      regla = "FREQ=WEEKLY";
      break;
    case "mensual":
      regla = "FREQ=MONTHLY";
      break;
    case "lunes_a_viernes":
      regla = porDias([0, 1, 2, 3, 4]);
      break;
    case "fines_de_semana":
      regla = porDias([5, 6]);
      break;
    case "dias": {
      const dias = (extra.dias ?? []).map((d) => DIAS_LOCALES.indexOf(d)).filter((i) => i >= 0);
      regla = dias.length ? porDias(dias) : "FREQ=WEEKLY";
      break;
    }
    default:
      regla = null;
  }
  if (regla && extra.hasta && /^\d{4}-\d{2}-\d{2}$/.test(extra.hasta)) {
    // Hasta el final de ese día en Mendoza.
    const u = new Date(enZona(sumarDias(extra.hasta, 1)).getTime() - 1000);
    regla += `;UNTIL=${u.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`;
  }
  return regla;
}

export interface ResultadoGuardar {
  eventos: { id: string; titulo: string; inicio: string; todo_el_dia: boolean }[];
  pendientes: { id: string; titulo: string }[];
  /** Movidos, borrados o creados en STOKA. */
  otros: string[];
  errores: string[];
}

/** Lo que llega para guardar: de la app trae evento_id y destino; de Claude por MCP, a veces no. */
export type AccionEntrada = Omit<Accion, "evento_id" | "destino" | "dias_semana" | "repetir_hasta"> & {
  evento_id?: string | null;
  destino?: "personal" | "stoka";
  dias_semana?: DiaLocal[] | null;
  repetir_hasta?: string | null;
};

/** Para crear una reunión en STOKA OS (lo arma quien llama, que tiene la conexión). */
export type CrearEnStoka = (e: { titulo: string; inicio: Date; fin: Date | null; todoElDia: boolean; lugar?: string | null; notas?: string | null }) => Promise<void>;

/** Día y horas de una acción → inicio y fin. */
function tiempos(a: AccionEntrada, diaBase?: string) {
  const dia = a.dia && DIA.test(a.dia) ? a.dia : (diaBase ?? hoy());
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
  return { dia, inicio, fin, todoElDia: a.todo_el_dia || !a.desde };
}

const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function guardarAcciones(
  sb: SupabaseClient,
  userId: string,
  acciones: AccionEntrada[],
  calendarios: Calendario[],
  origen: "voz" | "claude" | "app",
  crearEnStoka?: CrearEnStoka,
): Promise<ResultadoGuardar> {
  const res: ResultadoGuardar = { eventos: [], pendientes: [], otros: [], errores: [] };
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

    // Cambiar o sacar algo que ya está (solo eventos propios de este usuario).
    if (a.tipo === "mover" || a.tipo === "borrar") {
      if (!a.evento_id) {
        res.errores.push(`«${titulo}»: no sé cuál es en tu agenda.`);
        continue;
      }
      const { data: ev } = await sb.from("eventos").select("id,inicio,fin,rrule").eq("id", a.evento_id).eq("user_id", userId).maybeSingle();
      if (!ev) {
        res.errores.push(`«${titulo}»: no lo encontré en tu agenda.`);
        continue;
      }
      if (a.tipo === "borrar") {
        const { error } = await sb.from("eventos").delete().eq("id", ev.id).eq("user_id", userId);
        if (error) res.errores.push(`«${titulo}»: ${error.message}`);
        else res.otros.push(`Borré «${titulo}»`);
        continue;
      }
      // Si se repite, se cambia la hora de toda la serie pero no el día en que arranca.
      // Sin día nuevo, queda el mismo día que tenía.
      const base = ev.rrule ? tiempos({ ...a, dia: hoyDe(ev.inicio) }) : tiempos(a, hoyDe(ev.inicio));
      const { error } = await sb
        .from("eventos")
        .update({ inicio: base.inicio.toISOString(), fin: base.fin.toISOString(), todo_el_dia: base.todoElDia })
        .eq("id", ev.id)
        .eq("user_id", userId);
      if (error) res.errores.push(`«${titulo}»: ${error.message}`);
      else res.otros.push(`Moví «${titulo}»`);
      continue;
    }

    // Reunión en STOKA OS.
    if (a.tipo === "evento" && a.destino === "stoka") {
      if (!crearEnStoka) {
        res.errores.push(`«${titulo}»: desde acá no puedo crear reuniones en STOKA.`);
        continue;
      }
      const t = tiempos(a);
      try {
        await crearEnStoka({ titulo, inicio: t.inicio, fin: t.todoElDia ? null : t.fin, todoElDia: t.todoElDia, lugar: a.lugar, notas: a.notas });
        res.otros.push(`Creé «${titulo}» en STOKA`);
      } catch (e) {
        res.errores.push(`«${titulo}»: ${(e as Error).message}`);
      }
      continue;
    }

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

    const { dia, inicio, fin, todoElDia } = tiempos(a);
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
        rrule: reglaRepeticion(a.repetir, inicio, dia, { dias: a.dias_semana, hasta: a.repetir_hasta }),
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
