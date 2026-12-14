"use client";
// Barra de abajo: cuatro secciones y el micrófono en el medio.
import { CalendarDays, CalendarRange, ListChecks, Mic, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Hoy", Icono: Sun },
  { href: "/semana", label: "Semana", Icono: CalendarRange },
  { href: "/mes", label: "Mes", Icono: CalendarDays },
  { href: "/organizar", label: "Organizar", Icono: ListChecks },
];

export function abrirVoz() {
  window.dispatchEvent(new Event("agenda:voz"));
}

export function Barra() {
  const ruta = usePathname();
  const activo = (h: string) => (h === "/" ? ruta === "/" : ruta.startsWith(h));
  const tab = (t: (typeof TABS)[number]) => (
    <Link
      key={t.href}
      href={t.href}
      className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${activo(t.href) ? "text-tinta" : "text-tenue"}`}
    >
      <t.Icono className="h-[22px] w-[22px]" strokeWidth={activo(t.href) ? 2.4 : 1.8} />
      {t.label}
    </Link>
  );
  return (
    <nav className="pb-seguro fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-papel/90 backdrop-blur-xl">
      <div className="relative mx-auto flex max-w-lg items-end px-2">
        {TABS.slice(0, 2).map(tab)}
        <div className="flex w-20 justify-center">
          <button
            onClick={abrirVoz}
            aria-label="Dictar"
            className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full bg-acento text-white shadow-[var(--shadow-flotante)] transition-transform active:scale-95"
          >
            <Mic className="h-7 w-7" />
          </button>
        </div>
        {TABS.slice(2).map(tab)}
      </div>
    </nav>
  );
}
