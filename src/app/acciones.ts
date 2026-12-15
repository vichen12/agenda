"use server";
// Todo lo que cambia datos desde la app. Usa la sesión (RLS): nadie toca lo de otro.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod/v4";
import { guardarAcciones } from "@/lib/acciones";
import { crearEventoStoka } from "@/lib/stoka";
import { sincronizar } from "@/lib/stoka-copia";
import { AccionSchema, type Accion } from "@/lib/claude";
import { cargarCalendarios } from "@/lib/datos";
import { sesionApi } from "@/lib/sesion";
import { enZona, sumarDias } from "@/lib/tiempo";
import { hashToken, nuevoToken } from "@/lib/tokens";

type Res<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

async function conSesion() {
  const s = await sesionApi();
  if (!s) throw new Error("Tu sesión se cerró. Volvé a entrar.");
  return s;
}

function listo<T>(data?: T): Res<T> {
  revalidatePath("/", "layout");
  return { ok: true, data };
}
const falla = (e: unknown): Res<never> => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

const HORA = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/);
const DIA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// ───────────── eventos

const EventoInput = z.object({
  id: z.string().uuid().optional(),
  titulo: z.string().trim().min(1).max(200),
  tipo: z.enum(["evento", "ocupado", "descanso"]),
  dia: DIA,
  desde: HORA.nullable(),
  hasta: HORA.nullable(),
  todo_el_dia: z.boolean(),
  lugar: z.string().max(200).nullable(),
  notas: z.string().max(2000).nullable(),
  calendario_id: z.string().uuid().nullable(),
  aviso_min: z.number().int().min(0).max(10080).nullable(),
  repetir: z.enum(["no", "diario", "semanal", "lunes_a_viernes", "fines_de_semana", "dias", "mensual"]).optional(),
  dias_semana: z.array(z.enum(["lu", "ma", "mi", "ju", "vi", "sa", "do"])).max(7).nullable().optional(),
  repetir_hasta: DIA.nullable().optional(),
});

export async function guardarEvento(input: z.infer<typeof EventoInput>): Promise<Res> {
  try {
    const e = EventoInput.parse(input);
    const { sb, userId } = await conSesion();
    let inicio: Date, fin: Date;
    if (e.todo_el_dia || !e.desde) {
      inicio = enZona(e.dia);
      fin = enZona(sumarDias(e.dia, 1));
    } else {
      inicio = enZona(e.dia, e.desde);
      fin = e.hasta ? enZona(e.dia, e.hasta) : new Date(inicio.getTime() + 3600000);
      if (fin <= inicio) fin = new Date(fin.getTime() + 86400000);
    }
    const fila = {
      titulo: e.titulo,
      tipo: e.tipo,
      inicio: inicio.toISOString(),
      fin: fin.toISOString(),
      todo_el_dia: e.todo_el_dia || !e.desde,
      lugar: e.lugar || null,
      notas: e.notas || null,
      calendario_id: e.calendario_id,
      avisos_min: e.tipo !== "evento" || e.aviso_min === null ? [] : [e.aviso_min],
    };
    if (e.id) {
      const { error } = await sb.from("eventos").update(fila).eq("id", e.id).eq("user_id", userId);
      if (error) throw new Error(error.message);
    } else {
      const { reglaRepeticion } = await import("@/lib/acciones");
      const { error } = await sb
        .from("eventos")
        .insert({ ...fila, user_id: userId, origen: "app", rrule: reglaRepeticion(e.repetir ?? "no", inicio, e.dia, { dias: e.dias_semana, hasta: e.repetir_hasta }) });
      if (error) throw new Error(error.message);
    }
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function borrarEvento(id: string): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("eventos").delete().eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

// ───────────── voz

export async function cargarDictado(acciones: Accion[]): Promise<Res<{ cargados: number; errores: string[] }>> {
  try {
    const lista = z.array(AccionSchema).max(30).parse(acciones);
    const { sb, userId } = await conSesion();
    const cals = await cargarCalendarios(sb, userId);
    // Reuniones para STOKA: se crean en STOKA OS con tu conexión y después se actualiza la copia.
    let enStoka = false;
    const crearEnStoka = async (e: Parameters<typeof crearEventoStoka>[1]) => {
      const { tokenStoka } = await import("@/lib/stoka-oauth");
      const { supabaseAdmin } = await import("@/lib/supabase");
      const token = process.env.STOKA_MCP_TOKEN || (await tokenStoka(supabaseAdmin(), userId));
      if (!token) throw new Error("STOKA no está conectado: conectalo en Ajustes.");
      await crearEventoStoka(token, e);
      enStoka = true;
    };
    const r = await guardarAcciones(sb, userId, lista, cals, "voz", crearEnStoka);
    if (enStoka) await sincronizar(sb, userId, true).catch(() => {});
    return listo({ cargados: r.eventos.length + r.pendientes.length + r.otros.length, errores: r.errores });
  } catch (err) {
    return falla(err);
  }
}

// ───────────── pendientes

const PendienteInput = z.object({
  id: z.string().uuid().optional(),
  titulo: z.string().trim().min(1).max(200),
  prioridad: z.enum(["alta", "media", "baja"]),
  vence: DIA.nullable(),
  duracion_min: z.number().int().min(5).max(600),
  notas: z.string().max(2000).nullable(),
  calendario_id: z.string().uuid().nullable(),
});

export async function guardarPendiente(input: z.infer<typeof PendienteInput>): Promise<Res> {
  try {
    const p = PendienteInput.parse(input);
    const { sb, userId } = await conSesion();
    const fila = { ...p, notas: p.notas || null };
    delete (fila as { id?: string }).id;
    const q = p.id
      ? sb.from("pendientes").update(fila).eq("id", p.id).eq("user_id", userId)
      : sb.from("pendientes").insert({ ...fila, user_id: userId });
    const { error } = await q;
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function marcarPendiente(id: string, estado: "bandeja" | "hecho"): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("pendientes").update({ estado }).eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function borrarPendiente(id: string): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("pendientes").delete().eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

const BloquePlan = z.object({ pendiente_id: z.string().uuid(), dia: DIA, desde: HORA, hasta: HORA });

/** Agenda los bloques del plan que aceptaste: cada pendiente pasa a "planeado" con su evento. */
export async function aceptarPlan(bloques: z.infer<typeof BloquePlan>[]): Promise<Res<{ agendados: number }>> {
  try {
    const lista = z.array(BloquePlan).max(60).parse(bloques);
    const { sb, userId } = await conSesion();
    const ids = [...new Set(lista.map((b) => b.pendiente_id))];
    const { data: pend, error: e1 } = await sb
      .from("pendientes")
      .select("id,titulo,calendario_id,notas")
      .eq("user_id", userId)
      .in("id", ids);
    if (e1) throw new Error(e1.message);
    const porId = new Map((pend ?? []).map((p) => [p.id, p]));
    const filas = lista
      .filter((b) => porId.has(b.pendiente_id))
      .map((b) => {
        const p = porId.get(b.pendiente_id)!;
        const inicio = enZona(b.dia, b.desde);
        let fin = enZona(b.dia, b.hasta);
        if (fin <= inicio) fin = new Date(inicio.getTime() + 30 * 60000);
        return {
          user_id: userId,
          titulo: p.titulo,
          notas: p.notas,
          tipo: "evento",
          inicio: inicio.toISOString(),
          fin: fin.toISOString(),
          calendario_id: p.calendario_id,
          avisos_min: [10],
          origen: "plan",
          pendiente_id: p.id,
        };
      });
    if (!filas.length) return listo({ agendados: 0 });
    const { error: e2 } = await sb.from("eventos").insert(filas);
    if (e2) throw new Error(e2.message);
    const { error: e3 } = await sb.from("pendientes").update({ estado: "planeado" }).eq("user_id", userId).in("id", ids);
    if (e3) throw new Error(e3.message);
    return listo({ agendados: filas.length });
  } catch (err) {
    return falla(err);
  }
}

// ───────────── calendarios

export async function agregarCalendarioIcs(nombre: string, url: string, color: string): Promise<Res> {
  try {
    const d = z
      .object({
        nombre: z.string().trim().min(1).max(60),
        url: z.string().trim().regex(/^(https|webcal):\/\/\S+$/i, "El link tiene que empezar con https:// o webcal://"),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      })
      .parse({ nombre, url, color });
    const { sb, userId } = await conSesion();
    const { bajarIcs } = await import("@/lib/ics");
    await bajarIcs(d.url).catch(() => {
      throw new Error("No pude leer ese link. Revisá que sea el link .ics (en Google Calendar: «Dirección secreta en formato iCal»).");
    });
    const { error } = await sb
      .from("calendarios")
      .insert({ user_id: userId, nombre: d.nombre, ics_url: d.url, color: d.color, tipo: "ics", orden: 10 });
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function agregarCalendarioPropio(nombre: string, color: string): Promise<Res> {
  try {
    const n = z.string().trim().min(1).max(60).parse(nombre);
    const c = z.string().regex(/^#[0-9a-fA-F]{6}$/).parse(color);
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("calendarios").insert({ user_id: userId, nombre: n, color: c, tipo: "propio", orden: 5 });
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function cambiarCalendario(id: string, cambios: { visible?: boolean; color?: string; nombre?: string }): Promise<Res> {
  try {
    const c = z
      .object({ visible: z.boolean().optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), nombre: z.string().trim().min(1).max(60).optional() })
      .parse(cambios);
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("calendarios").update(c).eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function borrarCalendario(id: string): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("calendarios").delete().eq("id", id).eq("user_id", userId).neq("tipo", "stoka");
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

// ───────────── rutina

const RutinaInput = z.object({
  titulo: z.string().trim().min(1).max(80),
  tipo: z.enum(["descanso", "facultad", "trabajo", "deporte", "otro"]),
  dias: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  desde: HORA,
  hasta: HORA,
  proteger: z.boolean(),
});

export async function agregarRutina(input: z.infer<typeof RutinaInput>): Promise<Res> {
  try {
    const r = RutinaInput.parse(input);
    if (r.desde === r.hasta) throw new Error("El horario no puede empezar y terminar igual.");
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("rutina").insert({ ...r, dias: [...new Set(r.dias)].sort(), user_id: userId });
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function borrarRutina(id: string): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("rutina").delete().eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

// ───────────── preferencias

export async function guardarPrefs(p: { dia_desde?: string; dia_hasta?: string; aviso_noche?: string | null; stoka_visible?: boolean }): Promise<Res> {
  try {
    const d = z
      .object({ dia_desde: HORA.optional(), dia_hasta: HORA.optional(), aviso_noche: HORA.nullable().optional(), stoka_visible: z.boolean().optional() })
      .parse(p);
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("preferencias").upsert({ user_id: userId, ...d }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

// ───────────── conexiones (Claude y widget)

export async function crearConexion(nombre: string, alcance: "claude" | "widget", reemplazar = false): Promise<Res<{ token: string }>> {
  try {
    const n = z.string().trim().min(1).max(60).parse(nombre);
    const a = z.enum(["claude", "widget"]).parse(alcance);
    const { sb, userId } = await conSesion();
    // «Cambiar dirección»: la vieja deja de andar en el acto.
    if (reemplazar) {
      const { error } = await sb.from("conexiones").update({ revocada: true }).eq("user_id", userId).eq("alcance", a).eq("nombre", n).eq("revocada", false);
      if (error) throw new Error(error.message);
    }
    const token = nuevoToken(a === "claude" ? "cl" : "wg");
    const { error } = await sb.from("conexiones").insert({ user_id: userId, nombre: n, alcance: a, token_hash: hashToken(token) });
    if (error) throw new Error(error.message);
    return listo({ token });
  } catch (err) {
    return falla(err);
  }
}

export async function revocarConexion(id: string): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("conexiones").update({ revocada: true }).eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

// ───────────── avisos

export async function guardarSuscripcion(s: { endpoint: string; p256dh: string; auth: string; dispositivo?: string }): Promise<Res> {
  try {
    const d = z
      .object({ endpoint: z.string().url(), p256dh: z.string().min(10), auth: z.string().min(5), dispositivo: z.string().max(80).optional() })
      .parse(s);
    const { sb, userId } = await conSesion();
    const { error } = await sb.from("push_suscripciones").upsert({ ...d, user_id: userId }, { onConflict: "endpoint" });
    if (error) throw new Error(error.message);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

export async function borrarSuscripcion(endpoint: string): Promise<Res> {
  try {
    const { sb, userId } = await conSesion();
    await sb.from("push_suscripciones").delete().eq("endpoint", endpoint).eq("user_id", userId);
    return listo();
  } catch (err) {
    return falla(err);
  }
}

// ───────────── sesión

export async function entrar(_: unknown, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Completá mail y contraseña." };
  const { supabaseServidor } = await import("@/lib/supabase");
  const sb = await supabaseServidor();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: "Mail o contraseña incorrectos." };
  const { usuarioPermitido } = await import("@/lib/env");
  if (!usuarioPermitido(data.user?.email)) {
    await sb.auth.signOut();
    return { error: "Esta cuenta no tiene acceso a la agenda." };
  }
  redirect("/");
}

export async function salir() {
  const { supabaseServidor } = await import("@/lib/supabase");
  const sb = await supabaseServidor();
  await sb.auth.signOut();
  redirect("/login");
}

// ───────────── STOKA

export async function desconectarStoka(): Promise<Res> {
  try {
    const { userId } = await conSesion();
    const { supabaseAdmin } = await import("@/lib/supabase");
    const { desconectar } = await import("@/lib/stoka-oauth");
    await desconectar(supabaseAdmin(), userId);
    await supabaseAdmin().from("stoka_copia").delete().eq("user_id", userId);
    return listo();
  } catch (err) {
    return falla(err);
  }
}
