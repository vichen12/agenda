// Tu agenda como calendario (.ics) para suscribirte desde Google Calendar: lo tuyo y STOKA, de un mes
// atrás a seis meses adelante. Entra con un token de solo lectura (?t=…), que podés cambiar en Ajustes.
import { cargarAgenda } from "@/lib/datos";
import { generarIcs } from "@/lib/ics-salida";
import { usuarioPorToken } from "@/lib/sesion";
import { hoy, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t");
  const u = await usuarioPorToken(t, "widget");
  if (!u) return new Response("Link inválido o anulado.", { status: 401 });
  const d = hoy();
  const ag = await cargarAgenda(u.sb, u.userId, sumarDias(d, -30), sumarDias(d, 180));
  // Sin la rutina (dormir, gimnasio…): en Google Calendar solo llenaría todo.
  const items = ag.items.filter((i) => i.origen !== "rutina" && i.origen !== "ics");
  return new Response(generarIcs(items), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="mi-agenda.ics"',
      "cache-control": "private, max-age=300",
    },
  });
}
