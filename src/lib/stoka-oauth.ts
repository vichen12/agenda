// OAuth contra STOKA OS (el mismo que usa Claude): registro dinámico, PKCE S256 y refresh que rota.
// Los tokens viven en conexion_stoka y solo los toca el servidor con la clave secreta.
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const STOKA_ORIGEN_DEFAULT = "https://stoka-os.vercel.app";

export function origenStoka(): string {
  const mcp = process.env.STOKA_MCP_URL;
  return mcp ? new URL(mcp).origin : STOKA_ORIGEN_DEFAULT;
}

interface Metadata {
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint?: string;
}

async function metadata(origen: string): Promise<Metadata> {
  const r = await fetch(`${origen}/.well-known/oauth-authorization-server`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("STOKA OS no respondió.");
  const m = (await r.json()) as Metadata;
  // Los endpoints tienen que ser del mismo STOKA OS.
  for (const u of [m.authorization_endpoint, m.token_endpoint, m.registration_endpoint].filter(Boolean) as string[]) {
    if (new URL(u).origin !== origen) throw new Error("STOKA OS devolvió direcciones de otro sitio.");
  }
  return m;
}

const b64url = (b: Buffer) => b.toString("base64url");

/** Arma la dirección para autorizar en STOKA OS y guarda lo necesario para el regreso. */
export async function empezarConexion(admin: SupabaseClient, userId: string, origenAgenda: string): Promise<string> {
  const origen = origenStoka();
  const m = await metadata(origen);
  const redirectUri = `${origenAgenda}/api/stoka/callback`;
  const { data: previa } = await admin.from("conexion_stoka").select("client_id,redirect_uri,servidor").eq("user_id", userId).maybeSingle();
  let clientId = previa?.servidor === origen && previa?.redirect_uri === redirectUri ? previa.client_id : null;
  if (!clientId) {
    if (!m.registration_endpoint) throw new Error("STOKA OS no permite registrar la agenda.");
    const r = await fetch(m.registration_endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "Agenda de Vichen", redirect_uris: [redirectUri], token_endpoint_auth_method: "none" }),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(
        j?.error === "invalid_redirect_uri"
          ? "STOKA OS todavía no tiene habilitada la dirección de esta agenda."
          : "STOKA OS no aceptó registrar la agenda.",
      );
    }
    clientId = j.client_id as string;
  }
  const verificador = b64url(randomBytes(48));
  const estado = b64url(randomBytes(24));
  const desafio = b64url(createHash("sha256").update(verificador).digest());
  const { error } = await admin.from("conexion_stoka").upsert(
    {
      user_id: userId,
      servidor: origen,
      client_id: clientId,
      redirect_uri: redirectUri,
      estado_oauth: estado,
      verificador,
      pedido_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(error.message);
  const url = new URL(m.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId!,
    redirect_uri: redirectUri,
    code_challenge: desafio,
    code_challenge_method: "S256",
    state: estado,
    scope: "crm:read",
    resource: `${origen}/api/mcp`,
  }).toString();
  return url.toString();
}

async function pedirToken(origen: string, cuerpo: Record<string, string>) {
  const m = await metadata(origen);
  const r = await fetch(m.token_endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(cuerpo).toString(),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("STOKA OS no dio acceso.");
  return j as { access_token: string; refresh_token?: string; expires_in?: number };
}

/** Vuelta de STOKA OS: cambia el código por los tokens. */
export async function terminarConexion(admin: SupabaseClient, userId: string, code: string, estado: string): Promise<void> {
  const { data: c } = await admin.from("conexion_stoka").select("*").eq("user_id", userId).maybeSingle();
  if (!c || !c.estado_oauth || c.estado_oauth !== estado) throw new Error("La autorización no coincide. Probá de nuevo.");
  if (!c.pedido_at || Date.now() - new Date(c.pedido_at).getTime() > 15 * 60000) throw new Error("La autorización tardó demasiado. Probá de nuevo.");
  const t = await pedirToken(c.servidor, {
    grant_type: "authorization_code",
    code,
    code_verifier: c.verificador,
    client_id: c.client_id,
    redirect_uri: c.redirect_uri,
  });
  const { error } = await admin
    .from("conexion_stoka")
    .update({
      access_token: t.access_token,
      refresh_token: t.refresh_token ?? null,
      access_vence: new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString(),
      conectado_at: new Date().toISOString(),
      estado_oauth: null,
      verificador: null,
      ultimo_error: null,
    })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/** Token vigente para hablar con STOKA OS (renueva si hace falta). null si no está conectado. */
export async function tokenStoka(admin: SupabaseClient, userId: string): Promise<string | null> {
  const { data: c } = await admin
    .from("conexion_stoka")
    .select("servidor,client_id,access_token,access_vence,refresh_token")
    .eq("user_id", userId)
    .maybeSingle();
  if (!c?.access_token) return null;
  if (c.access_vence && new Date(c.access_vence).getTime() - Date.now() > 120000) return c.access_token;
  if (!c.refresh_token) throw new Error("La conexión con STOKA venció. Reconectala en Ajustes.");
  try {
    const t = await pedirToken(c.servidor, { grant_type: "refresh_token", refresh_token: c.refresh_token, client_id: c.client_id });
    await admin
      .from("conexion_stoka")
      .update({
        access_token: t.access_token,
        refresh_token: t.refresh_token ?? c.refresh_token,
        access_vence: new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString(),
        ultimo_error: null,
      })
      .eq("user_id", userId);
    return t.access_token;
  } catch (e) {
    await admin.from("conexion_stoka").update({ ultimo_error: (e as Error).message }).eq("user_id", userId);
    throw new Error("La conexión con STOKA venció. Reconectala en Ajustes.");
  }
}

export async function estadoConexion(admin: SupabaseClient, userId: string) {
  const { data } = await admin.from("conexion_stoka").select("conectado_at,ultimo_error,refresh_token").eq("user_id", userId).maybeSingle();
  return { conectado: !!data?.conectado_at && !!data?.refresh_token, error: data?.ultimo_error ?? null };
}

export async function desconectar(admin: SupabaseClient, userId: string) {
  await admin.from("conexion_stoka").delete().eq("user_id", userId);
}
