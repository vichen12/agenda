// Lee una agenda .ics (Google Calendar, Outlook, la agenda de otro emprendimiento) y devuelve
// los eventos de un rango, con las repeticiones ya expandidas.
import ICAL from "ical.js";
import type { EventoExterno } from "./tipos";
import { enZona } from "./tiempo";

/** Un día entero (VALUE=DATE) va a la medianoche de Mendoza, no a la del servidor. */
function aFecha(t: ICAL.Time): Date {
  if (!t.isDate) return t.toJSDate();
  const p = (n: number) => String(n).padStart(2, "0");
  return enZona(`${t.year}-${p(t.month)}-${p(t.day)}`);
}

const MAX_OCURRENCIAS = 500;

export function eventosDeIcs(texto: string, ini: Date, fin: Date): EventoExterno[] {
  const comp = new ICAL.Component(ICAL.parse(texto));
  const vevents = comp.getAllSubcomponents("vevent");
  const out: EventoExterno[] = [];
  // Los cambios puntuales a una repetición (RECURRENCE-ID) se aplican sobre su evento madre.
  const excepciones = new Map<string, ICAL.Event[]>();
  for (const v of vevents) {
    if (v.hasProperty("recurrence-id")) {
      const uid = String(v.getFirstPropertyValue("uid"));
      excepciones.set(uid, [...(excepciones.get(uid) ?? []), new ICAL.Event(v)]);
    }
  }
  for (const v of vevents) {
    if (v.hasProperty("recurrence-id")) continue;
    const ev = new ICAL.Event(v);
    if (String(v.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") continue;
    for (const ex of excepciones.get(ev.uid) ?? []) ev.relateException(ex);
    const todoElDia = ev.startDate?.isDate ?? false;
    const base = {
      titulo: ev.summary || "(sin título)",
      lugar: ev.location || null,
    };
    if (!ev.isRecurring()) {
      const a = aFecha(ev.startDate);
      const b = ev.endDate ? aFecha(ev.endDate) : new Date(a.getTime() + (todoElDia ? 86400000 : 3600000));
      if (b > ini && a < fin) out.push({ id: ev.uid, inicio: a.toISOString(), fin: b.toISOString(), todoElDia, ...base });
      continue;
    }
    const it = ev.iterator();
    let n = 0;
    for (let next = it.next(); next && n < MAX_OCURRENCIAS; next = it.next(), n++) {
      const det = ev.getOccurrenceDetails(next);
      const a = aFecha(det.startDate);
      if (a >= fin) break;
      const b = aFecha(det.endDate);
      if (b <= ini) continue;
      out.push({
        id: `${ev.uid}:${a.toISOString()}`,
        inicio: a.toISOString(),
        fin: b.toISOString(),
        todoElDia,
        titulo: det.item.summary || base.titulo,
        lugar: det.item.location || base.lugar,
      });
    }
  }
  return out;
}

/** Baja el .ics (webcal:// se trata como https://). Corta a los 8 s para no colgar la agenda. */
export async function bajarIcs(url: string): Promise<string> {
  const u = url.replace(/^webcal:\/\//i, "https://");
  const res = await fetch(u, { signal: AbortSignal.timeout(8000), next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`La agenda respondió ${res.status}`);
  const texto = await res.text();
  if (!texto.includes("BEGIN:VCALENDAR")) throw new Error("El link no es una agenda .ics");
  return texto;
}
