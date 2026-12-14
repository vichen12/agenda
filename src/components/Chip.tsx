// Un ícono dentro de un cuadrado redondeado pastel (como en Kinora): un tono por sección.
import type { LucideIcon } from "lucide-react";

export type Tono = "azul" | "violeta" | "ambar" | "verde" | "rosa" | "gris" | "rojo";

const TAMANO = {
  sm: { caja: "h-8 w-8 rounded-[10px]", icono: "h-[17px] w-[17px]" },
  md: { caja: "h-10 w-10 rounded-xl", icono: "h-5 w-5" },
  lg: { caja: "h-12 w-12 rounded-2xl", icono: "h-6 w-6" },
  xl: { caja: "h-14 w-14 rounded-[20px]", icono: "h-7 w-7" },
};

export function Chip({ Icono, tono, tamano = "md", className = "" }: { Icono: LucideIcon; tono: Tono; tamano?: keyof typeof TAMANO; className?: string }) {
  const t = TAMANO[tamano];
  return (
    <span className={`grid shrink-0 place-items-center pastel-${tono} ${t.caja} ${className}`} aria-hidden="true">
      <Icono className={t.icono} />
    </span>
  );
}
