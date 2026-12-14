// Datos para el widget de la pantalla de inicio: lo de hoy y mañana, compacto.
// Entra con un token de widget (?t=…), que solo sirve para leer.
import { porDia } from "@/lib/agenda";
import { cargarAgenda, cargarPendientes } from "@/lib/datos";
import { usuarioPorToken } from "@/lib/sesion";
import { diaClave, fmtDiaCorto, fmtHora, hoy, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t");
  const u = await usuarioPorToken(t, "widget");
  if (!u) return Response.json({ error: "Token de widget inválido." }, { status: 401 });
  const ahora = new Date();
  const d0 = hoy(ahora);
  const d1 = sumarDias(d0, 1);
  // La app de Android muestra también los días que siguen (?dias=4 → hoy y 3 más).
  const cuantos = Math.min(7, Math.max(2, Number(new URL(req.url).searchParams.get("dias")) || 2));
  const dn = sumarDias(d0, cuantos - 1);
  const [ag, pend] = await Promise.all([cargarAgenda(u.sb, u.userId, d0, dn), cargarPendientes(u.sb, u.userId, ["bandeja"])]);
  const dias = porDia(ag.items, d0, dn);
  const mapa = (dia: string) =>
    (dias.get(dia) ?? [])
      .filter((i) => i.origen !== "rutina")
      .filter((i) => dia !== d0 || i.todoElDia || new Date(i.fin) > ahora)
      .map((i) => ({
        titulo: i.titulo,
        hora: i.todoElDia ? "Todo el día" : fmtHora(new Date(i.inicio)),
        hasta: i.todoElDia ? null : fmtHora(new Date(i.fin)),
        color: i.calendario.color,
        de: i.calendario.nombre,
        tipo: i.tipo,
        ahora: !i.todoElDia && new Date(i.inicio) <= ahora && new Date(i.fin) > ahora,
      }));
  const urgentes = pend.filter((p) => p.vence && p.vence <= d1).slice(0, 3);
  return Response.json(
    {
      actualizado: fmtHora(ahora),
      hoy: { dia: d0, nombre: fmtDiaCorto(d0), items: mapa(d0) },
      manana: { dia: d1, nombre: fmtDiaCorto(d1), items: mapa(d1) },
      pendientes: urgentes.map((p) => ({ titulo: p.titulo, vence: p.vence === d0 ? "hoy" : "mañana" })),
      dia_actual: diaClave(ahora),
      dias: Array.from({ length: cuantos }, (_, n) => {
        const d = sumarDias(d0, n);
        return { dia: d, nombre: n === 0 ? "Hoy" : n === 1 ? "Mañana" : fmtDiaCorto(d), items: mapa(d) };
      }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
