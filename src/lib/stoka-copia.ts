// La copia de STOKA en tu base: las pantallas leen de acá y nunca esperan a STOKA.
// La app la actualiza por detrás (POST /api/stoka/sincronizar) cuando tiene más de unos minutos.
import type { SupabaseClient } from "@supabase/supabase-js";
import { eventosStoka, stokaPorVariable } from "./stoka";
import { tokenStoka } from "./stoka-oauth";
import { supabaseAdmin } from "./supabase";
import { hoy, sumarDias } from "./tiempo";
import type { EventoExterno } from "./tipos";

// Una reunión nueva en STOKA tiene que aparecer enseguida: la copia se renueva si tiene más de 45 s.
export const VIEJA_MS = 45 * 1000;

export interface Copia {
  eventos: EventoExterno[];
  actualizado_at: string | null;
  error: string | null;
}

/** Lo guardado (una consulta). null si la tabla todavía no existe. */
export async function leerCopia(sb: SupabaseClient, userId: string): Promise<Copia | null> {
  const { data, error } = await sb.from("stoka_copia").select("eventos,actualizado_at,error").eq("user_id", userId).maybeSingle();
  if (error) return null;
  return { eventos: (data?.eventos as EventoExterno[]) ?? [], actualizado_at: data?.actualizado_at ?? null, error: data?.error ?? null };
}

/** Eventos guardados que caen en el rango. */
export function enRango(eventos: EventoExterno[], desde: Date, hasta: Date): EventoExterno[] {
  return eventos.filter((e) => new Date(e.inicio) < hasta && new Date(e.fin) > desde);
}

async function token(userId: string): Promise<string | null> {
  if (stokaPorVariable()) return process.env.STOKA_MCP_TOKEN!;
  return tokenStoka(supabaseAdmin(), userId);
}

export type ResultadoSync =
  | { estado: "sin_conexion" }
  | { estado: "al_dia"; actualizado_at: string }
  | { estado: "actualizado"; actualizado_at: string; cambio: boolean }
  | { estado: "error"; actualizado_at: string | null; error: string }
  | { estado: "falta_tabla" };

/** Trae de STOKA un mes para atrás y seis para adelante, y lo guarda. */
export async function sincronizar(sb: SupabaseClient, userId: string, forzar = false): Promise<ResultadoSync> {
  const copia = await leerCopia(sb, userId);
  if (!copia) return { estado: "falta_tabla" };
  if (!forzar && copia.actualizado_at && Date.now() - new Date(copia.actualizado_at).getTime() < VIEJA_MS) {
    return { estado: "al_dia", actualizado_at: copia.actualizado_at };
  }
  let t: string | null;
  try {
    t = await token(userId);
  } catch (e) {
    await sb.from("stoka_copia").upsert({ user_id: userId, eventos: copia.eventos, error: (e as Error).message }, { onConflict: "user_id" });
    return { estado: "error", actualizado_at: copia.actualizado_at, error: (e as Error).message };
  }
  if (!t) return { estado: "sin_conexion" };
  const h = hoy();
  const desde = sumarDias(h, -35);
  const hasta = sumarDias(h, 185);
  try {
    const eventos = await eventosStoka(desde, hasta, t);
    const ahora = new Date().toISOString();
    const cambio = JSON.stringify(eventos) !== JSON.stringify(copia.eventos);
    await sb.from("stoka_copia").upsert({ user_id: userId, eventos, desde, hasta, actualizado_at: ahora, error: null }, { onConflict: "user_id" });
    return { estado: "actualizado", actualizado_at: ahora, cambio };
  } catch (e) {
    const error = (e as Error).message || "STOKA no respondió";
    await sb.from("stoka_copia").upsert({ user_id: userId, eventos: copia.eventos, error }, { onConflict: "user_id" });
    return { estado: "error", actualizado_at: copia.actualizado_at, error };
  }
}
