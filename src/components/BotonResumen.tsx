"use client";
// La tarjeta que abre el resumen de la semana, día por día.
import { ChevronRight, NotebookText } from "lucide-react";
import { abrirResumen } from "./Resumen";

export function BotonResumen({ desde }: { desde: string }) {
  return (
    <button
      onClick={() => abrirResumen("semana", desde)}
      className="anim-entrar mb-4 flex w-full items-center gap-4 rounded-[24px] p-4 text-left text-white shadow-[0_20px_44px_-24px_rgba(91,91,246,.9),inset_0_1px_0_rgba(255,255,255,.25)] transition-transform duration-200 active:scale-[0.99]"
      style={{ background: "var(--degradado-central)" }}
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/25">
        <NotebookText className="h-[22px] w-[22px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">Resumen día a día</span>
        <span className="block text-[13.5px] text-white/80">Claude te cuenta cómo viene cada día</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-white/80" />
    </button>
  );
}
