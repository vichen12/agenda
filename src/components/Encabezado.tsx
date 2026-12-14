import { Settings2 } from "lucide-react";
import Link from "next/link";

export function Encabezado({ arriba, titulo, children }: { arriba?: string; titulo: string; children?: React.ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pb-4 pt-2">
      <div className="min-w-0">
        {arriba && <p className="text-sm font-medium text-acento first-letter:uppercase">{arriba}</p>}
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-balance first-letter:uppercase">{titulo}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-2 pt-1">
        {children}
        <Link href="/ajustes" aria-label="Ajustes" className="rounded-full bg-hundido p-2.5 text-suave">
          <Settings2 className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
}
