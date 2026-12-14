// Actualiza por detrás la copia de STOKA (la llama la app después de mostrar la pantalla).
// Si la copia tiene menos de 5 minutos, contesta al instante sin ir a STOKA.
import { sesionApi } from "@/lib/sesion";
import { sincronizar } from "@/lib/stoka-copia";

export const maxDuration = 26;

export async function POST(req: Request) {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const forzar = new URL(req.url).searchParams.get("forzar") === "1";
  return Response.json(await sincronizar(s.sb, s.userId, forzar));
}
