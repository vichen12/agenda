import { headers } from "next/headers";
import { Ajustes } from "@/components/Ajustes";
import { Encabezado } from "@/components/Encabezado";
import { cargarCalendarios, cargarPrefs, cargarRutina } from "@/lib/datos";
import { sesion } from "@/lib/sesion";
import { stokaConfigurado } from "@/lib/stoka";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { sb, userId, email } = await sesion();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const [cals, rutina, prefs, conexiones] = await Promise.all([
    cargarCalendarios(sb, userId),
    cargarRutina(sb, userId),
    cargarPrefs(sb, userId),
    sb.from("conexiones").select("id,nombre,alcance,revocada,last_used_at,created_at").eq("user_id", userId).eq("revocada", false).order("created_at"),
  ]);
  return (
    <>
      <Encabezado arriba="Ajustes" titulo="Tu agenda" />
      <Ajustes
        base={`${proto}://${host}`}
        email={email}
        calendarios={cals}
        rutina={rutina}
        prefs={prefs}
        conexiones={conexiones.data ?? []}
        stoka={stokaConfigurado()}
        vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
        claude={!!process.env.ANTHROPIC_API_KEY}
      />
    </>
  );
}
