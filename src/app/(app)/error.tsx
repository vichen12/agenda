"use client";
// Si una pantalla falla, se muestra esto en vez de la pantalla en blanco de Next.
import { RotateCcw } from "lucide-react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="tarjeta mt-10 space-y-3 p-6 text-center">
      <h1 className="text-lg font-semibold">Algo falló al cargar esta pantalla</h1>
      <p className="text-sm text-suave">
        Probá de nuevo. Si sigue, pasale a Claude este código: <span className="font-mono">{error.digest ?? "sin código"}</span>
      </p>
      <button className="boton boton-primario" onClick={reset}>
        <RotateCcw className="h-4 w-4" /> Reintentar
      </button>
    </div>
  );
}
