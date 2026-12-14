// «Descargar mis datos»: todo lo tuyo en un archivo (eventos, pendientes, rutina, agendas y ajustes).
import { sesionApi } from "@/lib/sesion";
import { hoy } from "@/lib/tiempo";

export async function GET() {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const de = (t: string, cols: string) => s.sb.from(t).select(cols).eq("user_id", s.userId);
  const [calendarios, eventos, pendientes, rutina, preferencias] = await Promise.all([
    de("calendarios", "nombre,color,tipo,ics_url,visible,orden"),
    de("eventos", "titulo,notas,lugar,tipo,inicio,fin,todo_el_dia,rrule,avisos_min,origen,calendario_id"),
    de("pendientes", "titulo,notas,prioridad,vence,duracion_min,estado,hecho_at,created_at"),
    de("rutina", "titulo,tipo,dias,desde,hasta,proteger"),
    de("preferencias", "dia_desde,dia_hasta,aviso_noche,stoka_visible"),
  ]);
  const datos = {
    exportado: new Date().toISOString(),
    calendarios: calendarios.data ?? [],
    eventos: eventos.data ?? [],
    pendientes: pendientes.data ?? [],
    rutina: rutina.data ?? [],
    preferencias: preferencias.data?.[0] ?? null,
  };
  return new Response(JSON.stringify(datos, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="agenda-${hoy()}.json"`,
      "cache-control": "no-store",
    },
  });
}
