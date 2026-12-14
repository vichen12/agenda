import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { porDia } from "@/lib/agenda";
import { cargarAgenda } from "@/lib/datos";
import { huecosDelDia } from "@/lib/huecos";
import { sesion } from "@/lib/sesion";
import { fmtDiaCorto, fmtHora, hoy, lunesDe, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

function horas(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

export default async function Semana({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const { sb, userId } = await sesion();
  const q = (await searchParams).desde;
  const hoyDia = hoy();
  const lunes = lunesDe(q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : hoyDia);
  const domingo = sumarDias(lunes, 6);
  const ag = await cargarAgenda(sb, userId, lunes, domingo);
  const dias = porDia(ag.items, lunes, domingo);

  return (
    <>
      <Encabezado arriba="Semana" titulo={`${fmtDiaCorto(lunes)} – ${fmtDiaCorto(domingo)}`}>
        <Link href={`/semana?desde=${sumarDias(lunes, -7)}`} className="rounded-full bg-hundido p-2.5 text-suave" aria-label="Semana anterior">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Link href={`/semana?desde=${sumarDias(lunes, 7)}`} className="rounded-full bg-hundido p-2.5 text-suave" aria-label="Semana siguiente">
          <ChevronRight className="h-5 w-5" />
        </Link>
      </Encabezado>
      {ag.avisos.map((a) => (
        <p key={a} className="mb-3 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {a}
        </p>
      ))}
      <div className="space-y-3">
        {[...dias].map(([dia, items]) => {
          const cosas = items.filter((i) => i.origen !== "rutina");
          const libres = huecosDelDia(dia, items, {
            desde: ag.prefs.dia_desde,
            hasta: ag.prefs.dia_hasta,
            minimoMin: 30,
            ahora: dia === hoyDia ? new Date() : undefined,
          });
          const libreMin = libres.reduce((s, h) => s + h.minutos, 0);
          const pasado = dia < hoyDia;
          const descanso = items.some((i) => i.tipo === "descanso" && i.todoElDia);
          return (
            <Link
              key={dia}
              href={`/?dia=${dia}`}
              className={`tarjeta block p-4 transition active:scale-[0.99] ${pasado ? "opacity-60" : ""} ${dia === hoyDia ? "ring-2 ring-acento" : ""}`}
            >
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="font-semibold first-letter:uppercase">{dia === hoyDia ? `Hoy · ${fmtDiaCorto(dia)}` : fmtDiaCorto(dia)}</h2>
                <span className={`text-xs font-medium ${descanso ? "text-ok" : "text-tenue"}`}>
                  {descanso ? "Descanso" : libreMin ? `${horas(libreMin)} libres` : "Lleno"}
                </span>
              </div>
              {cosas.length === 0 ? (
                <p className="text-sm text-tenue">Nada cargado</p>
              ) : (
                <ul className="space-y-1.5">
                  {cosas.slice(0, 6).map((it) => (
                    <li key={it.clave} className="flex items-center gap-2.5 text-sm">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
                      <span className="w-11 shrink-0 font-medium tabular-nums text-suave">{it.todoElDia ? "Día" : fmtHora(new Date(it.inicio))}</span>
                      <span className="truncate">{it.titulo}</span>
                    </li>
                  ))}
                  {cosas.length > 6 && <li className="pl-[4.1rem] text-xs text-tenue">y {cosas.length - 6} más</li>}
                </ul>
              )}
            </Link>
          );
        })}
      </div>
    </>
  );
}
