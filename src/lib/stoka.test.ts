import { describe, expect, it } from "vitest";
import { normalizarStoka } from "./stoka";

describe("STOKA", () => {
  it("normaliza lo que devuelve list_eventos de STOKA OS", () => {
    const e = normalizarStoka([
      { id: "1", titulo: "Reunión con Leandro", tipo: "reunion", starts_at: "2026-12-15T14:30:00+00:00", ends_at: "2026-12-15T15:30:00+00:00", ubicacion: null, empresa: "Marinozzi SA" },
      { id: "2", titulo: "Feria", starts_at: "2026-12-16T03:00:00+00:00", ends_at: null },
    ]);
    expect(e[0]).toMatchObject({ inicio: "2026-12-15T14:30:00.000Z", fin: "2026-12-15T15:30:00.000Z", todoElDia: false, detalle: "Marinozzi SA" });
    expect(e[1].todoElDia).toBe(true);
  });
});
