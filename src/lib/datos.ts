// Carga de datos del lado del servidor. Recibe el cliente de Supabase (con sesión o admin) y el
// userId, y SIEMPRE filtra por user_id: así la misma función sirve para la app y para Claude.
import type { SupabaseClient } from "@supabase/supabase-js";
import { construirAgenda } from "./agenda";
import { bajarIcs, eventosDeIcs } from "./ics";
import { eventosStoka, stokaPorVariable } from "./stoka";
import { tokenStoka } from "./stoka-oauth";
import { supabaseAdmin } from "./supabase";
import { enZona, sumarDias } from "./tiempo";
import {
  COLOR_PROPIO,
  COLOR_STOKA,
  PREFERENCIAS_DEFAULT,
  type Calendario,
  type EventoExterno,
  type EventoFila,
  type ItemAgenda,
  type PendienteFila,
  type Preferencias,
  type RutinaFila,
} from "./tipos";

const COLS_EVENTO = "id,calendario_id,titulo,notas,lugar,tipo,inicio,fin,todo_el_dia,rrule,avisos_min,origen,pendiente_id";
const COLS_PENDIENTE = "id,calendario_id,titulo,notas,prioridad,vence,duracion_min,estado,hecho_at,created_at";

export interface AgendaCargada {
  items: ItemAgenda[];
  calendarios: Calendario[];
  rutina: RutinaFila[];
  prefs: Preferencias;
  /** Fuentes que no se pudieron leer (STOKA caída, link .ics roto…). La agenda sigue igual. */
  avisos: string[];
}

/** La primera vez: calendario Personal y el de STOKA. */
export async function asegurarInicio(sb: SupabaseClient, userId: string): Promise<void> {
  const { count } = await sb.from("calendarios").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) > 0) return;
  // La base no deja repetir nombres: si dos pedidos llegan juntos, el segundo no duplica nada.
  await sb.from("calendarios").upsert(
    [
      { user_id: userId, nombre: "Personal", color: COLOR_PROPIO, tipo: "propio", orden: 0 },
      { user_id: userId, nombre: "STOKA", color: COLOR_STOKA, tipo: "stoka", orden: 1 },
    ],
    { onConflict: "user_id,nombre", ignoreDuplicates: true },
  );
  await sb.from("preferencias").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
}

export async function cargarCalendarios(sb: SupabaseClient, userId: string): Promise<Calendario[]> {
  const leer = () => sb.from("calendarios").select("id,nombre,color,tipo,ics_url,visible,orden").eq("user_id", userId).order("orden");
  let { data, error } = await leer();
  if (error) throw new Error(error.message);
  // La primera vez no hay ninguno: se crean y se vuelven a leer (una sola vez en la vida).
  if (!data?.length) {
    await asegurarInicio(sb, userId);
    ({ data, error } = await leer());
    if (error) throw new Error(error.message);
  }
  return (data ?? []) as Calendario[];
}

export async function cargarPrefs(sb: SupabaseClient, userId: string): Promise<Preferencias> {
  const { data } = await sb
    .from("preferencias")
    .select("dia_desde,dia_hasta,aviso_noche,stoka_visible")
    .eq("user_id", userId)
    .maybeSingle();
  return data ? { ...PREFERENCIAS_DEFAULT, ...(data as Preferencias) } : PREFERENCIAS_DEFAULT;
}

export async function cargarRutina(sb: SupabaseClient, userId: string): Promise<RutinaFila[]> {
  const { data, error } = await sb.from("rutina").select("id,titulo,tipo,dias,desde,hasta,proteger").eq("user_id", userId).order("desde");
  if (error) throw new Error(error.message);
  return (data ?? []) as RutinaFila[];
}

export async function cargarPendientes(
  sb: SupabaseClient,
  userId: string,
  estados: PendienteFila["estado"][] = ["bandeja", "planeado"],
): Promise<PendienteFila[]> {
  const { data, error } = await sb
    .from("pendientes")
    .select(COLS_PENDIENTE)
    .eq("user_id", userId)
    .in("estado", estados)
    .order("vence", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as PendienteFila[];
}

export async function cargarAgenda(
  sb: SupabaseClient,
  userId: string,
  desde: string,
  hasta: string,
): Promise<AgendaCargada> {
  const ini = enZona(desde).toISOString();
  const fin = enZona(sumarDias(hasta, 1)).toISOString();
  const [calendarios, prefs, rutina, evs] = await Promise.all([
    cargarCalendarios(sb, userId),
    cargarPrefs(sb, userId),
    cargarRutina(sb, userId),
    sb
      .from("eventos")
      .select(COLS_EVENTO)
      .eq("user_id", userId)
      .or(`and(inicio.lt.${fin},fin.gt.${ini}),and(rrule.not.is.null,inicio.lt.${fin})`),
  ]);
  if (evs.error) throw new Error(evs.error.message);

  const avisos: string[] = [];
  const stokaCal = calendarios.find((c) => c.tipo === "stoka");
  const quiereStoka = prefs.stoka_visible && (!stokaCal || stokaCal.visible);
  const tareasExternas: Promise<void>[] = [];
  let stoka: EventoExterno[] = [];
  if (quiereStoka) {
    tareasExternas.push(
      stokaConMemoria(userId, desde, hasta)
        .then((e) => void (stoka = e))
        .catch((e: Error) => void avisos.push(e.message === "lento" ? "STOKA está tardando: en un ratito aparecen tus reuniones." : "No pude leer la agenda de STOKA ahora.")),
    );
  }
  const ics: { calendario: Calendario; eventos: EventoExterno[] }[] = [];
  for (const c of calendarios.filter((x) => x.tipo === "ics" && x.visible && x.ics_url)) {
    tareasExternas.push(
      bajarIcs(c.ics_url!)
        .then((texto) => void ics.push({ calendario: c, eventos: eventosDeIcs(texto, new Date(ini), new Date(fin)) }))
        .catch(() => void avisos.push(`No pude leer la agenda «${c.nombre}».`)),
    );
  }
  await Promise.all(tareasExternas);

  const items = construirAgenda({
    desde,
    hasta,
    calendarios,
    eventos: (evs.data ?? []) as EventoFila[],
    rutina,
    stoka,
    ics,
  });
  return { items, calendarios, rutina, prefs, avisos };
}

/** Token para leer STOKA: el de la variable (si hay) o el de «Conectar STOKA». */
async function tokenParaStoka(userId: string): Promise<string | null> {
  if (stokaPorVariable()) return process.env.STOKA_MCP_TOKEN!;
  let admin;
  try {
    admin = supabaseAdmin();
  } catch {
    return null; // sin clave secreta configurada: STOKA no se muestra, la agenda sigue
  }
  return tokenStoka(admin, userId); // si la conexión venció, tira y la agenda muestra el aviso
}

// ───────────────────────── memoria de STOKA
// Pedirle a STOKA OS son tres viajes (iniciar, avisar, pedir eventos) por cada pantalla. Se guarda
// lo que trajo unos minutos en la memoria del servidor; si está vencido se muestra lo guardado y se
// actualiza por detrás. Si no hay nada guardado, se espera como mucho 3 segundos.
const MEMORIA_MS = 3 * 60 * 1000;
const ESPERA_MS = 3000;
const memoriaStoka = new Map<string, { hasta: number; eventos: EventoExterno[] }>();
const enCurso = new Map<string, Promise<EventoExterno[]>>();
const tokens = new Map<string, { token: string | null; hasta: number }>();

async function tokenRapido(userId: string): Promise<string | null> {
  const t = tokens.get(userId);
  if (t && t.hasta > Date.now()) return t.token;
  const token = await tokenParaStoka(userId);
  tokens.set(userId, { token, hasta: Date.now() + 5 * 60 * 1000 });
  return token;
}

function pedirStoka(userId: string, desde: string, hasta: string): Promise<EventoExterno[]> {
  const clave = `${userId}|${desde}|${hasta}`;
  const ya = enCurso.get(clave);
  if (ya) return ya;
  const p = tokenRapido(userId)
    .then((token) => eventosStoka(desde, hasta, token))
    .then((eventos) => {
      memoriaStoka.set(clave, { hasta: Date.now() + MEMORIA_MS, eventos });
      if (memoriaStoka.size > 200) memoriaStoka.delete(memoriaStoka.keys().next().value!);
      return eventos;
    })
    .catch((e) => {
      tokens.delete(userId); // por si el token venció: la próxima vez se vuelve a leer
      throw e;
    })
    .finally(() => enCurso.delete(clave));
  enCurso.set(clave, p);
  return p;
}

export async function stokaConMemoria(userId: string, desde: string, hasta: string): Promise<EventoExterno[]> {
  const clave = `${userId}|${desde}|${hasta}`;
  const guardado = memoriaStoka.get(clave);
  if (guardado) {
    if (guardado.hasta < Date.now()) pedirStoka(userId, desde, hasta).catch(() => {});
    return guardado.eventos;
  }
  const pedido = pedirStoka(userId, desde, hasta);
  return Promise.race([pedido, new Promise<never>((_, no) => setTimeout(() => no(new Error("lento")), ESPERA_MS))]);
}

/** Después de conectar o desconectar STOKA: que no quede nada viejo en memoria. */
export function olvidarStoka(userId: string) {
  tokens.delete(userId);
  for (const k of memoriaStoka.keys()) if (k.startsWith(userId)) memoriaStoka.delete(k);
}
