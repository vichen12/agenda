// Todo lo de fechas pasa por acá. La agenda vive en hora de Mendoza aunque el servidor esté en UTC.
import { TZDate } from "@date-fns/tz";
import { addDays } from "date-fns";

export const ZONA = "America/Argentina/Mendoza";

/** "2026-12-14" del día (en Mendoza) de un instante. */
export function diaClave(d: Date): string {
  const z = new TZDate(d.getTime(), ZONA);
  const m = String(z.getMonth() + 1).padStart(2, "0");
  const dd = String(z.getDate()).padStart(2, "0");
  return `${z.getFullYear()}-${m}-${dd}`;
}

/** Instante de las HH:MM de un día "AAAA-MM-DD" en Mendoza. */
export function enZona(dia: string, hora = "00:00"): Date {
  const [a, m, d] = dia.split("-").map(Number);
  const [h, min] = hora.split(":").map(Number);
  return new Date(new TZDate(a, m - 1, d, h || 0, min || 0, 0, ZONA).getTime());
}

export function inicioDelDia(d: Date): Date {
  return enZona(diaClave(d));
}

export function sumarDias(dia: string, n: number): string {
  // Al mediodía para que ningún cambio de hora mueva el día.
  return diaClave(addDays(enZona(dia, "12:00"), n));
}

/** 1 = lunes … 7 = domingo (como en la tabla rutina). */
export function diaSemana(dia: string): number {
  const z = new TZDate(enZona(dia, "12:00").getTime(), ZONA);
  const js = z.getDay();
  return js === 0 ? 7 : js;
}

/** Lunes de la semana del día. */
export function lunesDe(dia: string): string {
  return sumarDias(dia, 1 - diaSemana(dia));
}

export function hoy(ahora = new Date()): string {
  return diaClave(ahora);
}

const fmtHoraI = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false });
const fmtDiaLargoI = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" });
const fmtDiaCortoI = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, weekday: "short", day: "numeric", month: "short" });
const fmtMesI = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, month: "long", year: "numeric" });

export const fmtHora = (d: Date) => fmtHoraI.format(d);
export const fmtDiaLargo = (dia: string) => fmtDiaLargoI.format(enZona(dia, "12:00")).replace(",", "");
export const fmtDiaCorto = (dia: string) => fmtDiaCortoI.format(enZona(dia, "12:00")).replace(/\./g, "").replace(",", "");
export const fmtMes = (dia: string) => fmtMesI.format(enZona(dia, "12:00"));

/** "HH:MM" de un instante, en Mendoza. */
export function horaClave(d: Date): string {
  return fmtHora(d);
}

/** Descripción relativa de un día: "hoy", "mañana", "el jueves 17". */
export function diaRelativo(dia: string, ahora = new Date()): string {
  const h = hoy(ahora);
  if (dia === h) return "hoy";
  if (dia === sumarDias(h, 1)) return "mañana";
  if (dia === sumarDias(h, -1)) return "ayer";
  return fmtDiaLargo(dia);
}

export function minutosEntre(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 60000);
}

/** "Buen día", "Buenas tardes" o "Buenas noches", según la hora en Mendoza. */
export function saludo(ahora = new Date()): string {
  const h = Number(fmtHora(ahora).slice(0, 2));
  if (h >= 5 && h < 13) return "Buen día";
  if (h >= 13 && h < 20) return "Buenas tardes";
  return "Buenas noches";
}
