import { describe, expect, it } from "vitest";
import { bloquesRutina, construirAgenda, ocurrencias, porDia } from "./agenda";
import { huecosDelDia } from "./huecos";
import { diaSemana, enZona, fmtHora, lunesDe, sumarDias } from "./tiempo";
import type { EventoFila, RutinaFila } from "./tipos";

const ev = (p: Partial<EventoFila>): EventoFila => ({
  id: "e1", calendario_id: null, titulo: "Algo", notas: null, lugar: null, tipo: "evento",
  inicio: enZona("2026-12-15", "10:00").toISOString(), fin: enZona("2026-12-15", "11:00").toISOString(),
  todo_el_dia: false, rrule: null, avisos_min: [60], origen: "app", pendiente_id: null, ...p,
});

describe("tiempo", () => {
  it("usa la hora de Mendoza", () => {
    expect(enZona("2026-12-15", "10:00").toISOString()).toBe("2026-12-15T13:00:00.000Z");
    expect(fmtHora(new Date("2026-12-15T13:00:00Z"))).toBe("10:00");
  });
  it("día de semana y lunes", () => {
    expect(diaSemana("2026-12-14")).toBe(1); // lunes
    expect(diaSemana("2026-12-20")).toBe(7); // domingo
    expect(lunesDe("2026-12-17")).toBe("2026-12-14");
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("eventos", () => {
  it("evento simple dentro del rango", () => {
    const it = construirAgenda({ desde: "2026-12-15", hasta: "2026-12-15", calendarios: [], eventos: [ev({})], rutina: [] });
    expect(it).toHaveLength(1);
    expect(it[0].origen).toBe("propio");
  });
  it("repetición semanal: una ocurrencia por semana", () => {
    const e = ev({ rrule: "FREQ=WEEKLY;BYDAY=TU" });
    const o = ocurrencias(e, enZona("2026-12-14"), enZona("2026-12-31"));
    expect(o.map((x) => fmtHora(x.inicio))).toEqual(["10:00", "10:00", "10:00"]);
  });
  it("calendario oculto no aparece", () => {
    const it = construirAgenda({
      desde: "2026-12-15", hasta: "2026-12-15",
      calendarios: [{ id: "c1", nombre: "X", color: "#000000", tipo: "propio", ics_url: null, visible: false, orden: 0 }],
      eventos: [ev({ calendario_id: "c1" })], rutina: [],
    });
    expect(it).toHaveLength(0);
  });
});

describe("rutina", () => {
  const dormir: RutinaFila = { id: "r1", titulo: "Dormir", tipo: "descanso", dias: [1, 2, 3, 4, 5, 6, 7], desde: "23:30:00", hasta: "07:30:00", proteger: true };
  it("cruza la medianoche y toma la noche anterior", () => {
    const b = bloquesRutina(dormir, "2026-12-15", "2026-12-15");
    expect(b).toHaveLength(2); // la del 14 que termina el 15 y la del 15
    expect(fmtHora(b[0].fin)).toBe("07:30");
  });
  it("aparece en los dos días que toca", () => {
    const items = construirAgenda({ desde: "2026-12-15", hasta: "2026-12-16", calendarios: [], eventos: [], rutina: [dormir] });
    const m = porDia(items, "2026-12-15", "2026-12-16");
    expect(m.get("2026-12-15")!.length).toBe(2);
  });
});

describe("huecos", () => {
  it("resta lo ocupado y respeta el horario del día", () => {
    const items = construirAgenda({ desde: "2026-12-15", hasta: "2026-12-15", calendarios: [], eventos: [ev({})], rutina: [] });
    const h = huecosDelDia("2026-12-15", items, { desde: "08:00", hasta: "13:00" });
    expect(h.map((x) => [fmtHora(new Date(x.inicio)), fmtHora(new Date(x.fin))])).toEqual([["08:00", "10:00"], ["11:00", "13:00"]]);
  });
  it("lo que no bloquea no resta", () => {
    const items = construirAgenda({ desde: "2026-12-15", hasta: "2026-12-15", calendarios: [], eventos: [],
      rutina: [{ id: "r", titulo: "Gimnasio", tipo: "deporte", dias: [2], desde: "09:00", hasta: "10:00", proteger: false }] });
    expect(huecosDelDia("2026-12-15", items, { desde: "08:00", hasta: "12:00" })).toHaveLength(1);
  });
});
