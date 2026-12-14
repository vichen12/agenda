// Las secciones de la agenda, cada una con su color (en Kinora, una sección = un color).
import { CalendarDays, CalendarRange, ListChecks, MessageCircle, Settings2, Sun, type LucideIcon } from "lucide-react";
import type { Tono } from "./Chip";

export interface Seccion {
  href: string;
  texto: string;
  Icono: LucideIcon;
  tono: Tono;
  /** El color del ícono cuando está activa. */
  color: string;
}

export const SECCIONES: Seccion[] = [
  { href: "/", texto: "Hoy", Icono: Sun, tono: "ambar", color: "#d97706" },
  { href: "/semana", texto: "Semana", Icono: CalendarRange, tono: "violeta", color: "#5b5bf6" },
  { href: "/mes", texto: "Mes", Icono: CalendarDays, tono: "azul", color: "#0ea5e9" },
  { href: "/organizar", texto: "Organizar", Icono: ListChecks, tono: "verde", color: "#16a34a" },
];

export const ASISTENTE: Seccion = { href: "/asistente", texto: "Claude", Icono: MessageCircle, tono: "rosa", color: "#db2777" };

/** Abre el chat con el micrófono andando. */
export const HABLAR = "/asistente?hablar=1";

export const AJUSTES: Seccion = { href: "/ajustes", texto: "Ajustes", Icono: Settings2, tono: "gris", color: "#525b6e" };

export const seccion = (href: string) => [...SECCIONES, ASISTENTE, AJUSTES].find((s) => s.href === href)!;

export const activa = (ruta: string, href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));
