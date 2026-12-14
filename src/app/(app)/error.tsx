"use client";
// Si una pantalla falla, se muestra esto en vez de la pantalla en blanco de Next.
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Chip } from "@/components/Chip";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="tarjeta mt-10 flex flex-col items-center gap-3 p-8 text-center">
      <Chip Icono={TriangleAlert} tono="rojo" tamano="lg" />
      <h1 className="text-xl font-semibold tracking-[-0.02em]">Algo falló al cargar esta pantalla</h1>
      <p className="max-w-[40ch] text-sm text-suave">
        Probá de nuevo. Si sigue, pasale a Claude este código: <span className="font-mono">{error.digest ?? "sin código"}</span>
      </p>
      <button className="boton boton-primario mt-2" onClick={reset}>
        <RotateCcw className="h-4 w-4" /> Reintentar
      </button>
    </div>
  );
}
