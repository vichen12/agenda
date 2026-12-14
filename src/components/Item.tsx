"use client";
// Una fila de la agenda. Los eventos propios se tocan para editarlos.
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
  const fondo =
    it.tipo === "descanso" || it.subtipo === "descanso"
      ? "bg-emerald-50/70 dark:bg-emerald-950/30"
      : it.tipo === "ocupado"
        ? "bg-hundido"
        : esRutina
          ? "bg-transparent border border-dashed border-linea"
          : "bg-tarjeta shadow-[var(--shadow-tarjeta)]";
  const sub = [it.calendario.nombre, it.detalle, it.lugar].filter(Boolean);

  const contenido = (
    <div className={`flex items-stretch gap-3 rounded-2xl p-3 ${fondo} ${pasado ? "opacity-55" : ""} ${enCurso ? "ring-2 ring-acento" : ""}`}>
      <div className="w-12 shrink-0 pt-0.5 text-right">
        {it.todoElDia ? (
          <span className="text-xs font-medium text-suave">Todo el día</span>
        ) : (
          <>
            <div className="text-[15px] font-semibold leading-tight">{fmtHora(ini)}</div>
            <div className="text-xs text-tenue">{fmtHora(fin)}</div>
          </>
        )}
      </div>
      <div className="w-1 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex items-center gap-1.5">
          {(it.tipo === "descanso" || it.subtipo === "descanso") && <Bed className="h-4 w-4 shrink-0 text-ok" />}
          <span className={`truncate font-medium ${esRutina ? "text-suave" : ""}`}>{it.titulo}</span>
          {it.repite && !esRutina && <Repeat className="h-3.5 w-3.5 shrink-0 text-tenue" />}
        </div>
        {sub.length > 0 && (
          <div className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-suave">
            {it.origen === "stoka" && <Building2 className="h-3.5 w-3.5 shrink-0" />}
            {it.lugar && !it.detalle && it.origen !== "stoka" && <MapPin className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{sub.join(" · ")}</span>
          </div>
        )}
        {enCurso && <div className="mt-1 text-xs font-semibold text-acento">Ahora</div>}
      </div>
    </div>
  );

  return editable ? (
    <button className="block w-full text-left transition active:scale-[0.99]" onClick={() => onTocar(it)}>
      {contenido}
    </button>
  ) : (
    contenido
  );
}
