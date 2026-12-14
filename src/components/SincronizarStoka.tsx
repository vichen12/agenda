"use client";
// Después de mostrar la pantalla, pide actualizar la copia de STOKA (sin frenar nada). Si llegaron
// reuniones nuevas, refresca la pantalla. Avisa a la cabecera cuándo se actualizó.
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export interface EstadoStoka {
  estado: string;
  actualizado_at?: string | null;
  cambio?: boolean;
  error?: string;
}

export function avisarStoka(e: EstadoStoka) {
  window.__stoka = e;
  window.dispatchEvent(new Event("agenda:stoka"));
}

declare global {
  interface Window {
    __stoka?: EstadoStoka;
  }
}

let ultimoPedido = 0;

export function SincronizarStoka() {
  const router = useRouter();
  useEffect(() => {
    const pedir = async () => {
      if (Date.now() - ultimoPedido < 60_000) return; // como mucho una vez por minuto
      ultimoPedido = Date.now();
      avisarStoka({ ...(window.__stoka ?? { estado: "?" }), estado: window.__stoka?.estado === "actualizado" || window.__stoka?.estado === "al_dia" ? window.__stoka.estado : "actualizando" });
      try {
        const r = await fetch("/api/stoka/sincronizar", { method: "POST" });
        if (!r.ok) return avisarStoka({ estado: "error" });
        const j = (await r.json()) as EstadoStoka;
        avisarStoka(j);
        if (j.estado === "actualizado" && j.cambio) router.refresh();
      } catch {
        avisarStoka({ estado: "error" });
      }
    };
    const t = setTimeout(pedir, 400);
    // Al volver a la app (desde otra app o pestaña) también se fija.
    const volver = () => document.visibilityState === "visible" && pedir();
    document.addEventListener("visibilitychange", volver);
    const cada = setInterval(pedir, 5 * 60_000);
    return () => {
      clearTimeout(t);
      clearInterval(cada);
      document.removeEventListener("visibilitychange", volver);
    };
  }, [router]);
  return null;
}
