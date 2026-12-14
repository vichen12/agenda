import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { porDia } from "@/lib/agenda";
import { cargarAgenda } from "@/lib/datos";
import { sesion } from "@/lib/sesion";
import { fmtMes, hoy, lunesDe, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

const SEMANA = ["L", "M", "M", "J", "V", "S", "D"];

function mesDe(dia: string) {
  return dia.slice(0, 7);
}
function primeroDelMes(mes: string) {
  return `${mes}-01`;
}
function mesVecino(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function Mes({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { sb, userId } = await sesion();
  const q = (await searchParams).mes;
  const hoyDia = hoy();
  const mes = q && /^\d{4}-\d{2}$/.test(q) ? q : mesDe(hoyDia);
  const desde = lunesDe(primeroDelMes(mes));
  const hasta = sumarDias(lunesDe(primeroDelMes(mesVecino(mes, 1))), 6);
  const ag = await cargarAgenda(sb, userId, desde, hasta);
  const dias = porDia(ag.items, desde, hasta);

  return (
    <>
      <Encabezado arriba="Mes" titulo={fmtMes(primeroDelMes(mes))}>
        <Link href={`/mes?mes=${mesVecino(mes, -1)}`} className="rounded-full bg-hundido p-2.5 text-suave" aria-label="Mes anterior">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Link href={`/mes?mes=${mesVecino(mes, 1)}`} className="rounded-full bg-hundido p-2.5 text-suave" aria-label="Mes siguiente">
          <ChevronRight className="h-5 w-5" />
        </Link>
      </Encabezado>
      <div className="tarjeta p-3">
        <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-tenue">
          {SEMANA.map((d, i) => (
            <div key={i} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {[...dias].map(([dia, items]) => {
            const cosas = items.filter((i) => i.origen !== "rutina");
            const descanso = items.some((i) => i.tipo === "descanso");
            const otroMes = mesDe(dia) !== mes;
            const colores = [...new Set(cosas.map((c) => c.calendario.color))].slice(0, 3);
            return (
              <Link
                key={dia}
                href={`/?dia=${dia}`}
                className={`flex aspect-[4/5] flex-col items-center rounded-xl pt-1.5 transition active:scale-95 ${
                  dia === hoyDia ? "bg-acento text-white" : descanso ? "bg-emerald-50 dark:bg-emerald-950/30" : "hover:bg-hundido"
                } ${otroMes ? "opacity-35" : ""}`}
              >
                <span className="text-sm font-semibold tabular-nums">{Number(dia.slice(8))}</span>
                {cosas.length > 0 && (
                  <span className="mt-auto mb-1.5 flex flex-col items-center gap-0.5">
                    <span className="flex gap-0.5">
                      {colores.map((c) => (
                        <span key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: dia === hoyDia ? "white" : c }} />
                      ))}
                    </span>
                    {cosas.length > 1 && <span className={`text-[10px] leading-none ${dia === hoyDia ? "text-white/80" : "text-tenue"}`}>{cosas.length}</span>}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-suave">
        {ag.calendarios
          .filter((c) => c.visible)
          .map((c) => (
            <li key={c.id} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
              {c.nombre}
            </li>
          ))}
      </ul>
    </>
  );
}
