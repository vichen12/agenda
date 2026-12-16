// Resumen de Claude de un día, una semana o un mes. Se guarda: mientras tu agenda no cambie (y sea
// el mismo día) se devuelve el guardado sin volver a pedirle nada a Claude.
import { createHash } from "node:crypto";
import { datosResumen, resumir, SinClaveClaude, type TramoResumen } from "@/lib/claude";
import { porDia } from "@/lib/agenda";
import { cargarAgenda, cargarPendientes } from "@/lib/datos";
import { huecosDelDia } from "@/lib/huecos";
import { sesionApi } from "@/lib/sesion";
import { fmtDiaLargo, hoy, lunesDe, sumarDias } from "@/lib/tiempo";

export const maxDuration = 60;

// "proximos" = hoy y los 6 días que siguen (la semana que tenés por delante, para Hoy).
type Alcance = "dia" | "semana" | "mes" | "proximos";

function rango(alcance: Alcance, base: string): [string, string] {
  if (alcance === "dia") return [base, base];
  if (alcance === "proximos") return [base, sumarDias(base, 6)];
  if (alcance === "semana") {
    const l = lunesDe(base);
    return [l, sumarDias(l, 6)];
  }
  const primero = `${base.slice(0, 7)}-01`;
  const [a, m] = base.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  return [primero, ultimo];
}

export async function POST(req: Request) {
  const s = await sesionApi();
  if (!s) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const cuerpo = (await req.json().catch(() => ({}))) as { alcance?: string; dia?: string };
  const alcance: Alcance = cuerpo.alcance === "semana" || cuerpo.alcance === "mes" || cuerpo.alcance === "proximos" ? cuerpo.alcance : "dia";
  const ahora = new Date();
  const base = cuerpo.dia && /^\d{4}-\d{2}-\d{2}$/.test(cuerpo.dia) ? cuerpo.dia : hoy(ahora);
  const [desde, hasta] = rango(alcance, base);
  try {
    const [ag, pend] = await Promise.all([cargarAgenda(s.sb, s.userId, desde, hasta), cargarPendientes(s.sb, s.userId, ["bandeja"])]);
    const dias = [...porDia(ag.items, desde, hasta)].map(([dia, items]) => {
      const libres = huecosDelDia(dia, items, {
        desde: ag.prefs.dia_desde,
        hasta: ag.prefs.dia_hasta,
        minimoMin: 30,
        ahora: dia === hoy(ahora) ? ahora : undefined,
      });
      // Dormir no aporta nada al resumen.
      const sinDormir = items.filter((i) => !(i.origen === "rutina" && i.subtipo === "descanso"));
      return { dia, items: sinDormir, libreMin: libres.reduce((t, h) => t + h.minutos, 0) };
    });
    let tramos: TramoResumen[];
    if (alcance === "mes") {
      const semanas = new Map<string, typeof dias>();
      for (const d of dias) semanas.set(lunesDe(d.dia), [...(semanas.get(lunesDe(d.dia)) ?? []), d]);
      tramos = [...semanas.values()].map((ds) => ({
        etiqueta: `Del ${Number(ds[0].dia.slice(8))} al ${Number(ds[ds.length - 1].dia.slice(8))}`,
        items: ds.flatMap((d) => d.items.filter((i) => i.origen !== "rutina")),
        libreMin: ds.reduce((t, d) => t + d.libreMin, 0),
      }));
    } else {
      tramos = dias.map((d) => ({ etiqueta: fmtDiaLargo(d.dia), items: d.items, libreMin: d.libreMin }));
    }
    const datos = datosResumen({ ahora, alcance: alcance === "proximos" ? "semana" : alcance, tramos, pendientes: pend.filter((p) => !p.vence || p.vence <= hasta) });
    const firma = createHash("sha256").update(JSON.stringify(datos)).digest("hex").slice(0, 32);
    const clave = `${alcance}:${desde}`; // "proximos:…" queda aparte de "semana:…"

    // ¿Ya está hecho con estos mismos datos? (Si la tabla todavía no existe, se sigue sin guardar.)
    const { data: guardado } = await s.sb.from("resumenes").select("firma,datos").eq("user_id", s.userId).eq("clave", clave).maybeSingle();
    if (guardado?.firma === firma) return Response.json({ ...guardado.datos, avisos: ag.avisos, guardado: true });

    const resumen = await resumir(datos, ahora);
    await s.sb.from("resumenes").upsert({ user_id: s.userId, clave, firma, datos: resumen, created_at: new Date().toISOString() }, { onConflict: "user_id,clave" });
    return Response.json({ ...resumen, avisos: ag.avisos, guardado: false });
  } catch (e) {
    const sinClave = e instanceof SinClaveClaude;
    return Response.json(
      { error: sinClave ? "Para ver el resumen falta la clave de Claude en Netlify (ANTHROPIC_API_KEY)." : (e as Error).message, sinClave },
      { status: sinClave ? 503 : 500 },
    );
  }
}
