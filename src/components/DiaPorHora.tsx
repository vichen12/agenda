"use client";
// El día por hora, con cuadritos: cada cosa ocupa su lugar en la grilla; si dos se pisan, van lado a lado.
// En hoy, una línea marca la hora actual y la grilla arranca mostrando ese momento.
import { Repeat } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { enZona, fmtHora, sumarDias } from "@/lib/tiempo";
import type { ItemAgenda } from "@/lib/tipos";

const ALTO_HORA = 56; // px por hora
const MIN_ALTO = 26;

interface Bloque {
  it: ItemAgenda;
  ini: number; // minutos desde las 00:00 del día
  fin: number;
  col: number;
  cols: number;
}

function acomodar(items: ItemAgenda[], dia: string): Bloque[] {
  const cero = enZona(dia).getTime();
  const finDia = enZona(sumarDias(dia, 1)).getTime();
  const bloques: Bloque[] = items
    .map((it) => {
      const a = Math.max(new Date(it.inicio).getTime(), cero);
      const b = Math.min(new Date(it.fin).getTime(), finDia);
      return { it, ini: (a - cero) / 60000, fin: Math.max((b - cero) / 60000, (a - cero) / 60000 + 15), col: 0, cols: 1 };
    })
    .filter((b) => b.fin > 0 && b.ini < 1440)
    .sort((x, y) => x.ini - y.ini || y.fin - x.fin);

  // Grupos de cosas que se pisan: dentro de cada grupo, cada una toma la primera columna libre.
  let grupo: Bloque[] = [];
  let finGrupo = -1;
  const cerrar = () => {
    const cols = Math.max(1, ...grupo.map((b) => b.col + 1));
    grupo.forEach((b) => (b.cols = cols));
    grupo = [];
  };
  for (const b of bloques) {
    if (b.ini >= finGrupo) {
      cerrar();
      finGrupo = -1;
    }
    const ocupadas = grupo.filter((g) => g.fin > b.ini).map((g) => g.col);
    let c = 0;
    while (ocupadas.includes(c)) c++;
    b.col = c;
    grupo.push(b);
    finGrupo = Math.max(finGrupo, b.fin);
  }
  cerrar();
  return bloques;
}

export function DiaPorHora(p: { items: ItemAgenda[]; dia: string; ahora?: Date; onTocar?: (it: ItemAgenda) => void }) {
  const todoElDia = p.items.filter((i) => i.todoElDia);
  const bloques = useMemo(() => acomodar(p.items.filter((i) => !i.todoElDia), p.dia), [p.items, p.dia]);
  const ahoraMin = p.ahora ? (p.ahora.getTime() - enZona(p.dia).getTime()) / 60000 : null;

  // De 7 a 23 como mínimo; se estira si hay algo antes o después.
  const desde = Math.max(0, Math.min(7, ...bloques.map((b) => Math.floor(b.ini / 60))));
  const hasta = Math.min(24, Math.max(23, ...bloques.map((b) => Math.ceil(b.fin / 60))));
  const horas = Array.from({ length: hasta - desde }, (_, i) => desde + i);
  const y = (min: number) => ((min - desde * 60) / 60) * ALTO_HORA;

  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Arranca mostrando una hora antes de ahora (o de lo primero del día).
    const foco = ahoraMin ?? bloques[0]?.ini ?? 8 * 60;
    if (caja.current) caja.current.scrollTop = Math.max(0, y(foco) - ALTO_HORA);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.dia, ahoraMin === null]);

  return (
    <div className="tarjeta overflow-hidden !rounded-[24px]">
      {todoElDia.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-linea px-3 py-2.5">
          {todoElDia.map((it) => (
            <button
              key={it.clave}
              onClick={() => it.origen === "propio" && p.onTocar?.(it)}
              className="flex max-w-full items-center gap-1.5 truncate rounded-full px-2.5 py-1 text-[12.5px] font-medium"
              style={{ background: `${it.calendario.color}1f`, color: "var(--color-tinta)" }}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
              <span className="truncate">{it.titulo}</span>
            </button>
          ))}
        </div>
      )}
      <div ref={caja} className="relative max-h-[62vh] overflow-y-auto overscroll-contain">
        <div className="relative" style={{ height: horas.length * ALTO_HORA }}>
          {horas.map((h, i) => (
            <div key={h} className="absolute inset-x-0 flex" style={{ top: i * ALTO_HORA, height: ALTO_HORA }}>
              <span className="w-12 shrink-0 -translate-y-[7px] pr-2 text-right text-[11px] tabular-nums text-tenue">
                {i === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
              </span>
              <div className="flex-1 border-t border-linea">
                <div className="h-1/2 border-b border-dashed border-linea/60" />
              </div>
            </div>
          ))}

          <div className="absolute inset-y-0 left-12 right-2">
            {bloques.map((b) => {
              const it = b.it;
              const alto = Math.max(y(b.fin) - y(b.ini) - 2, MIN_ALTO);
              const corto = alto < 44;
              const descanso = it.tipo === "descanso" || it.subtipo === "descanso";
              const rutina = it.origen === "rutina";
              const pasado = p.ahora && new Date(it.fin) <= p.ahora;
              const enCurso = p.ahora && new Date(it.inicio) <= p.ahora && new Date(it.fin) > p.ahora;
              const editable = it.origen === "propio" && p.onTocar;
              const color = descanso ? "#10b981" : it.calendario.color;
              const ancho = 100 / b.cols;
              return (
                <button
                  key={it.clave}
                  type="button"
                  disabled={!editable}
                  onClick={() => editable && p.onTocar!(it)}
                  className={`absolute overflow-hidden rounded-xl border-l-[3px] px-2 text-left transition active:scale-[.98] disabled:active:scale-100 ${corto ? "flex items-center gap-1.5 py-0" : "py-1.5"} ${rutina ? "border border-dashed border-linea-fuerte bg-white/70" : ""} ${pasado ? "opacity-55" : ""} ${enCurso ? "ring-2 ring-acento/40" : ""}`}
                  style={{
                    top: y(b.ini) + 1,
                    height: alto,
                    left: `calc(${b.col * ancho}% + 2px)`,
                    width: `calc(${ancho}% - 4px)`,
                    background: rutina ? undefined : `${color}22`,
                    borderLeftColor: color,
                  }}
                >
                  <span className={`block truncate font-semibold leading-tight text-tinta ${corto ? "text-[12.5px]" : "text-[13.5px]"}`}>
                    {it.titulo}
                    {it.repite && !corto && <Repeat className="ml-1 inline h-3 w-3 align-[-1px] text-tenue" aria-label="Se repite" />}
                  </span>
                  <span className={`block truncate tabular-nums text-suave ${corto ? "shrink-0 text-[11px]" : "mt-0.5 text-[11.5px]"}`}>
                    {fmtHora(new Date(it.inicio))}
                    {!corto && ` – ${fmtHora(new Date(it.fin))}`}
                  </span>
                </button>
              );
            })}
          </div>

          {ahoraMin !== null && ahoraMin >= desde * 60 && ahoraMin <= hasta * 60 && (
            <div className="pointer-events-none absolute left-10 right-0 z-10 flex items-center" style={{ top: y(ahoraMin) - 4 }}>
              <span className="h-2 w-2 rounded-full bg-peligro" />
              <span className="h-[2px] flex-1 bg-peligro" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
