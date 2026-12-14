import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { ResumenTarjeta } from "@/components/ResumenTarjeta";
import { huella } from "@/lib/huella";
import { porDia } from "@/lib/agenda";
import { cargarAgenda } from "@/lib/datos";
import { sesion } from "@/lib/sesion";
import { fmtMes, hoy, lunesDe, sumarDias } from "@/lib/tiempo";

export const dynamic = "force-dynamic";

const SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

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
  const delMes = [...dias].filter(([d]) => mesDe(d) === mes);
  const total = delMes.reduce((s, [, xs]) => s + xs.filter((i) => i.origen !== "rutina").length, 0);
  const descansos = delMes.filter(([, xs]) => xs.some((i) => i.tipo === "descanso" && i.todoElDia)).length;
  const [nombreMes, anio] = fmtMes(primeroDelMes(mes)).split(" de ");

  return (
    <>
      <Encabezado
        href="/mes"
        titulo={nombreMes}
        bajada={`${anio && anio !== hoyDia.slice(0, 4) ? `${anio} · ` : ""}${total === 0 ? "nada cargado" : `${total} ${total === 1 ? "cosa" : "cosas"}`}${descansos ? ` · ${descansos} ${descansos === 1 ? "día" : "días"} de descanso` : ""}`}
      >
        <Link href={`/mes?mes=${mesVecino(mes, -1)}`} className="boton-redondo" aria-label="Mes anterior">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Link href={`/mes?mes=${mesVecino(mes, 1)}`} className="boton-redondo" aria-label="Mes siguiente">
          <ChevronRight className="h-5 w-5" />
        </Link>
      </Encabezado>
      {ag.avisos.map((a) => (
        <p key={a} className="aviso aviso-alerta mb-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {a}
        </p>
      ))}
      <ResumenTarjeta alcance="mes" dia={primeroDelMes(mes)} firmaLocal={huella(ag.items.filter((i) => mesDe(i.inicio.slice(0, 10)) === mes).map((i) => i.clave + i.inicio + i.titulo))} />
      <div className="anim-entrar tarjeta p-3 sm:p-5" style={{ "--d": "0.05s" } as React.CSSProperties}>
        <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-[.08em] text-tenue">
          {SEMANA.map((d) => (
            <div key={d} className="py-1.5">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {[...dias].map(([dia, items]) => {
            const cosas = items.filter((i) => i.origen !== "rutina");
            const descanso = items.some((i) => i.tipo === "descanso");
            const otroMes = mesDe(dia) !== mes;
            const esHoy = dia === hoyDia;
            const colores = [...new Set(cosas.map((c) => c.calendario.color))].slice(0, 3);
            return (
              <Link
                key={dia}
                href={`/?dia=${dia}`}
                style={esHoy ? { background: "var(--degradado-central)" } : undefined}
                className={`flex aspect-[4/5] flex-col items-center rounded-2xl pt-2 transition-transform duration-200 active:scale-95 ${
                  esHoy
                    ? "text-white shadow-[0_12px_24px_-12px_rgba(91,91,246,.95)]"
                    : descanso
                      ? "bg-[#e6f8ee] text-[#15803d]"
                      : cosas.length
                        ? "bg-hundido hover:bg-acento-suave"
                        : "hover:bg-hundido"
                } ${otroMes ? "opacity-30" : ""}`}
              >
                <span className="text-[15px] font-semibold tabular-nums">{Number(dia.slice(8))}</span>
                {cosas.length > 0 && (
                  <span className="mb-2 mt-auto flex flex-col items-center gap-1">
                    <span className="flex gap-0.5">
                      {colores.map((c) => (
                        <span key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: esHoy ? "white" : c }} />
                      ))}
                    </span>
                    {cosas.length > 1 && <span className={`text-[10px] font-medium leading-none ${esHoy ? "text-white/85" : "text-suave"}`}>{cosas.length}</span>}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
      <h2 className="rotulo mt-7">Tus agendas</h2>
      <ul className="flex flex-wrap gap-2">
        {ag.calendarios
          .filter((c) => c.visible)
          .map((c) => (
            <li
              key={c.id}
              className="insignia !px-3 !py-1.5 !text-[13px]"
              style={{ background: `color-mix(in srgb, ${c.color} 10%, white)`, color: `color-mix(in srgb, ${c.color} 82%, black)` }}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {c.nombre}
            </li>
          ))}
        <li className="insignia insignia-ok !px-3 !py-1.5 !text-[13px]">
          <span className="h-2 w-2 rounded-full bg-current" />
          Descanso
        </li>
      </ul>
    </>
  );
}
