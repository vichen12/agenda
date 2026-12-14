"use client";
// «Descargar la app»: instala la agenda como app (con su ícono, a pantalla completa y sin conexión).
import { CheckCircle2, Download, Share, SquarePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Marca } from "./Barra";

type Estado = "instalada" | "lista" | "iphone" | "manual";

export function Instalar() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [pasos, setPasos] = useState(false);

  useEffect(() => {
    const ver = () => {
      const nav = navigator as Navigator & { standalone?: boolean };
      if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return setEstado("instalada");
      if (window.__instalar) return setEstado("lista");
      setEstado(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "iphone" : "manual");
    };
    ver();
    window.addEventListener("agenda:instalable", ver);
    window.addEventListener("appinstalled", () => setEstado("instalada"));
    return () => window.removeEventListener("agenda:instalable", ver);
  }, []);

  async function instalar() {
    const aviso = window.__instalar;
    if (!aviso) return setPasos(true);
    await aviso.prompt();
    const r = await aviso.userChoice;
    window.__instalar = null;
    if (r.outcome === "accepted") setEstado("instalada");
  }

  if (!estado) return null;
  return (
    <section className="anim-entrar tarjeta tarjeta-luz p-5 sm:p-7">
      <div className="flex items-center gap-4">
        <Marca tamano={52} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold leading-tight tracking-[-0.02em]">{estado === "instalada" ? "La app ya está instalada" : "Descargar la app"}</h2>
          <p className="mt-0.5 text-[13.5px] text-suave">
            {estado === "instalada" ? "La abrís desde su ícono, como cualquier app." : "Con su ícono, a pantalla completa, con avisos y abre aunque no tengas señal."}
          </p>
        </div>
        {estado === "instalada" && <CheckCircle2 className="h-7 w-7 shrink-0 text-ok" />}
      </div>
      {estado !== "instalada" && (
        <>
          <button className="boton boton-primario mt-5 w-full !h-12" onClick={() => (estado === "lista" ? instalar() : setPasos((v) => !v))}>
            <Download className="h-[18px] w-[18px]" /> {estado === "lista" ? "Instalar" : "Cómo instalarla"}
          </button>
          {pasos && estado === "iphone" && (
            <ol className="anim-aparecer mt-4 space-y-2.5 text-[14.5px]">
              <li className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl pastel-violeta">1</span>
                <span>
                  Abrila en <b>Safari</b> y tocá <Share className="inline h-4 w-4 align-[-2px]" /> <b>Compartir</b>.
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl pastel-violeta">2</span>
                <span>
                  Elegí <SquarePlus className="inline h-4 w-4 align-[-2px]" /> <b>Agregar a inicio</b> y tocá <b>Agregar</b>.
                </span>
              </li>
            </ol>
          )}
          {pasos && estado === "manual" && (
            <p className="anim-aparecer mt-4 text-[14.5px] leading-relaxed text-suave">
              En Chrome o Edge: menú <b>⋮</b> → <b>Instalar app</b> (o <b>Agregar a la pantalla principal</b> en Android). En Safari de iPhone: Compartir → Agregar a inicio.
            </p>
          )}
        </>
      )}
    </section>
  );
}
