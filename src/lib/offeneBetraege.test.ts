import { describe, expect, it } from "vitest";
import { BEZAHLSTATUS, EINZELTERMIN_STATUS } from "./einzeltermin";
import {
  darfBezahlen,
  gruppiereNachMitglied,
  istOffenerBetrag,
  summiereOffeneBetraege,
  zaehleOffeneBetraege,
} from "./offeneBetraege";

const gebucht = EINZELTERMIN_STATUS.GEBUCHT;
const storniert = EINZELTERMIN_STATUS.STORNIERT;

// PT3: nur gebuchte, unbezahlte Termine mit Preis sind offen.
describe("PT3 - offene Betraege erkennen", () => {
  it("ein gebuchter, unbezahlter Termin mit Preis ist offen", () => {
    expect(
      istOffenerBetrag({
        preisCent: 7000,
        status: gebucht,
        bezahlstatus: BEZAHLSTATUS.OFFEN,
      }),
    ).toBe(true);
  });

  it("ein bezahlter Termin ist nicht offen", () => {
    expect(
      istOffenerBetrag({
        preisCent: 7000,
        status: gebucht,
        bezahlstatus: BEZAHLSTATUS.BEZAHLT,
      }),
    ).toBe(false);
  });

  it("ein Inklusivtermin (0 EUR) ist nie offen", () => {
    expect(
      istOffenerBetrag({
        preisCent: 0,
        status: gebucht,
        bezahlstatus: BEZAHLSTATUS.OFFEN,
      }),
    ).toBe(false);
  });

  it("ein abgesagter Termin ist nie offen", () => {
    expect(
      istOffenerBetrag({
        preisCent: 7000,
        status: storniert,
        bezahlstatus: BEZAHLSTATUS.OFFEN,
      }),
    ).toBe(false);
  });
});

// PT3: Summe und Anzahl zaehlen nur die offenen Betraege.
describe("PT3 - Summe und Anzahl", () => {
  const termine = [
    { preisCent: 7000, status: gebucht, bezahlstatus: BEZAHLSTATUS.OFFEN },
    { preisCent: 6000, status: gebucht, bezahlstatus: BEZAHLSTATUS.OFFEN },
    { preisCent: 7000, status: gebucht, bezahlstatus: BEZAHLSTATUS.BEZAHLT },
    { preisCent: 0, status: gebucht, bezahlstatus: BEZAHLSTATUS.BEZAHLT },
    { preisCent: 6000, status: storniert, bezahlstatus: BEZAHLSTATUS.OFFEN },
  ];

  it("summiert nur offene Betraege", () => {
    expect(summiereOffeneBetraege(termine)).toBe(13000);
  });

  it("zaehlt nur offene Betraege", () => {
    expect(zaehleOffeneBetraege(termine)).toBe(2);
  });

  it("ohne offene Betraege ist die Summe 0", () => {
    expect(summiereOffeneBetraege([])).toBe(0);
  });
});

// PT3: die Uebersicht gruppiert nach Mitglied.
describe("PT3 - Gruppierung nach Mitglied", () => {
  it("gruppiert und summiert je Mitglied", () => {
    const gruppen = gruppiereNachMitglied([
      {
        mitgliedNr: "M-1",
        mitgliedName: "Anna",
        preisCent: 7000,
        status: gebucht,
        bezahlstatus: BEZAHLSTATUS.OFFEN,
      },
      {
        mitgliedNr: "M-2",
        mitgliedName: "Ben",
        preisCent: 6000,
        status: gebucht,
        bezahlstatus: BEZAHLSTATUS.OFFEN,
      },
      {
        mitgliedNr: "M-1",
        mitgliedName: "Anna",
        preisCent: 6000,
        status: gebucht,
        bezahlstatus: BEZAHLSTATUS.OFFEN,
      },
    ]);
    expect(gruppen).toHaveLength(2);
    expect(gruppen[0]).toMatchObject({ mitgliedNr: "M-1", summeCent: 13000 });
    expect(gruppen[0].positionen).toHaveLength(2);
    expect(gruppen[1]).toMatchObject({ mitgliedNr: "M-2", summeCent: 6000 });
  });
});

// PT3: Rechtepruefung fuer das Bezahlen.
describe("PT3 - Rechtepruefung", () => {
  it("Admin darf keine Betraege bezahlen, nur ansehen", () => {
    expect(darfBezahlen({ rolle: "admin" }, "M-1")).toBe(false);
  });

  it("Mitglied darf nur den eigenen Betrag bezahlen", () => {
    const sitzung = { rolle: "mitglied" as const, mitgliedNr: "M-1" };
    expect(darfBezahlen(sitzung, "M-1")).toBe(true);
    expect(darfBezahlen(sitzung, "M-2")).toBe(false);
  });

  it("ohne Sitzung darf niemand bezahlen", () => {
    expect(darfBezahlen(null, "M-1")).toBe(false);
  });
});
