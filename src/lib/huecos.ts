// Huecos libres: los ratos del día (entre dia_desde y dia_hasta) donde no hay nada que bloquee.
import type { Hueco, ItemAgenda } from "./tipos";
import { enZona, sumarDias } from "./tiempo";

export function huecosDelDia(
  dia: string,
  items: ItemAgenda[],
  opciones: { desde: string; hasta: string; minimoMin?: number; ahora?: Date },
): Hueco[] {
  const minimo = opciones.minimoMin ?? 15;
  let ini = enZona(dia, opciones.desde.slice(0, 5)).getTime();
  const fin = enZona(dia, opciones.hasta.slice(0, 5)).getTime();
  if (opciones.ahora) ini = Math.max(ini, redondear15(opciones.ahora.getTime()));
  if (fin <= ini) return [];

  const ocupados = items
    .filter((i) => i.bloquea && !i.todoElDia)
    .map((i) => [new Date(i.inicio).getTime(), new Date(i.fin).getTime()] as const)
    .filter(([a, b]) => b > ini && a < fin)
    .sort((x, y) => x[0] - y[0]);

  const out: Hueco[] = [];
  let cursor = ini;
  for (const [a, b] of ocupados) {
    if (a > cursor) agregar(out, cursor, Math.min(a, fin), minimo);
    cursor = Math.max(cursor, b);
    if (cursor >= fin) break;
  }
  if (cursor < fin) agregar(out, cursor, fin, minimo);
  return out;
}

function agregar(out: Hueco[], a: number, b: number, minimo: number) {
  const minutos = Math.round((b - a) / 60000);
  if (minutos >= minimo) out.push({ inicio: new Date(a).toISOString(), fin: new Date(b).toISOString(), minutos });
}

function redondear15(t: number) {
  const q = 15 * 60000;
  return Math.ceil(t / q) * q;
}

export function huecosDelRango(
  desde: string,
  hasta: string,
  items: ItemAgenda[],
  opciones: { desde: string; hasta: string; minimoMin?: number; ahora?: Date },
): { dia: string; huecos: Hueco[] }[] {
  const out: { dia: string; huecos: Hueco[] }[] = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) {
    out.push({ dia: d, huecos: huecosDelDia(d, items, opciones) });
  }
  return out;
}
