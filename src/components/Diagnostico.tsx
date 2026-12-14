import { AlertTriangle, CircleAlert } from "lucide-react";
import type { Problema } from "@/lib/diagnostico";

export function Diagnostico({ problemas, completo }: { problemas: Problema[]; completo: boolean }) {
  if (!problemas.length) return null;
  return (
    <div className={completo ? "mx-auto max-w-lg space-y-4 px-4 py-10" : "space-y-2 pb-4"}>
      {completo && (
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Falta un paso</h1>
          <p className="mt-1 text-suave">La agenda está publicada, pero todavía no puede arrancar.</p>
        </div>
      )}
      {problemas
        .filter((p) => completo || !p.grave)
        .map((p) => (
          <div
            key={p.que}
            className={`rounded-2xl px-4 py-3 text-sm ${p.grave ? "bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100" : "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"}`}
          >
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
