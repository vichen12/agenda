import { headers } from "next/headers";
import { Ajustes } from "@/components/Ajustes";
import { Diagnostico } from "@/components/Diagnostico";
import { diagnosticar } from "@/lib/diagnostico";
import { Encabezado } from "@/components/Encabezado";
import { Instalar } from "@/components/Instalar";
import { cargarCalendarios, cargarPrefs, cargarRutina } from "@/lib/datos";
import { sesion } from "@/lib/sesion";
import { stokaPorVariable } from "@/lib/stoka";
import { estadoConexion } from "@/lib/stoka-oauth";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ stoka?: string; error?: string }> }) {
  const q = await searchParams;
  const { sb, userId, email } = await sesion();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const [problemas, cals, rutina, prefs, conexiones] = await Promise.all([
    diagnosticar(sb, true),
    cargarCalendarios(sb, userId),
    cargarRutina(sb, userId),
    cargarPrefs(sb, userId),
    sb.from("conexiones").select("id,nombre,alcance,revocada,last_used_at,created_at").eq("user_id", userId).eq("revocada", false).order("created_at"),
  ]);
  let stoka: { conectado: boolean; error: string | null; puede: boolean } = { conectado: stokaPorVariable(), error: null, puede: false };
  if (!stokaPorVariable()) {
    try {
      const e = await estadoConexion(supabaseAdmin(), userId);
      stoka = { ...e, puede: true };
    } catch {
      stoka = { conectado: false, error: "Falta la clave secreta de Supabase en el servidor.", puede: false };
    }
  }
  if (q.stoka === "error" && q.error) {
    const falta = /could not find the table|does not exist/i.test(q.error);
    stoka = { ...stoka, error: falta ? "a tu base le falta la tabla para STOKA. Corré supabase/completar.sql en Supabase → SQL Editor y tocá Conectar de nuevo." : q.error.slice(0, 200) };
  }
  return (
    <>
      <Encabezado href="/ajustes" titulo="Ajustes" bajada="Agendas, rutina, avisos y conexiones" />
      <Diagnostico problemas={problemas} completo={false} />
      <div className="mb-4">
        <Instalar />
      </div>
      <Ajustes
        base={`${proto}://${host}`}
        email={email}
        calendarios={cals}
        rutina={rutina}
        prefs={prefs}
        conexiones={conexiones.data ?? []}
        stoka={stoka}
        stokaRecien={q.stoka === "ok"}
        vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
        claude={!!process.env.ANTHROPIC_API_KEY}
      />
    </>
  );
}
