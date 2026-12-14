// "Resumen": Claude te cuenta cómo viene tu día o tu semana, día por día.
import { resumirDias, SinClaveClaude } from "@/lib/claude";
import { porDia } from "@/lib/agenda";
import { cargarAgenda, cargarPendientes } from "@/lib/datos";
import { huecosDelDia } from "@/lib/huecos";
import { sesionApi } from "@/lib/sesion";
import { hoy, sumarDias } from "@/lib/tiempo";

export const maxDuration = 60;

export async function POST(req: Request) {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const cuerpo = (await req.json().catch(() => ({}))) as { alcance?: string; dia?: string };
  const ahora = new Date();
  const desde = cuerpo.dia && /^\d{4}-\d{2}-\d{2}$/.test(cuerpo.dia) ? cuerpo.dia : hoy(ahora);
  const hasta = cuerpo.alcance === "semana" ? sumarDias(desde, 6) : desde;
  try {
    const [ag, pend] = await Promise.all([cargarAgenda(s.sb, s.userId, desde, hasta), cargarPendientes(s.sb, s.userId, ["bandeja"])]);
    const dias = [...porDia(ag.items, desde, hasta)].map(([dia, items]) => {
      const libres = huecosDelDia(dia, items, {
        desde: ag.prefs.dia_desde,
        hasta: ag.prefs.dia_hasta,
        minimoMin: 30,
        ahora: dia === hoy(ahora) ? ahora : undefined,
      });
      // La rutina de dormir no aporta nada al resumen.
      const sinDormir = items.filter((i) => !(i.origen === "rutina" && i.subtipo === "descanso"));
      return { dia, items: sinDormir, libreMin: libres.reduce((t, h) => t + h.minutos, 0) };
    });
    const pendientes = pend.filter((p) => !p.vence || p.vence <= hasta);
    const resumen = await resumirDias({ ahora, dias, pendientes });
    return Response.json({ ...resumen, avisos: ag.avisos });
  } catch (e) {
    const sinClave = e instanceof SinClaveClaude;
    return Response.json(
      { error: sinClave ? "Falta la clave de Claude en Netlify (ANTHROPIC_API_KEY). Sin ella no puedo hacer el resumen." : (e as Error).message },
      { status: sinClave ? 503 : 500 },
    );
  }
}
