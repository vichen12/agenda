"use client";
// Después de mostrar la pantalla, pide actualizar la copia de STOKA (sin frenar nada). Si llegaron
// reuniones nuevas, refresca la pantalla. Avisa a la cabecera cuándo se actualizó.
import { usePathname, useRouter } from "next/navigation";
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
    __sincronizarStoka?: (forzar?: boolean) => void;
  }
}

let ultimoPedido = 0;

export function SincronizarStoka() {
  const router = useRouter();
  const ruta = usePathname();
  useEffect(() => {
    // Al cambiar de sección también se fija (como mucho cada 30 s).
    window.__sincronizarStoka?.();
  }, [ruta]);
  useEffect(() => {
    const pedir = async (forzar = false) => {
      if (!forzar && Date.now() - ultimoPedido < 30_000) return;
      ultimoPedido = Date.now();
      avisarStoka({ ...(window.__stoka ?? { estado: "?" }), estado: window.__stoka?.estado === "actualizado" || window.__stoka?.estado === "al_dia" ? window.__stoka.estado : "actualizando" });
      try {
        const r = await fetch(`/api/stoka/sincronizar${forzar ? "?forzar=1" : ""}`, { method: "POST" });
        if (!r.ok) return avisarStoka({ estado: "error" });
        const j = (await r.json()) as EstadoStoka;
        avisarStoka(j);
        if (j.estado === "actualizado" && j.cambio) router.refresh();
      } catch {
        avisarStoka({ estado: "error" });
      }
    };
    window.__sincronizarStoka = (forzar) => void pedir(forzar);
    const t = setTimeout(() => pedir(), 400);
    // Al volver a la app (desde otra app o pestaña) también se fija.
    const volver = () => document.visibilityState === "visible" && pedir();
    window.addEventListener("focus", volver);
    document.addEventListener("visibilitychange", volver);
    const cada = setInterval(() => pedir(), 2 * 60_000);
    return () => {
      clearTimeout(t);
      clearInterval(cada);
      document.removeEventListener("visibilitychange", volver);
      window.removeEventListener("focus", volver);
      window.__sincronizarStoka = undefined;
    };
  }, [router]);
  return null;
}
