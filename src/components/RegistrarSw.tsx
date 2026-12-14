"use client";
import { useEffect } from "react";

type Aviso = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global {
  interface Window {
    __instalar?: Aviso | null;
  }
}

/** Registra el service worker (avisos y app instalable) y guarda el pedido de instalación del navegador. */
export function RegistrarSw() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const guardar = (e: Event) => {
      e.preventDefault();
      window.__instalar = e as Aviso;
      window.dispatchEvent(new Event("agenda:instalable"));
    };
    window.addEventListener("beforeinstallprompt", guardar);
    return () => window.removeEventListener("beforeinstallprompt", guardar);
  }, []);
  return null;
}
