"use client";
import { useEffect } from "react";

/** Registra el service worker (avisos y app instalable). */
export function RegistrarSw() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
