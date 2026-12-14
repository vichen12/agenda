"use client";
// La línea chica de la cabecera: cuándo se actualizó STOKA por última vez.
import { useEffect, useState } from "react";
import type { EstadoStoka } from "./SincronizarStoka";

function hace(iso: string, ahora: number) {
  const min = Math.floor((ahora - new Date(iso).getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `hace ${h} h` : "hace más de un día";
}

export function LineaStoka({ porDefecto, corta = false }: { porDefecto: string; corta?: boolean }) {
  const [e, setE] = useState<EstadoStoka | undefined>(undefined);
  const [ahora, setAhora] = useState(0);
  useEffect(() => {
    const ver = () => {
      setE(window.__stoka);
      setAhora(Date.now());
    };
    ver();
    window.addEventListener("agenda:stoka", ver);
    const t = setInterval(() => setAhora(Date.now()), 30_000);
    return () => {
      window.removeEventListener("agenda:stoka", ver);
      clearInterval(t);
    };
  }, []);
  let texto = porDefecto;
  let punto = "";
  let detalle = ""; // versión corta, para la barra de abajo
  if (e?.estado === "actualizando") detalle = e.actualizado_at ? "actualizando…" : "trayendo…";
  else if ((e?.estado === "actualizado" || e?.estado === "al_dia") && e.actualizado_at) detalle = hace(e.actualizado_at, ahora);
  else if (e?.estado === "error") detalle = "no respondió";
  else if (e?.estado === "falta_tabla") detalle = "falta el SQL";
  if (e?.estado === "actualizando") {
    texto = e.actualizado_at ? `STOKA ${hace(e.actualizado_at, ahora)} · actualizando…` : "Trayendo tus reuniones de STOKA…";
    punto = "bg-acento animate-pulse";
  } else if ((e?.estado === "actualizado" || e?.estado === "al_dia") && e.actualizado_at) {
    texto = `STOKA actualizado ${hace(e.actualizado_at, ahora)}`;
    punto = "bg-ok";
  } else if (e?.estado === "error") {
    texto = e.actualizado_at ? `STOKA no respondió · te muestro lo de ${hace(e.actualizado_at, ahora)}` : "STOKA no respondió: pruebo de nuevo en un rato";
    punto = "bg-aviso";
  } else if (e?.estado === "falta_tabla") {
    texto = "Falta el SQL para guardar STOKA";
    punto = "bg-aviso";
  }
  if (corta) {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${punto || "bg-acento"}`} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[13.5px] font-semibold text-tinta">{detalle ? "STOKA" : "Agenda"}</span>
          <span className="block truncate text-[11.5px] text-suave">{detalle || porDefecto}</span>
        </span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-1.5 truncate text-[11.5px] text-suave">
      {punto && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${punto}`} />}
      <span className="truncate">{texto}</span>
    </span>
  );
}
