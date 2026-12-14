// Vuelta de STOKA OS después de autorizar.
import { NextResponse } from "next/server";
import { sesionApi } from "@/lib/sesion";
import { terminarConexion } from "@/lib/stoka-oauth";
import { sincronizar } from "@/lib/stoka-copia";
import { supabaseAdmin } from "@/lib/supabase";
import { origenDe } from "@/lib/origen";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origen = origenDe(req);
  const s = await sesionApi();
  if (!s) return NextResponse.redirect(`${origen}/login`);
  const q = new URL(req.url).searchParams;
  const code = q.get("code");
  const state = q.get("state");
  if (q.get("error") || !code || !state) {
    const msg = q.get("error") === "access_denied" ? "No autorizaste la conexión." : "STOKA OS no completó la autorización.";
    return NextResponse.redirect(`${origen}/ajustes?stoka=error&error=${encodeURIComponent(msg)}`);
  }
  try {
    await terminarConexion(supabaseAdmin(), s.userId, code, state);
    // Primera copia de tus reuniones (si tarda, se completa sola después).
    await Promise.race([sincronizar(s.sb, s.userId, true).catch(() => {}), new Promise((ok) => setTimeout(ok, 6000))]);
    return NextResponse.redirect(`${origen}/ajustes?stoka=ok`);
  } catch (e) {
    return NextResponse.redirect(`${origen}/ajustes?stoka=error&error=${encodeURIComponent((e as Error).message)}`);
  }
}
