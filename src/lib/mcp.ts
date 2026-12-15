// Conector para Claude (Claude Duet / claude.ai): leer tu agenda, ver huecos, cargar cosas,
// mover, borrar y tachar pendientes. Cada herramienta trabaja solo con los datos del dueño del token.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/v4";
import { guardarAcciones } from "./acciones";
import { AccionSchema } from "./claude";
import { cargarAgenda, cargarCalendarios, cargarPendientes } from "./datos";
import { huecosDelRango } from "./huecos";
import { porDia } from "./agenda";
import { diaClave, enZona, fmtDiaLargo, fmtHora, hoy, sumarDias } from "./tiempo";

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;

const texto = (s: string) => ({ content: [{ type: "text" as const, text: s }] });
const json = (o: unknown) => texto(JSON.stringify(o, null, 2));
const error = (s: string) => ({ content: [{ type: "text" as const, text: `Error: ${s}` }], isError: true });

function rango(desde?: string, hasta?: string, diasDefault = 7) {
  const d = desde && DIA.test(desde) ? desde : hoy();
  const h = hasta && DIA.test(hasta) ? hasta : sumarDias(d, diasDefault - 1);
  if (h < d) throw new Error("hasta es anterior a desde");
  if (sumarDias(d, 62) < h) throw new Error("El rango máximo es de 62 días");
  return { d, h };
}

export function crearServidorMcp(sb: SupabaseClient, userId: string): McpServer {
  const server = new McpServer(
    { name: "agenda-vichen", version: "1.0.0" },
    {
      instructions:
        "Agenda personal de Vichen (hora de Mendoza, Argentina). Junta sus eventos, su rutina fija, " +
        "las reuniones de STOKA (solo lectura) y otras agendas. Usá ver_agenda para saber qué tiene, " +
        "huecos_libres para encontrar tiempo y agregar para cargar eventos, tiempo ocupado, descanso o pendientes. " +
        "Antes de cargar algo que él no dijo con claridad, confirmalo con él.",
    },
  );

  server.registerTool(
    "ver_agenda",
    {
      title: "Ver la agenda",
      description:
        "Lo que tiene Vichen entre dos días (AAAA-MM-DD; por defecto hoy y los próximos 7 días): " +
        "eventos, descanso, rutina, reuniones de STOKA y otras agendas, día por día, más los pendientes abiertos.",
      inputSchema: { desde: z.string().optional(), hasta: z.string().optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ desde, hasta }) => {
      try {
        const { d, h } = rango(desde, hasta);
        const [ag, pend] = await Promise.all([cargarAgenda(sb, userId, d, h), cargarPendientes(sb, userId)]);
        const dias = [...porDia(ag.items, d, h)].map(([dia, items]) => ({
          dia,
          nombre: fmtDiaLargo(dia),
          items: items.map((it) => ({
            id: it.origen === "propio" ? it.filaId : undefined,
            titulo: it.titulo,
            cuando: it.todoElDia ? "todo el día" : `${fmtHora(new Date(it.inicio))}-${fmtHora(new Date(it.fin))}`,
            inicio: it.inicio,
            fin: it.fin,
            tipo: it.tipo,
            de: it.calendario.nombre,
            origen: it.origen,
            lugar: it.lugar ?? undefined,
            empresa: it.detalle ?? undefined,
            se_repite: it.repite || undefined,
          })),
        }));
        return json({
          dias,
          pendientes: pend.map((p) => ({ id: p.id, titulo: p.titulo, prioridad: p.prioridad, vence: p.vence, estado: p.estado, duracion_min: p.duracion_min })),
          avisos: ag.avisos.length ? ag.avisos : undefined,
        });
      } catch (e) {
        return error((e as Error).message);
      }
    },
  );

  server.registerTool(
    "huecos_libres",
    {
      title: "Huecos libres",
      description:
        "Ratos libres entre dos días (por defecto los próximos 7), dentro del horario en que Vichen acepta cosas " +
        "y sin pisar su descanso ni su rutina protegida. minimo_min: largo mínimo del hueco (default 30).",
      inputSchema: { desde: z.string().optional(), hasta: z.string().optional(), minimo_min: z.number().int().optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ desde, hasta, minimo_min }) => {
      try {
        const { d, h } = rango(desde, hasta);
        const ag = await cargarAgenda(sb, userId, d, h);
        const libres = huecosDelRango(d, h, ag.items, {
          desde: ag.prefs.dia_desde,
          hasta: ag.prefs.dia_hasta,
          minimoMin: minimo_min ?? 30,
          ahora: new Date(),
        });
        return json(
          libres.map((x) => ({
            dia: x.dia,
            nombre: fmtDiaLargo(x.dia),
            libres: x.huecos.map((hh) => `${fmtHora(new Date(hh.inicio))}-${fmtHora(new Date(hh.fin))} (${hh.minutos} min)`),
          })),
        );
      } catch (e) {
        return error((e as Error).message);
      }
    },
  );

  server.registerTool(
    "agregar",
    {
      title: "Cargar en la agenda",
      description:
        "Carga una o varias cosas. tipo: evento (día y hora), ocupado (tiempo tomado), descanso (tiempo protegido) " +
        "o pendiente (algo para hacer, con día límite opcional en 'dia'). Horas HH:MM de Mendoza. " +
        "repetir: no, diario, semanal, lunes_a_viernes, fines_de_semana, dias (con dias_semana, p. ej. ['ma','ju']) o mensual; repetir_hasta: AAAA-MM-DD o null. calendario: nombre de un calendario propio o null.",
      inputSchema: {
        acciones: z
          .array(
            AccionSchema.extend({
              tipo: z.enum(["evento", "ocupado", "descanso", "pendiente"]),
              evento_id: z.string().nullable().optional(),
              destino: z.enum(["personal", "stoka"]).optional(),
              dias_semana: z.array(z.enum(["lu", "ma", "mi", "ju", "vi", "sa", "do"])).nullable().optional(),
              repetir_hasta: z.string().nullable().optional(),
            }),
          )
          .min(1)
          .max(30),
      },
    },
    async ({ acciones }) => {
      try {
        const cals = await cargarCalendarios(sb, userId);
        const r = await guardarAcciones(sb, userId, acciones, cals, "claude");
        return json({
          cargado: [
            ...r.eventos.map((e) => `${e.titulo} — ${fmtDiaLargo(diaClave(new Date(e.inicio)))} ${e.todo_el_dia ? "todo el día" : fmtHora(new Date(e.inicio))} (id ${e.id})`),
            ...r.pendientes.map((p) => `Pendiente: ${p.titulo} (id ${p.id})`),
          ],
          errores: r.errores.length ? r.errores : undefined,
        });
      } catch (e) {
        return error((e as Error).message);
      }
    },
  );

  server.registerTool(
    "mover_evento",
    {
      title: "Mover un evento",
      description: "Cambia día y/u horario de un evento propio (id de ver_agenda). Horas HH:MM de Mendoza.",
      inputSchema: { id: z.string(), dia: z.string(), desde: z.string(), hasta: z.string() },
    },
    async ({ id, dia, desde, hasta }) => {
      if (!DIA.test(dia) || !HORA.test(desde) || !HORA.test(hasta)) return error("dia AAAA-MM-DD y horas HH:MM");
      const inicio = enZona(dia, desde);
      let fin = enZona(dia, hasta);
      if (fin <= inicio) fin = new Date(fin.getTime() + 86400000);
      const { data, error: e } = await sb
        .from("eventos")
        .update({ inicio: inicio.toISOString(), fin: fin.toISOString(), todo_el_dia: false })
        .eq("user_id", userId)
        .eq("id", id)
        .select("id,titulo")
        .maybeSingle();
      if (e) return error(e.message);
      if (!data) return error("No encontré ese evento (solo se pueden mover los propios).");
      return texto(`Movido: ${data.titulo}, ${fmtDiaLargo(dia)} de ${desde} a ${hasta}.`);
    },
  );

  server.registerTool(
    "borrar_evento",
    {
      title: "Borrar un evento",
      description: "Borra un evento propio (id de ver_agenda). Si se repite, borra toda la serie. Confirmalo con Vichen antes.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => {
      const { data, error: e } = await sb.from("eventos").delete().eq("user_id", userId).eq("id", id).select("titulo").maybeSingle();
      if (e) return error(e.message);
      if (!data) return error("No encontré ese evento.");
      return texto(`Borrado: ${data.titulo}.`);
    },
  );

  server.registerTool(
    "marcar_pendiente",
    {
      title: "Tachar o reabrir un pendiente",
      description: "estado: hecho (tachado) o bandeja (lo reabre).",
      inputSchema: { id: z.string(), estado: z.enum(["hecho", "bandeja"]) },
    },
    async ({ id, estado }) => {
      const { data, error: e } = await sb
        .from("pendientes")
        .update({ estado })
        .eq("user_id", userId)
        .eq("id", id)
        .select("titulo")
        .maybeSingle();
      if (e) return error(e.message);
      if (!data) return error("No encontré ese pendiente.");
      return texto(estado === "hecho" ? `Tachado: ${data.titulo}.` : `Reabierto: ${data.titulo}.`);
    },
  );

  return server;
}
