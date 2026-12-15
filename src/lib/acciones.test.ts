import { describe, expect, it } from "vitest";
import { reglaRepeticion } from "./acciones";
import { ocurrencias } from "./agenda";
import { diaClave } from "./tiempo";
import { enZona } from "./tiempo";

describe("reglaRepeticion", () => {
  it("lunes a viernes a la mañana no se corre", () => {
    expect(reglaRepeticion("lunes_a_viernes", enZona("2026-12-14", "09:00"), "2026-12-14")).toBe("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
  });
  it("lunes a viernes a las 22 (ya es el día siguiente en UTC) se corre un día", () => {
    expect(reglaRepeticion("lunes_a_viernes", enZona("2026-12-14", "22:00"), "2026-12-14")).toBe("FREQ=WEEKLY;BYDAY=TU,WE,TH,FR,SA");
  });
  it("sin repetición", () => {
    expect(reglaRepeticion("no", new Date(), "2026-12-14")).toBeNull();
  });
  it("martes y jueves, y a las 22 se corre a miércoles y viernes en UTC", () => {
    expect(reglaRepeticion("dias", enZona("2026-12-15", "19:00"), "2026-12-15", { dias: ["ju", "ma"] })).toBe("FREQ=WEEKLY;BYDAY=TU,TH");
    expect(reglaRepeticion("dias", enZona("2026-12-15", "22:00"), "2026-12-15", { dias: ["ma", "ju"] })).toBe("FREQ=WEEKLY;BYDAY=WE,FR");
  });
  it("fines de semana", () => {
    expect(reglaRepeticion("fines_de_semana", enZona("2026-12-19", "10:00"), "2026-12-19")).toBe("FREQ=WEEKLY;BYDAY=SA,SU");
  });
  it("todos los días hasta el 20: la última es el 20 en Mendoza", () => {
    const inicio = enZona("2026-12-15", "22:30");
    const rrule = reglaRepeticion("diario", inicio, "2026-12-15", { hasta: "2026-12-20" })!;
    expect(rrule).toBe("FREQ=DAILY;UNTIL=20261221T025959Z");
    const ev = { inicio: inicio.toISOString(), fin: new Date(inicio.getTime() + 3600000).toISOString(), rrule } as Parameters<typeof ocurrencias>[0];
    const dias = ocurrencias(ev, enZona("2026-12-01"), enZona("2027-01-10")).map((o) => diaClave(o.inicio));
    expect(dias).toEqual(["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  });
});
