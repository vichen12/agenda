"use client";
// Hoja que sube desde abajo (como la de "Más" en Kinora). Se cierra tocando afuera o con Escape.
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
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="anim-aparecer absolute inset-0 bg-[rgba(15,16,32,.32)] backdrop-blur-[2px]" onClick={onCerrar} />
      <div className="anim-subir relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[30px] border-t border-linea bg-white px-5 pt-2 shadow-[0_-20px_60px_-20px_rgba(15,16,32,.35)] sm:rounded-[30px] sm:border sm:pt-5">
        <div className="mx-auto mb-3 mt-1 h-1.5 w-11 rounded-full bg-linea sm:hidden" />
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-[21px] font-semibold tracking-[-0.02em]">{titulo}</h2>
          <button onClick={onCerrar} className="boton-redondo !h-9 !w-9 !rounded-xl" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}
