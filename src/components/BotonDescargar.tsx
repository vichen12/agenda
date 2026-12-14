"use client";
// En la barra de abajo del celular: lleva a «Descargar la app» mientras la agenda no esté instalada.
import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export function BotonDescargar({ className = "ml-auto" }: { className?: string }) {
  const [instalada, setInstalada] = useState(true);
  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setInstalada(window.matchMedia("(display-mode: standalone)").matches || !!nav.standalone);
  }, []);
  if (instalada) return null;
  return (
    <Link href="/ajustes" aria-label="Descargar la app" className={`boton-redondo ${className} !border-transparent !bg-acento-suave !text-acento-hondo`}>
      <Download className="h-5 w-5" />
    </Link>
  );
}
