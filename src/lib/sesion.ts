import { redirect } from "next/navigation";
import { cache } from "react";
import { asegurarInicio } from "./datos";
import { supabaseAdmin, supabaseServidor } from "./supabase";
import { hashToken } from "./tokens";
import { usuarioPermitido } from "./env";

/** Usuario con sesión (la app). Sin sesión → al login. Una sola vez por pedido (layout y página la comparten). */
export const sesion = cache(async () => {
  const sb = await supabaseServidor();
  const { data } = await sb.auth.getUser();
  if (!data.user || !usuarioPermitido(data.user.email)) redirect("/login");
  // Si la base todavía no está creada, el diagnóstico del layout lo explica: acá no se rompe nada.
  await asegurarInicio(sb, data.user.id).catch(() => {});
  return { sb, userId: data.user.id, email: data.user.email ?? "" };
});

/** Para rutas de API con sesión: devuelve null en vez de redirigir. */
export async function sesionApi() {
  const sb = await supabaseServidor();
  const { data } = await sb.auth.getUser();
  if (!data.user || !usuarioPermitido(data.user.email)) return null;
  return { sb, userId: data.user.id };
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
