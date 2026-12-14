// Arma un .ics (calendario) con tu agenda, para suscribirte desde Google Calendar u otra app.
import type { ItemAgenda } from "./tipos";

function escapar(t: string) {
  return t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");
}

function fechaUtc(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function fechaDia(iso: string) {
  // Los "todo el día" empiezan a la medianoche de Mendoza (03:00 UTC): se toma el día de Mendoza.
  const d = new Date(new Date(iso).getTime() - 3 * 3600 * 1000);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

/** Corta las líneas a 75 octetos como pide el formato (sin partir caracteres). */
function plegar(linea: string): string {
  const enc = new TextEncoder();
  if (enc.encode(linea).length <= 75) return linea;
  const partes: string[] = [];
  let actual = "";
  for (const ch of linea) {
    if (enc.encode(actual + ch).length > (partes.length ? 74 : 75)) {
      partes.push(actual);
      actual = ch;
    } else actual += ch;
  }
  partes.push(actual);
  return partes.join("\r\n ");
}

export function generarIcs(items: ItemAgenda[], ahora = new Date()): string {
  const sello = fechaUtc(ahora.toISOString());
  const l: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Agenda de Vichen//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Mi agenda",
    "X-WR-TIMEZONE:America/Argentina/Mendoza",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const it of items) {
    l.push("BEGIN:VEVENT");
    l.push(`UID:${it.clave.replace(/[^\w:.-]/g, "-")}@agenda`);
    l.push(`DTSTAMP:${sello}`);
    if (it.todoElDia) {
      l.push(`DTSTART;VALUE=DATE:${fechaDia(it.inicio)}`);
      l.push(`DTEND;VALUE=DATE:${fechaDia(it.fin)}`);
    } else {
      l.push(`DTSTART:${fechaUtc(it.inicio)}`);
      l.push(`DTEND:${fechaUtc(it.fin)}`);
    }
    l.push(`SUMMARY:${escapar(it.titulo)}`);
    const desc = [it.calendario.nombre, it.detalle].filter(Boolean).join(" · ");
    if (desc) l.push(`DESCRIPTION:${escapar(desc)}`);
    if (it.lugar) l.push(`LOCATION:${escapar(it.lugar)}`);
    if (it.tipo === "descanso" || it.tipo === "ocupado") l.push("TRANSP:OPAQUE");
    l.push("END:VEVENT");
  }
  l.push("END:VCALENDAR");
  return l.map(plegar).join("\r\n") + "\r\n";
}
