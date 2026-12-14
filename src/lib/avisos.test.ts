import { describe, expect, it } from "vitest";
import { avisosQueTocan } from "./avisos";
import { construirAgenda } from "./agenda";
import { enZona } from "./tiempo";
import { PREFERENCIAS_DEFAULT, type EventoFila } from "./tipos";

const ev: EventoFila = {
  id: "e1", calendario_id: null, titulo: "Dentista", notas: null, lugar: "Centro", tipo: "evento",
  inicio: enZona("2026-12-15", "17:00").toISOString(), fin: enZona("2026-12-15", "18:00").toISOString(),
  todo_el_dia: false, rrule: null, avisos_min: [60], origen: "app", pendiente_id: null,
};
const items = construirAgenda({ desde: "2026-12-14", hasta: "2026-12-16", calendarios: [], eventos: [ev], rutina: [] });
const propios = new Map([["e1", [60]]]);

describe("avisos", () => {
  it("avisa una hora antes, una sola vez por ventana", () => {
    const a = avisosQueTocan({ items, avisosPropios: propios, prefs: PREFERENCIAS_DEFAULT, ahora: enZona("2026-12-15", "16:03") });
    expect(a).toHaveLength(1);
    expect(a[0].cuerpo).toContain("57 min");
    expect(avisosQueTocan({ items, avisosPropios: propios, prefs: PREFERENCIAS_DEFAULT, ahora: enZona("2026-12-15", "16:20") })).toHaveLength(0);
  });
  it("resumen de la noche con lo de mañana", () => {
    const a = avisosQueTocan({ items, avisosPropios: propios, prefs: PREFERENCIAS_DEFAULT, ahora: enZona("2026-12-14", "21:31") });
    expect(a[0].titulo).toBe("Mañana tenés 1 cosa");
    expect(a[0].cuerpo).toBe("17:00 Dentista");
  });
});
