// Dictado → propuesta de Claude (no guarda nada: la app te la muestra para confirmar).
import { interpretarDictado, SinClaveClaude } from "@/lib/claude";
import { cargarAgenda } from "@/lib/datos";
import { sesionApi } from "@/lib/sesion";
import { hoy, sumarDias } from "@/lib/tiempo";

export const maxDuration = 60;

export async function POST(req: Request) {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const texto = String(body?.texto ?? "").trim();
  if (!texto) return Response.json({ error: "No escuché nada." }, { status: 400 });
  if (texto.length > 4000) return Response.json({ error: "Es muy largo: probá de a partes." }, { status: 400 });
  try {
    const ahora = new Date();
    const d = hoy(ahora);
    const ag = await cargarAgenda(s.sb, s.userId, d, sumarDias(d, 13));
    const r = await interpretarDictado({ texto, ahora, calendarios: ag.calendarios, agenda: ag.items });
    return Response.json(r);
  } catch (e) {
    const sinClave = e instanceof SinClaveClaude;
    return Response.json({ error: sinClave ? "Falta configurar la clave de Claude." : (e as Error).message }, { status: sinClave ? 503 : 500 });
  }
}
