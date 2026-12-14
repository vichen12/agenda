// Mientras llega la pantalla: el esqueleto aparece al instante al tocar una sección.
export default function Cargando() {
  const caja = "animate-pulse rounded-[28px] border border-linea/70 bg-white/70";
  return (
    <div className="pt-6 lg:pt-9" aria-busy="true" aria-label="Cargando">
      <div className="mb-6 flex items-center gap-3.5">
        <div className="h-12 w-12 animate-pulse rounded-2xl bg-hundido sm:h-14 sm:w-14" />
        <div className="space-y-2">
          <div className="h-7 w-44 animate-pulse rounded-xl bg-hundido" />
          <div className="h-4 w-56 animate-pulse rounded-lg bg-hundido" />
        </div>
      </div>
      <div className={`${caja} h-28`} />
      <div className="mt-3 space-y-3">
        <div className={`${caja} h-24`} />
        <div className={`${caja} h-24`} />
        <div className={`${caja} h-24`} />
      </div>
    </div>
  );
}
