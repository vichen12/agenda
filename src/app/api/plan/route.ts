// "Armar mi semana": Claude reparte tus pendientes en los huecos libres. Devuelve una propuesta.
import { planearSemana, SinClaveClaude } from "@/lib/claude";
import { cargarAgenda, cargarPendientes } from "@/lib/datos";
import { huecosDelRango } from "@/lib/huecos";
import { sesionApi } from "@/lib/sesion";
import { hoy, sumarDias } from "@/lib/tiempo";

export const maxDuration = 60;

export async function POST() {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  try {
    const ahora = new Date();
    const d = hoy(ahora);
    const h = sumarDias(d, 6);
    const [ag, pend] = await Promise.all([cargarAgenda(s.sb, s.userId, d, h), cargarPendientes(s.sb, s.userId, ["bandeja"])]);
    if (!pend.length) return Response.json({ error: "No tenés pendientes en la bandeja." }, { status: 400 });
    const huecos = huecosDelRango(d, h, ag.items, { desde: ag.prefs.dia_desde, hasta: ag.prefs.dia_hasta, minimoMin: 15, ahora });
    const plan = await planearSemana({ ahora, pendientes: pend, huecos });
    return Response.json({ ...plan, pendientes: pend.map((p) => ({ id: p.id, titulo: p.titulo })) });
  } catch (e) {
    const sinClave = e instanceof SinClaveClaude;
    return Response.json({ error: sinClave ? "Falta configurar la clave de Claude." : (e as Error).message }, { status: sinClave ? 503 : 500 });
  }
}
