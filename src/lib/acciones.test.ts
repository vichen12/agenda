import { describe, expect, it } from "vitest";
import { reglaRepeticion } from "./acciones";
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
});
