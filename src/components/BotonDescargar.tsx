"use client";
// En la cabecera del celular: lleva a «Descargar la app» mientras la agenda no esté instalada.
import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export function BotonDescargar() {
  const [instalada, setInstalada] = useState(true);
  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setInstalada(window.matchMedia("(display-mode: standalone)").matches || !!nav.standalone);
  }, []);
  if (instalada) return <span className="ml-auto" />;
  return (
    <Link href="/ajustes" aria-label="Descargar la app" className="boton-redondo ml-auto !flex !w-auto items-center gap-1.5 px-3 text-[13px] font-medium !text-acento-hondo">
      <Download className="h-4 w-4" /> App
    </Link>
  );
}
