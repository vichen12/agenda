import { Encabezado } from "@/components/Encabezado";
import { Organizar } from "@/components/Organizar";
import { cargarCalendarios, cargarPendientes } from "@/lib/datos";
import { sesion } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { sb, userId } = await sesion();
  const [pend, hechos, cals] = await Promise.all([
    cargarPendientes(sb, userId, ["bandeja", "planeado"]),
    sb
      .from("pendientes")
      .select("id,calendario_id,titulo,notas,prioridad,vence,duracion_min,estado,hecho_at,created_at")
      .eq("user_id", userId)
      .eq("estado", "hecho")
      .gte("hecho_at", new Date(Date.now() - 7 * 86400000).toISOString())
      .order("hecho_at", { ascending: false })
      .limit(20),
    cargarCalendarios(sb, userId),
  ]);
  return (
    <>
      <Encabezado
        href="/organizar"
        titulo="Organizar"
        bajada={(() => {
          const n = pend.filter((p) => p.estado === "bandeja").length;
          return n === 0 ? "Tu bandeja está vacía" : `${n} ${n === 1 ? "pendiente" : "pendientes"} en la bandeja`;
        })()}
      />
      <Organizar pendientes={pend} hechos={(hechos.data ?? []) as typeof pend} calendarios={cals} />
    </>
  );
}
