// «Conectar STOKA»: te manda a STOKA OS a entrar y autorizar (como con Claude).
import { NextResponse } from "next/server";
import { sesionApi } from "@/lib/sesion";
import { empezarConexion } from "@/lib/stoka-oauth";
import { supabaseAdmin } from "@/lib/supabase";
import { origenDe } from "@/lib/origen";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origen = origenDe(req);
  const s = await sesionApi();
  if (!s) return NextResponse.redirect(`${origen}/login`);
  try {
    const url = await empezarConexion(supabaseAdmin(), s.userId, origen);
    return NextResponse.redirect(url);
  } catch (e) {
    return NextResponse.redirect(`${origen}/ajustes?stoka=error&error=${encodeURIComponent((e as Error).message)}`);
  }
}
