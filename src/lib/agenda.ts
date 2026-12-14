// Arma la agenda de un rango juntando todo: tus eventos (con repeticiones), tu rutina fija,
// STOKA y las agendas .ics. Lógica pura: no toca la red ni la base (así se puede probar).
import { RRule, rrulestr } from "rrule";
import {
  COLOR_DESCANSO,
  COLOR_PROPIO,
  COLOR_RUTINA,
  COLOR_STOKA,
  type Calendario,
  type EventoExterno,
  type EventoFila,
  type ItemAgenda,
  type RutinaFila,
} from "./tipos";
import { diaClave, diaSemana, enZona, sumarDias } from "./tiempo";

export interface FuentesAgenda {
  desde: string; // "AAAA-MM-DD" (incluido)
  hasta: string; // "AAAA-MM-DD" (incluido)
  calendarios: Calendario[];
  eventos: EventoFila[];
  rutina: RutinaFila[];
  stoka?: EventoExterno[];
  ics?: { calendario: Calendario; eventos: EventoExterno[] }[];
}

const hhmm = (t: string) => t.slice(0, 5);

/** Ocurrencias de un evento propio dentro de [ini, fin). */
export function ocurrencias(ev: EventoFila, ini: Date, fin: Date): { inicio: Date; fin: Date }[] {
  const a = new Date(ev.inicio);
  const b = new Date(ev.fin);
  const dur = b.getTime() - a.getTime();
  if (!ev.rrule) {
    return b > ini && a < fin ? [{ inicio: a, fin: b }] : [];
  }
  let regla: RRule;
  try {
    const parsed = rrulestr(ev.rrule.replace(/^RRULE:/i, ""), { dtstart: a });
    regla = parsed instanceof RRule ? parsed : (parsed as unknown as { _rrule: RRule[] })._rrule[0];
  } catch {
    return b > ini && a < fin ? [{ inicio: a, fin: b }] : [];
  }
  // Se busca desde un poco antes para no perder la que empezó ayer y sigue hoy.
  const fechas = regla.between(new Date(ini.getTime() - dur), fin, true);
  return fechas
    .map((f) => ({ inicio: f, fin: new Date(f.getTime() + dur) }))
    .filter((o) => o.fin > ini && o.inicio < fin);
}

/** Bloques de la rutina en el rango (cruza la medianoche si hasta < desde). */
export function bloquesRutina(r: RutinaFila, desde: string, hasta: string): { inicio: Date; fin: Date; dia: string }[] {
  const out: { inicio: Date; fin: Date; dia: string }[] = [];
  // Arranca un día antes por los bloques que cruzan la medianoche (dormir).
  for (let dia = sumarDias(desde, -1); dia <= hasta; dia = sumarDias(dia, 1)) {
    if (!r.dias.includes(diaSemana(dia))) continue;
    const inicio = enZona(dia, hhmm(r.desde));
    const cruza = hhmm(r.hasta) <= hhmm(r.desde);
    const fin = enZona(cruza ? sumarDias(dia, 1) : dia, hhmm(r.hasta));
    out.push({ inicio, fin, dia });
  }
  const ini = enZona(desde);
  const finR = enZona(sumarDias(hasta, 1));
  return out.filter((b) => b.fin > ini && b.inicio < finR);
}

export function construirAgenda(f: FuentesAgenda): ItemAgenda[] {
  const ini = enZona(f.desde);
  const fin = enZona(sumarDias(f.hasta, 1));
  const cal = new Map(f.calendarios.map((c) => [c.id, c]));
  const items: ItemAgenda[] = [];

  for (const ev of f.eventos) {
    const c = ev.calendario_id ? cal.get(ev.calendario_id) : undefined;
    if (c && !c.visible) continue;
    const color = ev.tipo === "descanso" ? COLOR_DESCANSO : (c?.color ?? COLOR_PROPIO);
    for (const o of ocurrencias(ev, ini, fin)) {
      items.push({
        clave: ev.rrule ? `${ev.id}:${o.inicio.toISOString()}` : ev.id,
        origen: "propio",
        filaId: ev.id,
        titulo: ev.titulo,
        inicio: o.inicio.toISOString(),
        fin: o.fin.toISOString(),
        todoElDia: ev.todo_el_dia,
        tipo: ev.tipo,
        lugar: ev.lugar,
        notas: ev.notas,
        calendario: { id: c?.id ?? null, nombre: c?.nombre ?? "Personal", color },
        bloquea: true,
        repite: !!ev.rrule,
        avisoMin: ev.avisos_min?.[0] ?? null,
        serie: ev.rrule ? { inicio: ev.inicio, fin: ev.fin } : undefined,
      });
    }
  }

  for (const r of f.rutina) {
    for (const b of bloquesRutina(r, f.desde, f.hasta)) {
      items.push({
        clave: `rutina:${r.id}:${b.dia}`,
        origen: "rutina",
        filaId: r.id,
        titulo: r.titulo,
        inicio: b.inicio.toISOString(),
        fin: b.fin.toISOString(),
        todoElDia: false,
        tipo: "rutina",
        subtipo: r.tipo,
        calendario: { id: null, nombre: "Rutina", color: r.tipo === "descanso" ? COLOR_DESCANSO : COLOR_RUTINA },
        bloquea: r.proteger,
        repite: true,
      });
    }
  }

  const stokaCal = f.calendarios.find((c) => c.tipo === "stoka");
  if (f.stoka && (!stokaCal || stokaCal.visible)) {
    for (const e of f.stoka) {
      if (new Date(e.fin) <= ini || new Date(e.inicio) >= fin) continue;
      items.push({
        clave: `stoka:${e.id}`,
        origen: "stoka",
        titulo: e.titulo,
        inicio: e.inicio,
        fin: e.fin,
        todoElDia: e.todoElDia,
        tipo: "evento",
        lugar: e.lugar,
        detalle: e.detalle,
        calendario: { id: stokaCal?.id ?? null, nombre: stokaCal?.nombre ?? "STOKA", color: stokaCal?.color ?? COLOR_STOKA },
        bloquea: true,
      });
    }
  }

  for (const fuente of f.ics ?? []) {
    if (!fuente.calendario.visible) continue;
    for (const e of fuente.eventos) {
      if (new Date(e.fin) <= ini || new Date(e.inicio) >= fin) continue;
      items.push({
        clave: `ics:${fuente.calendario.id}:${e.id}:${e.inicio}`,
        origen: "ics",
        titulo: e.titulo,
        inicio: e.inicio,
        fin: e.fin,
        todoElDia: e.todoElDia,
        tipo: "evento",
        lugar: e.lugar,
        detalle: e.detalle,
        calendario: { id: fuente.calendario.id, nombre: fuente.calendario.nombre, color: fuente.calendario.color },
        bloquea: true,
      });
    }
  }

  return items.sort(ordenItems);
}

export function ordenItems(a: ItemAgenda, b: ItemAgenda): number {
  if (a.todoElDia !== b.todoElDia) return a.todoElDia ? -1 : 1;
  return a.inicio.localeCompare(b.inicio) || a.titulo.localeCompare(b.titulo);
}

/** Agrupa por día ("AAAA-MM-DD"). Un evento de varios días aparece en cada uno. */
export function porDia(items: ItemAgenda[], desde: string, hasta: string): Map<string, ItemAgenda[]> {
  const m = new Map<string, ItemAgenda[]>();
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) m.set(d, []);
  for (const it of items) {
    const a = new Date(it.inicio);
    // Un evento que termina justo a las 00:00 no ocupa el día siguiente.
    const b = new Date(Math.max(a.getTime(), new Date(it.fin).getTime() - 1));
    for (let d = diaClave(a); d <= diaClave(b); d = sumarDias(d, 1)) {
      m.get(d)?.push(it);
    }
  }
  return m;
}
