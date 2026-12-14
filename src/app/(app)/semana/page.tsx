import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { ResumenTarjeta } from "@/components/ResumenTarjeta";
import { huella } from "@/lib/huella";
import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { porDia } from "@/lib/agenda";
import { cargarAgenda } from "@/lib/datos";
import { huecosDelDia } from "@/lib/huecos";
import { sesion } from "@/lib/sesion";
import { fmtDiaLargo, fmtHora, fmtMes, hoy, lunesDe, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

function horas(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default async function Semana({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const { sb, userId } = await sesion();
  const q = (await searchParams).desde;
  const hoyDia = hoy();
  const lunes = lunesDe(q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : hoyDia);
  const domingo = sumarDias(lunes, 6);
  const ag = await cargarAgenda(sb, userId, lunes, domingo);
  const dias = porDia(ag.items, lunes, domingo);
  const total = [...dias.values()].reduce((s, xs) => s + xs.filter((i) => i.origen !== "rutina").length, 0);
  const esEsta = lunes === lunesDe(hoyDia);
  const mesDe = (d: string) => fmtMes(d).split(" de ")[0];
  const rango =
    lunes.slice(5, 7) === domingo.slice(5, 7)
      ? `${Number(lunes.slice(8))} al ${Number(domingo.slice(8))} de ${mesDe(domingo)}`
      : `${Number(lunes.slice(8))} de ${mesDe(lunes)} al ${Number(domingo.slice(8))} de ${mesDe(domingo)}`;

  return (
    <>
      <Encabezado
        href="/semana"
        titulo={esEsta ? "Esta semana" : lunes === sumarDias(lunesDe(hoyDia), 7) ? "La que viene" : `Semana del ${Number(lunes.slice(8))}`}
        bajada={`${rango} · ${total === 0 ? "nada cargado" : `${total} ${total === 1 ? "cosa" : "cosas"}`}`}
      >
        <Link href={`/semana?desde=${sumarDias(lunes, -7)}`} className="boton-redondo" aria-label="Semana anterior">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Link href={`/semana?desde=${sumarDias(lunes, 7)}`} className="boton-redondo" aria-label="Semana siguiente">
          <ChevronRight className="h-5 w-5" />
        </Link>
      </Encabezado>
      {ag.avisos.map((a) => (
        <p key={a} className="aviso aviso-alerta mb-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {a}
        </p>
      ))}
      <ResumenTarjeta alcance="semana" dia={lunes} firmaLocal={huella(ag.items.map((i) => i.clave + i.inicio + i.titulo))} />
      <div className="space-y-3">
        {[...dias].map(([dia, items], n) => {
          const cosas = items.filter((i) => i.origen !== "rutina");
          const libres = huecosDelDia(dia, items, {
            desde: ag.prefs.dia_desde,
            hasta: ag.prefs.dia_hasta,
            minimoMin: 30,
            ahora: dia === hoyDia ? new Date() : undefined,
          });
          const libreMin = libres.reduce((s, h) => s + h.minutos, 0);
          const pasado = dia < hoyDia;
          const esHoy = dia === hoyDia;
          const descanso = items.some((i) => i.tipo === "descanso" && i.todoElDia);
          return (
            <Link
              key={dia}
              href={`/?dia=${dia}`}
              style={{ "--d": `${n * 0.035}s` } as React.CSSProperties}
              className={`anim-entrar tarjeta flex gap-4 p-4 transition-transform duration-200 active:scale-[0.99] ${pasado ? "opacity-60" : ""} ${esHoy ? "!border-acento ring-4 ring-acento/12" : ""}`}
            >
              <div
                className={`flex h-[60px] w-[54px] shrink-0 flex-col items-center justify-center rounded-[18px] ${esHoy ? "text-white shadow-[0_10px_22px_-10px_rgba(91,91,246,.9)]" : descanso ? "pastel-verde" : "pastel-gris"}`}
                style={esHoy ? { background: "var(--degradado-central)" } : undefined}
              >
                <span className={`text-[11px] font-semibold uppercase tracking-[.08em] ${esHoy ? "text-white/80" : ""}`}>{DIAS[n]}</span>
                <span className="text-[22px] font-semibold leading-none tracking-[-0.02em]">{Number(dia.slice(8))}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <h2 className="truncate font-semibold tracking-[-0.01em] first-letter:uppercase">{esHoy ? "Hoy" : fmtDiaLargo(dia).split(" ")[0]}</h2>
                  {descanso ? (
                    <span className="insignia insignia-ok insignia-punto">Descanso</span>
                  ) : pasado ? null : libreMin ? (
                    <span className="insignia insignia-ok">{horas(libreMin)} libres</span>
                  ) : (
                    <span className="insignia insignia-aviso insignia-punto">Lleno</span>
                  )}
                </div>
                {cosas.length === 0 ? (
                  <p className="text-sm text-tenue">Nada cargado</p>
                ) : (
                  <ul className="space-y-1">
                    {cosas.slice(0, 5).map((it) => (
                      <li key={it.clave} className="flex items-center gap-2.5 text-[14px]">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
                        <span className="w-11 shrink-0 font-medium tabular-nums text-suave">{it.todoElDia ? "Día" : fmtHora(new Date(it.inicio))}</span>
                        <span className="truncate">{it.titulo}</span>
                      </li>
                    ))}
                    {cosas.length > 5 && <li className="pl-[4.1rem] text-xs text-tenue">y {cosas.length - 5} más</li>}
                  </ul>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
