"use client";
// Una fila de la agenda, como tarjeta blanca de Kinora. Los eventos propios se tocan para editarlos.
import { Bed, Building2, MapPin, Repeat } from "lucide-react";
import { fmtHora } from "@/lib/tiempo";
import type { ItemAgenda } from "@/lib/tipos";

export function Item({ it, onTocar, ahora }: { it: ItemAgenda; onTocar?: (it: ItemAgenda) => void; ahora?: Date }) {
  const ini = new Date(it.inicio);
  const fin = new Date(it.fin);
  const enCurso = ahora && !it.todoElDia && ini <= ahora && fin > ahora;
  const pasado = ahora && !it.todoElDia && fin <= ahora;
  const editable = it.origen === "propio" && onTocar;
  const esRutina = it.origen === "rutina";
  const descanso = it.tipo === "descanso" || it.subtipo === "descanso";
  const caja = descanso
    ? "border-[#c3ebd3] bg-[#f3fbf6]"
    : it.tipo === "ocupado"
      ? "border-linea bg-hundido"
      : esRutina
        ? "border-dashed border-linea-fuerte bg-white/50"
        : "border-linea/80 bg-white shadow-[0_1px_2px_rgba(15,16,32,.04),0_12px_30px_-22px_rgba(15,16,32,.3)]";
  const sub = [it.detalle, it.lugar].filter(Boolean);

  const contenido = (
    <div
      className={`flex items-stretch gap-3.5 rounded-[22px] border p-3.5 ${caja} ${pasado ? "opacity-55" : ""} ${enCurso ? "!border-acento ring-4 ring-acento/15" : ""}`}
    >
      <div className="w-[52px] shrink-0 pt-0.5">
        {it.todoElDia ? (
          <span className="text-[12px] font-medium leading-tight text-suave">Todo el día</span>
        ) : (
          <>
            <div className="text-[15px] font-semibold leading-tight tabular-nums">{fmtHora(ini)}</div>
            <div className="text-[12.5px] tabular-nums text-tenue">{fmtHora(fin)}</div>
          </>
        )}
      </div>
      <div className="w-[3px] shrink-0 rounded-full" style={{ background: it.calendario.color }} />
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex items-center gap-1.5">
          {descanso && <Bed className="h-4 w-4 shrink-0 text-ok" />}
          <span className={`truncate text-[15.5px] font-medium tracking-[-0.01em] ${esRutina ? "text-suave" : ""}`}>{it.titulo}</span>
          {it.repite && !esRutina && <Repeat className="h-3.5 w-3.5 shrink-0 text-tenue" />}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="insignia !py-0.5 !text-[11.5px]" style={{ background: `color-mix(in srgb, ${it.calendario.color} 10%, white)`, color: `color-mix(in srgb, ${it.calendario.color} 82%, black)` }}>
            {it.origen === "stoka" ? <Building2 className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            {it.calendario.nombre}
          </span>
          {enCurso && <span className="insignia insignia-primario insignia-punto !py-0.5 !text-[11.5px]">Ahora</span>}
          {sub.length > 0 && (
            <span className="flex min-w-0 items-center gap-1 truncate text-[13px] text-suave">
              {it.lugar && !it.detalle && <MapPin className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{sub.join(" · ")}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return editable ? (
    <button className="block w-full text-left transition-transform duration-200 active:scale-[0.985]" onClick={() => onTocar(it)}>
      {contenido}
    </button>
  ) : (
    contenido
  );
}
