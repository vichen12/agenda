// Claude ordena lo que dictás y arma tu semana. Nunca guarda nada: devuelve una propuesta que vos
// confirmás en la app (o que Claude Duet confirma con vos en la charla).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { fmtDiaLargo, fmtHora, hoy, horaClave, diaClave } from "./tiempo";
import type { Calendario, Hueco, ItemAgenda, PendienteFila } from "./tipos";

const MODELO = "claude-opus-5-5";

export class SinClaveClaude extends Error {
  constructor() {
    super("Falta la clave de Claude (ANTHROPIC_API_KEY).");
  }
}

function cliente() {
  if (!process.env.ANTHROPIC_API_KEY) throw new SinClaveClaude();
  return new Anthropic();
}

// ───────────────────────── dictado

export const AccionSchema = z.object({
  tipo: z.enum(["evento", "ocupado", "descanso", "pendiente", "mover", "borrar"]),
  evento_id: z.string().nullable().describe("Solo mover/borrar: el id de un evento propio de su agenda (el que va entre [id:…])"),
  destino: z.enum(["personal", "stoka"]).describe("Solo eventos: 'stoka' si es una reunión de STOKA (del trabajo en STOKA) y la quiere en la agenda de STOKA OS; si no, 'personal'"),
  titulo: z.string(),
  dia: z.string().nullable().describe("AAAA-MM-DD. Para pendientes sin fecha: null"),
  desde: z.string().nullable().describe("HH:MM en hora de Mendoza, o null si es todo el día o un pendiente"),
  hasta: z.string().nullable().describe("HH:MM, o null"),
  todo_el_dia: z.boolean(),
  repetir: z
    .enum(["no", "diario", "semanal", "lunes_a_viernes", "fines_de_semana", "dias", "mensual"])
    .describe("Si se repite. 'dias' = solo algunos días de la semana (van en dias_semana)"),
  dias_semana: z
    .array(z.enum(["lu", "ma", "mi", "ju", "vi", "sa", "do"]))
    .nullable()
    .describe("Solo si repetir es 'dias': qué días de la semana (por ejemplo ['ma','ju'])"),
  repetir_hasta: z.string().nullable().describe("AAAA-MM-DD: último día en que se repite, o null si sigue siempre"),
  calendario: z.string().nullable().describe("Nombre exacto de uno de los calendarios propios, o null"),
  lugar: z.string().nullable(),
  notas: z.string().nullable(),
  prioridad: z.enum(["alta", "media", "baja"]).nullable().describe("Solo pendientes"),
  duracion_min: z.number().int().nullable().describe("Solo pendientes: cuánto lleva"),
  aviso_min: z.number().int().nullable().describe("Minutos antes para avisar; null = el de siempre (60)"),
});
export type Accion = z.infer<typeof AccionSchema>;

const DictadoSchema = z.object({
  respuesta: z.string().describe("Una o dos frases para Vichen, en castellano rioplatense con voseo"),
  acciones: z.array(AccionSchema),
});
export type Dictado = z.infer<typeof DictadoSchema>;

function resumenAgenda(items: ItemAgenda[]): string {
  if (!items.length) return "(nada cargado)";
  let dia = "";
  const lineas: string[] = [];
  for (const it of items) {
    const d = diaClave(new Date(it.inicio));
    if (d !== dia) {
      dia = d;
      lineas.push(`${fmtDiaLargo(d)} (${d}):`);
    }
    const hora = it.todoElDia ? "todo el día" : `${fmtHora(new Date(it.inicio))}-${fmtHora(new Date(it.fin))}`;
    const id = it.origen === "propio" && it.filaId ? ` [id:${it.filaId}${it.repite ? ", se repite" : ""}]` : "";
    lineas.push(`  - ${hora} ${it.titulo} [${it.calendario.nombre}${it.tipo === "descanso" ? ", descanso" : ""}]${id}`);
  }
  return lineas.join("\n");
}

const SISTEMA_DICTADO = `Sos la agenda personal de Vichen (Vincenzo), estudiante de ingeniería y administrador de STOKA, en Mendoza, Argentina.
Te dicta por voz cosas sueltas ("che, el jueves tengo dentista a las 5", "el finde no me pongas nada", "tengo que llamar al contador").
Convertí lo que dice en acciones para su agenda:
- "evento": algo con día y hora (reunión, turno, clase, salida).
- "ocupado": tiempo tomado sin más detalle ("el martes a la tarde estoy ocupado").
- "descanso": tiempo que quiere proteger para descansar ("el sábado no quiero nada", "el domingo libre").
- "pendiente": algo para hacer sin hora fija ("tengo que…", "acordarme de…"). Si nombra un día límite, va en "dia".
Reglas:
- Las horas son de Mendoza. "a las 5" un día de semana suele ser 17:00; usá el sentido común y la agenda que ya tiene.
- Si no dice cuándo termina un evento, poné una hora de duración. Si dice "a la mañana", "a la tarde" o "a la noche" sin hora, usá 09:00-13:00, 14:00-19:00 o 20:00-23:00.
- Días relativos ("mañana", "el jueves", "la semana que viene") se calculan desde la fecha de hoy que te paso. "El jueves" es el próximo jueves (hoy incluido si hoy es jueves y la hora no pasó).
- Si pregunta algo ("¿qué tengo mañana?", "¿cuándo estoy libre?"), contestá en "respuesta" mirando su agenda y no inventes acciones.
- Para cambiar algo que ya está ("movela a las 11", "pasá el dentista al viernes"), usá "mover" con su evento_id y el nuevo dia/desde/hasta (lo que no cambia, repetilo igual). Para sacarlo ("borrá la de mañana"), usá "borrar" con su evento_id. En "titulo" poné el nombre del evento. Solo se pueden mover o borrar los que tienen [id:…]; las reuniones de STOKA se cambian en STOKA OS: decilo en "respuesta".
- "destino": "stoka" cuando es una reunión de trabajo de STOKA ("agendá en STOKA…", "reunión con un cliente de STOKA"); si no está claro, "personal" (él lo puede cambiar antes de confirmar).
- Cosas que se repiten ("todos los días de 7 a 8 gimnasio", "los martes y jueves inglés de 19 a 20", "de lunes a viernes facultad a la mañana", "todos los días hasta fin de mes"): un solo "evento" con "repetir" (diario, lunes_a_viernes, fines_de_semana, semanal, mensual, o "dias" con "dias_semana"), y "repetir_hasta" si dice hasta cuándo. "dia" es la primera vez: hoy si todavía no pasó la hora, si no el próximo día que corresponda.
- No inventes datos que no dijo. Si algo es ambiguo, elegí lo más probable y aclaralo en "respuesta".
- "respuesta" es corta, cálida y en voseo: qué vas a cargar o la respuesta a su pregunta. Sin emojis.`;

export async function interpretarDictado(params: {
  texto: string;
  ahora: Date;
  calendarios: Calendario[];
  agenda: ItemAgenda[];
}): Promise<Dictado> {
  const propios = params.calendarios.filter((c) => c.tipo === "propio").map((c) => c.nombre);
  const contexto = `Hoy es ${fmtDiaLargo(hoy(params.ahora))} (${hoy(params.ahora)}), son las ${horaClave(params.ahora)}.
Calendarios propios: ${propios.join(", ") || "Personal"}.
Su agenda de las próximas dos semanas:
${resumenAgenda(params.agenda)}`;

  const r = await cliente().beta.messages.parse({
    model: MODELO,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(DictadoSchema) },
    system: SISTEMA_DICTADO,
    messages: [{ role: "user", content: `${contexto}\n\nLo que dictó:\n"""${params.texto}"""` }],
  });
  if (r.stop_reason === "refusal") throw new Error("Claude no pudo procesar ese dictado.");
  if (!r.parsed_output) throw new Error("Claude devolvió algo que no entendí. Probá de nuevo.");
  return r.parsed_output;
}

// ───────────────────────── armar la semana

const PlanSchema = z.object({
  comentario: z.string().describe("Dos o tres frases para Vichen sobre el plan, en voseo"),
  bloques: z.array(
    z.object({
      pendiente_id: z.string(),
      dia: z.string().describe("AAAA-MM-DD"),
      desde: z.string().describe("HH:MM"),
      hasta: z.string().describe("HH:MM"),
      motivo: z.string().describe("Por qué ahí, en pocas palabras"),
    }),
  ),
  sin_lugar: z.array(z.string()).describe("ids de pendientes que no entraron"),
});
export type Plan = z.infer<typeof PlanSchema>;

const SISTEMA_PLAN = `Sos la agenda personal de Vichen. Le armás un plan para hacer sus pendientes en los huecos libres de su semana.
Reglas:
- Usá SOLO los huecos libres que te paso: nunca encimes nada, y respetá su descanso.
- Primero lo que vence antes y lo de prioridad alta. Lo que vence va antes de su fecha.
- Cada pendiente dura lo que dice "duracion_min" (podés redondear a bloques de 15 minutos).
- Dejá aire: no llenes un día de punta a punta, y no pongas más de 3 o 4 horas de pendientes por día.
- Si algo no entra, ponelo en "sin_lugar" y decilo en el comentario.
- Comentario corto, en voseo, sin emojis.`;

export async function planearSemana(params: {
  ahora: Date;
  pendientes: PendienteFila[];
  huecos: { dia: string; huecos: Hueco[] }[];
}): Promise<Plan> {
  const pend = params.pendientes.map((p) => ({
    id: p.id,
    titulo: p.titulo,
    prioridad: p.prioridad,
    vence: p.vence,
    duracion_min: p.duracion_min,
    notas: p.notas,
  }));
  const huecos = params.huecos
    .filter((d) => d.huecos.length)
    .map((d) => ({
      dia: `${d.dia} (${fmtDiaLargo(d.dia)})`,
      libres: d.huecos.map((h) => `${fmtHora(new Date(h.inicio))}-${fmtHora(new Date(h.fin))}`),
    }));
  const r = await cliente().beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // effort bajo: en Netlify las funciones cortan a los 10 s (26 s en planes pagos).
    output_config: { effort: "low", format: betaZodOutputFormat(PlanSchema) },
    system: SISTEMA_PLAN,
    messages: [
      {
        role: "user",
        content: `Hoy es ${fmtDiaLargo(hoy(params.ahora))}, ${horaClave(params.ahora)}.\nPendientes:\n${JSON.stringify(pend, null, 1)}\n\nHuecos libres:\n${JSON.stringify(huecos, null, 1)}`,
      },
    ],
  });
  if (r.stop_reason === "refusal") throw new Error("Claude no pudo armar el plan.");
  if (!r.parsed_output) throw new Error("Claude devolvió un plan que no entendí. Probá de nuevo.");
  const ids = new Set(params.pendientes.map((p) => p.id));
  return { ...r.parsed_output, bloques: r.parsed_output.bloques.filter((b) => ids.has(b.pendiente_id)) };
}

// ───────────────────────── resúmenes (hoy, semana, mes)

const ResumenSchema = z.object({
  titular: z.string().describe("Una frase que resume el período, en voseo"),
  partes: z.array(
    z.object({
      etiqueta: z.string().describe("La misma etiqueta del tramo que te paso"),
      texto: z.string().describe("Una o dos frases: qué tiene y cómo viene de tiempo"),
      ojo: z.string().nullable().describe("Algo a tener en cuenta (algo que vence, un día cargado, poco descanso), o null"),
    }),
  ),
  consejo: z.string().nullable().describe("Un consejo práctico y corto para organizarse, o null"),
});
export type Resumen = z.infer<typeof ResumenSchema>;

const SISTEMA_RESUMEN = `Sos la agenda personal de Vichen (estudiante de ingeniería, trabaja en STOKA). Le hacés un resumen claro de su día, su semana o su mes.
Reglas:
- Una parte en "partes" por cada tramo que te paso, en el mismo orden y con la misma etiqueta.
- Frases cortas y concretas, en castellano rioplatense con voseo, sin emojis.
- Nombrá las cosas por su nombre y con hora (en el mes alcanza con el día). Si un tramo está libre o es de descanso, decilo como algo bueno.
- No inventes nada que no esté en los datos.`;

export interface TramoResumen {
  etiqueta: string;
  items: ItemAgenda[];
  libreMin: number;
}

/** Lo que Claude recibe para resumir (también sirve de huella para no pedirlo dos veces). */
export function datosResumen(params: { ahora: Date; alcance: string; tramos: TramoResumen[]; pendientes: PendienteFila[] }) {
  return {
    hoy: hoy(params.ahora),
    alcance: params.alcance,
    tramos: params.tramos.map((t) => ({
      etiqueta: t.etiqueta,
      agenda: t.items.map((it) => ({
        cuando: it.todoElDia ? `${fmtDiaLargo(diaClave(new Date(it.inicio)))}, todo el día` : `${fmtDiaLargo(diaClave(new Date(it.inicio)))} ${fmtHora(new Date(it.inicio))}-${fmtHora(new Date(it.fin))}`,
        que: it.titulo,
        de: it.calendario.nombre,
        tipo: it.tipo === "descanso" || it.subtipo === "descanso" ? "descanso" : it.tipo,
        lugar: it.lugar ?? undefined,
      })),
      horas_libres: Math.round((t.libreMin / 60) * 10) / 10,
    })),
    pendientes: params.pendientes.map((p) => ({ que: p.titulo, vence: p.vence, prioridad: p.prioridad })),
  };
}

export async function resumir(datos: ReturnType<typeof datosResumen>, ahora: Date): Promise<Resumen> {
  const r = await cliente().beta.messages.parse({
    model: MODELO,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // effort bajo: en Netlify las funciones cortan a los 10 s.
    output_config: { effort: "low", format: betaZodOutputFormat(ResumenSchema) },
    system: SISTEMA_RESUMEN,
    messages: [
      {
        role: "user",
        content: `Ahora: ${fmtDiaLargo(hoy(ahora))}, ${horaClave(ahora)}. Resumen de: ${datos.alcance}.\nTramos:\n${JSON.stringify(datos.tramos, null, 1)}\n\nPendientes sin hacer:\n${JSON.stringify(datos.pendientes, null, 1)}`,
      },
    ],
  });
  if (r.stop_reason === "refusal") throw new Error("Claude no pudo hacer el resumen.");
  if (!r.parsed_output) throw new Error("Claude devolvió un resumen que no entendí. Probá de nuevo.");
  return r.parsed_output;
}

// ───────────────────────── chat

export interface MensajeChat {
  rol: "yo" | "claude";
  texto: string;
}

const SISTEMA_CHAT = `${SISTEMA_DICTADO}

Esto es un chat: Vichen te escribe o te habla. Puede preguntarte cosas de su agenda ("¿qué tengo hoy?", "¿cuándo estoy libre?", "¿qué me conviene hacer primero?") o pedirte que cargues cosas.
- Si pregunta, contestá en "respuesta" mirando su agenda y sus pendientes, y dejá "acciones" vacío.
- Si pide cargar algo, proponé las acciones: él las confirma antes de que se guarden.
- Podés usar dos o tres frases y una lista corta con guiones si ayuda. Sin emojis.`;

export async function conversar(params: {
  historial: MensajeChat[];
  ahora: Date;
  calendarios: Calendario[];
  agenda: ItemAgenda[];
  pendientes: PendienteFila[];
}): Promise<Dictado> {
  const propios = params.calendarios.filter((c) => c.tipo === "propio").map((c) => c.nombre);
  const pend = params.pendientes.map((p) => `- ${p.titulo}${p.vence ? ` (vence ${p.vence})` : ""}${p.prioridad === "alta" ? " [alta]" : ""}`).join("\n");
  const contexto = `Hoy es ${fmtDiaLargo(hoy(params.ahora))} (${hoy(params.ahora)}), son las ${horaClave(params.ahora)}.
Calendarios propios: ${propios.join(", ") || "Personal"}.
Su agenda de la última semana y las próximas dos:
${resumenAgenda(params.agenda)}

Sus pendientes sin hacer:
${pend || "(ninguno)"}`;
  // Los últimos mensajes; Claude necesita que empiece y termine con "user".
  const ultimos = params.historial.slice(-12);
  while (ultimos.length && ultimos[0].rol !== "yo") ultimos.shift();
  const messages = ultimos.map((m) => ({ role: m.rol === "yo" ? ("user" as const) : ("assistant" as const), content: m.texto }));
  const r = await cliente().beta.messages.parse({
    model: MODELO,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(DictadoSchema) },
    system: `${SISTEMA_CHAT}\n\n${contexto}`,
    messages,
  });
  if (r.stop_reason === "refusal") throw new Error("Claude no pudo contestar eso.");
  if (!r.parsed_output) throw new Error("Claude devolvió algo que no entendí. Probá de nuevo.");
  return r.parsed_output;
}
