import { describe, expect, it } from "vitest";
import { eventosDeIcs } from "./ics";

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//test//ES
BEGIN:VEVENT
UID:uno@test
DTSTART:20261215T130000Z
DTEND:20261215T140000Z
SUMMARY:Reunión con socio
LOCATION:Café
END:VEVENT
BEGIN:VEVENT
UID:semanal@test
DTSTART:20261214T120000Z
DTEND:20261214T123000Z
RRULE:FREQ=WEEKLY;COUNT=10
SUMMARY:Daily
END:VEVENT
BEGIN:VEVENT
UID:semanal@test
RECURRENCE-ID:20261221T120000Z
DTSTART:20261221T150000Z
DTEND:20261221T153000Z
SUMMARY:Daily movida
END:VEVENT
BEGIN:VEVENT
UID:dia@test
DTSTART;VALUE=DATE:20261218
DTEND;VALUE=DATE:20261219
SUMMARY:Feriado
END:VEVENT
END:VCALENDAR`;

describe("ics", () => {
  it("expande repeticiones, aplica cambios puntuales y respeta el rango", () => {
    const ev = eventosDeIcs(ICS, new Date("2026-12-14T00:00:00Z"), new Date("2026-12-28T00:00:00Z"));
    const titulos = ev.map((e) => e.titulo).sort();
    expect(titulos).toEqual(["Daily", "Daily movida", "Feriado", "Reunión con socio"]);
    expect(ev.find((e) => e.titulo === "Daily movida")!.inicio).toBe("2026-12-21T15:00:00.000Z");
    expect(ev.find((e) => e.titulo === "Feriado")!.todoElDia).toBe(true);
    expect(ev.find((e) => e.titulo === "Feriado")!.inicio).toBe("2026-12-18T03:00:00.000Z");
  });
});
