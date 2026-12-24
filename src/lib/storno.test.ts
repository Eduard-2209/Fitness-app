import { describe, expect, it } from "vitest";
import { BUCHUNG_STATUS } from "./buchung";
import {
  STORNO_GEBUEHR_CENT,
  darfBuchungStornieren,
  darfStornieren,
  ermittleStornoGebuehr,
  istKurzfristig,
} from "./storno";

const beginn = new Date("2026-06-15T18:00:00Z");
const zweiStundenVorher = new Date("2026-06-15T16:00:00Z");
const kurzVorher = new Date("2026-06-15T17:00:00Z");
const weitVorher = new Date("2026-06-15T10:00:00Z");

// BR1: fixer Betrag nur bei kurzfristiger Absage, Premium zahlt nie.
describe("BR1 - Stornogebuehr", () => {
  const gebucht = BUCHUNG_STATUS.GEBUCHT;

  it("Premium (storno_frei) zahlt nie", () => {
    expect(
      ermittleStornoGebuehr({
        status: gebucht,
        tarifStornoFrei: true,
        beginn,
        jetzt: kurzVorher,
      }),
    ).toBe(0);
    expect(
      ermittleStornoGebuehr({
        status: gebucht,
        tarifStornoFrei: true,
        beginn,
        jetzt: weitVorher,
      }),
    ).toBe(0);
  });

  it("Absage mehr als 2 Stunden vorher ist kostenfrei", () => {
    expect(
      ermittleStornoGebuehr({
        status: gebucht,
        tarifStornoFrei: false,
        beginn,
        jetzt: weitVorher,
      }),
    ).toBe(0);
  });

  it("Absage weniger als 2 Stunden vorher kostet den fixen Betrag", () => {
    expect(
      ermittleStornoGebuehr({
        status: gebucht,
        tarifStornoFrei: false,
        beginn,
        jetzt: kurzVorher,
      }),
    ).toBe(STORNO_GEBUEHR_CENT);
  });

  it("genau 2 Stunden vorher ist noch kostenfrei", () => {
    expect(
      ermittleStornoGebuehr({
        status: gebucht,
        tarifStornoFrei: false,
        beginn,
        jetzt: zweiStundenVorher,
      }),
    ).toBe(0);
  });

  it("eine Absage nach Kursbeginn kostet ebenfalls", () => {
    expect(
      ermittleStornoGebuehr({
        status: gebucht,
        tarifStornoFrei: false,
        beginn,
        jetzt: new Date("2026-06-15T18:30:00Z"),
      }),
    ).toBe(STORNO_GEBUEHR_CENT);
  });

  it("kennt die 2-Stunden-Grenze", () => {
    expect(istKurzfristig(beginn, zweiStundenVorher)).toBe(false);
    expect(istKurzfristig(beginn, kurzVorher)).toBe(true);
  });
});

// BR1/BR4: eine Wartelisten-Buchung hatte nie einen festen Platz und kostet nie.
describe("BR1 - Warteliste stornieren ist kostenfrei", () => {
  it("kurzfristige Absage von der Warteliste kostet nichts", () => {
    expect(
      ermittleStornoGebuehr({
        status: BUCHUNG_STATUS.WARTEND,
        tarifStornoFrei: false,
        beginn,
        jetzt: kurzVorher,
      }),
    ).toBe(0);
  });

  it("auch nach Kursbeginn kostenfrei, solange nicht bestaetigt", () => {
    expect(
      ermittleStornoGebuehr({
        status: BUCHUNG_STATUS.WARTEND,
        tarifStornoFrei: false,
        beginn,
        jetzt: new Date("2026-06-15T18:30:00Z"),
      }),
    ).toBe(0);
  });
});

// BR1: nur aktive Buchungen lassen sich stornieren.
describe("BR1 - was laesst sich stornieren", () => {
  it("nur feste Buchungen und Wartelistenplaetze", () => {
    expect(darfStornieren(BUCHUNG_STATUS.GEBUCHT)).toBe(true);
    expect(darfStornieren(BUCHUNG_STATUS.WARTEND)).toBe(true);
    expect(darfStornieren(BUCHUNG_STATUS.STORNIERT)).toBe(false);
    expect(darfStornieren(BUCHUNG_STATUS.NICHT_ERSCHIENEN)).toBe(false);
  });
});

// BR1: ein Mitglied storniert nur die eigene Buchung, ein Admin jede.
describe("BR1 - wer darf stornieren", () => {
  const admin = { rolle: "admin" } as const;
  const mitglied = { rolle: "mitglied", mitgliedNr: "M-01" } as const;

  it("Admin storniert jede Buchung", () => {
    expect(darfBuchungStornieren(admin, "M-02")).toBe(true);
  });

  it("Mitglied storniert nur die eigene Buchung", () => {
    expect(darfBuchungStornieren(mitglied, "M-01")).toBe(true);
    expect(darfBuchungStornieren(mitglied, "M-02")).toBe(false);
  });

  it("ohne Sitzung darf niemand stornieren", () => {
    expect(darfBuchungStornieren(null, "M-01")).toBe(false);
  });
});
