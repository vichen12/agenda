"use client";
// Hoja que sube desde abajo (como en iPhone). Se cierra tocando afuera o con Escape.
import { X } from "lucide-react";
import { useEffect } from "react";

export function Hoja({
  abierta,
  onCerrar,
  titulo,
  children,
}: {
  abierta: boolean;
  onCerrar: () => void;
  titulo?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!abierta) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", esc);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = previo;
    };
  }, [abierta, onCerrar]);

  if (!abierta) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="anim-aparecer absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onCerrar} />
      <div className="anim-subir relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[1.75rem] bg-tarjeta px-5 pt-3 shadow-2xl sm:rounded-[1.75rem]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-linea sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
          <button onClick={onCerrar} className="rounded-full bg-hundido p-2 text-suave" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}
