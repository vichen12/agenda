// Chat con Claude sobre tu agenda: contesta preguntas y propone cargas (que confirmás vos en la app).
import { conversar, SinClaveClaude, type MensajeChat } from "@/lib/claude";
import { cargarAgenda, cargarPendientes } from "@/lib/datos";
import { sesionApi } from "@/lib/sesion";
import { hoy, sumarDias } from "@/lib/tiempo";

export const maxDuration = 60;

export async function POST(req: Request) {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { mensajes?: unknown };
  const historial: MensajeChat[] = Array.isArray(body.mensajes)
    ? body.mensajes
        .filter((m): m is MensajeChat => !!m && typeof m === "object" && ((m as MensajeChat).rol === "yo" || (m as MensajeChat).rol === "claude") && typeof (m as MensajeChat).texto === "string")
        .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, 4000) }))
    : [];
  if (!historial.length || historial[historial.length - 1].rol !== "yo") return Response.json({ error: "No me escribiste nada." }, { status: 400 });
  try {
    const ahora = new Date();
    const d = hoy(ahora);
    const [ag, pend] = await Promise.all([cargarAgenda(s.sb, s.userId, sumarDias(d, -7), sumarDias(d, 13)), cargarPendientes(s.sb, s.userId, ["bandeja"])]);
    const r = await conversar({
      historial,
      ahora,
      calendarios: ag.calendarios,
      agenda: ag.items.filter((i) => !(i.origen === "rutina" && i.subtipo === "descanso")),
      pendientes: pend,
    });
    return Response.json({ ...r, avisos: ag.avisos });
  } catch (e) {
    const sinClave = e instanceof SinClaveClaude;
    return Response.json(
      { error: sinClave ? "Para hablar conmigo falta la clave de Claude en Netlify (ANTHROPIC_API_KEY)." : (e as Error).message },
      { status: sinClave ? 503 : 500 },
    );
  }
}
