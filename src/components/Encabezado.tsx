// El encabezado de cada pantalla, como en Kinora: ícono en su caja pastel, título grande y bajada.
import { Chip } from "./Chip";
import { seccion } from "./secciones";

export function Encabezado({
  href,
  titulo,
  bajada,
  children,
}: {
  /** La sección (da el ícono y el color). */
  href: string;
  titulo: string;
  bajada?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const s = seccion(href);
  return (
    <header className="anim-entrar mb-6 flex items-center justify-between gap-3 pt-6 lg:pt-9">
      <div className="flex min-w-0 items-center gap-3.5">
        <Chip Icono={s.Icono} tono={s.tono} tamano="xl" className="max-sm:h-12 max-sm:w-12 max-sm:rounded-2xl" />
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.03em] first-letter:uppercase sm:text-[2.3rem]">{titulo}</h1>
          {bajada && <p className="mt-1 text-[14.5px] leading-snug text-suave first-letter:uppercase">{bajada}</p>}
        </div>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
}
