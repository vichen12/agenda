import { AlertTriangle, CircleAlert, Wrench } from "lucide-react";
import type { Problema } from "@/lib/diagnostico";
import { Chip } from "./Chip";

export function Diagnostico({ problemas, completo }: { problemas: Problema[]; completo: boolean }) {
  if (!problemas.length) return null;
  return (
    <div className={completo ? "mx-auto max-w-lg space-y-4 px-4 py-12" : "space-y-2 pb-4"}>
      {completo && (
        <div className="mb-6 flex items-center gap-4">
          <Chip Icono={Wrench} tono="ambar" tamano="xl" />
          <div>
            <h1 className="text-[1.9rem] font-semibold leading-tight tracking-[-0.03em]">Falta un paso</h1>
            <p className="mt-1 text-suave">La agenda está publicada, pero todavía no puede arrancar.</p>
          </div>
        </div>
      )}
      {problemas
        .filter((p) => completo || !p.grave)
        .map((p) => (
          <div key={p.que} className={`rounded-[20px] px-4 py-3.5 text-sm ${p.grave ? "bg-peligro-suave text-[#991b1b]" : "bg-aviso-suave text-[#92400e]"}`}>
            <div className="flex items-start gap-2 font-semibold">
              {p.grave ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
              {p.que}
            </div>
            <p className="mt-1 pl-6 leading-relaxed opacity-90">{p.como}</p>
          </div>
        ))}
    </div>
  );
}
