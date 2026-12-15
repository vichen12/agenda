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
    // La app de Android abre la agenda con ?app=android: así el micrófono usa el dictado del teléfono.
    try {
      if (new URLSearchParams(location.search).get("app") === "android" || document.referrer.startsWith("android-app://com.vichen.agenda"))
        sessionStorage.setItem("agenda:app", "android");
    } catch {}
    const guardar = (e: Event) => {
      e.preventDefault();
      window.__instalar = e as Aviso;
      window.dispatchEvent(new Event("agenda:instalable"));
    };
    window.addEventListener("beforeinstallprompt", guardar);

    // Algunas plataformas agregan una insignia fija abajo a la derecha (la de Netlify). No se toca:
    // solo se levanta nuestra barra para que ningún botón quede debajo.
    const mirar = () => {
      const hay = [...document.body.children].some((el) => {
        if (el.id === "__next" || el.tagName === "SCRIPT" || el.tagName === "NEXT-ROUTE-ANNOUNCER") return false;
        if (!/netlify/i.test(el.textContent ?? "") && !/netlify/i.test(el.id + " " + el.className)) return false;
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.bottom > window.innerHeight - 120;
      });
      document.documentElement.classList.toggle("con-insignia", hay);
    };
    const obs = new MutationObserver(() => requestAnimationFrame(mirar));
    obs.observe(document.body, { childList: true, subtree: false });
    const t = setTimeout(mirar, 1500);
    return () => {
      window.removeEventListener("beforeinstallprompt", guardar);
      obs.disconnect();
      clearTimeout(t);
    };
  }, []);
  return null;
}
