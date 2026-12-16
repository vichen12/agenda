import { redirect } from "next/navigation";
import { VistaDia } from "@/components/VistaDia";
import { cargarAgenda, cargarPendientes } from "@/lib/datos";
import { porDia } from "@/lib/agenda";
import { huecosDelDia } from "@/lib/huecos";
import { sesion } from "@/lib/sesion";
import { hoy, saludo, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

export default async function Hoy({ searchParams }: { searchParams: Promise<{ dia?: string; voz?: string }> }) {
  const sp = await searchParams;
  // El acceso directo viejo («Dictar») ahora abre el chat con el micrófono.
  if (sp.voz === "1") redirect("/asistente?hablar=1");
  const { sb, userId } = await sesion();
  const q = sp.dia;
  const ahora = new Date();
  const dia = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : hoy(ahora);
  const manana = sumarDias(dia, 1);
  const finSemana = sumarDias(dia, 6);
  const [ag, pend] = await Promise.all([cargarAgenda(sb, userId, dia, finSemana), cargarPendientes(sb, userId)]);
  const dias = porDia(ag.items, dia, finSemana);
  const huecos = huecosDelDia(dia, dias.get(dia) ?? [], {
    desde: ag.prefs.dia_desde,
    hasta: ag.prefs.dia_hasta,
    minimoMin: 30,
    ahora: dia === hoy(ahora) ? ahora : undefined,
  });
  return (
    <VistaDia
      dia={dia}
      esHoy={dia === hoy(ahora)}
      saludo={saludo(ahora)}
      items={dias.get(dia) ?? []}
      manana={(dias.get(manana) ?? []).filter((i) => i.origen !== "rutina")}
      semana={Array.from({ length: 6 }, (_, n) => {
        const d = sumarDias(dia, n + 1);
        return { dia: d, items: (dias.get(d) ?? []).filter((i) => i.origen !== "rutina") };
      })}
      pendientes={pend.filter((p) => p.estado === "bandeja" && p.vence && p.vence <= dia)}
      huecos={huecos}
      calendarios={ag.calendarios}
      avisos={ag.avisos}
    />
  );
}
