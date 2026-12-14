import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseAdmin, supabaseServidor } from "./supabase";
import { hashToken } from "./tokens";
import { usuarioPermitido } from "./env";

/** Usuario con sesión (la app). Sin sesión → al login. Una sola vez por pedido (layout y página la comparten). */
export const sesion = cache(async () => {
  const sb = await supabaseServidor();
  // Verifica el JWT sin ir al servidor de autenticación (el middleware ya renovó la sesión).
  const { data } = await sb.auth.getClaims();
  const c = data?.claims;
  const email = (c?.email as string | undefined) ?? "";
  if (!c?.sub || !usuarioPermitido(email)) redirect("/login");
  return { sb, userId: c.sub, email };
});

/** Para rutas de API con sesión: devuelve null en vez de redirigir. */
export async function sesionApi() {
  const sb = await supabaseServidor();
  const { data } = await sb.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub || !usuarioPermitido(c.email as string | undefined)) return null;
  return { sb, userId: c.sub };
}

/** Dueño de un token personal (Claude o widget). Usa el service_role solo para esto y filtra por user_id después. */
export async function usuarioPorToken(token: string | null | undefined, alcance: "claude" | "widget") {
  if (!token || token.length < 20 || token.length > 200) return null;
  const admin = supabaseAdmin();
  const { data } = await admin
    .from("conexiones")
    .select("id,user_id,revocada,alcance")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (!data || data.revocada || data.alcance !== alcance) return null;
  await admin.from("conexiones").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return { sb: admin, userId: data.user_id as string };
}
