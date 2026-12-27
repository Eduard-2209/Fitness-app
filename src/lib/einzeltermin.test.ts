import { describe, expect, it } from "vitest";
import { MITGLIEDSCHAFT_STATUS } from "./mitgliedschaft";
import type { MitgliedschaftFuerBuchung } from "./buchungsregeln";
import {
  BEZAHLSTATUS,
  berechneEinzelterminPreis,
  findeTrainerUeberschneidung,
  pruefeEinzelterminVoraussetzungen,
  startBezahlstatus,
  type TrainerZeitraum,
} from "./einzeltermin";

// PT1: Der Preis haengt am Trainer (Tom 70 EUR, Marie 60 EUR pro Stunde).
describe("PT1 - Preis haengt am Trainer", () => {
  it("ohne Inklusivtermin kostet ein Termin den Trainerpreis", () => {
    expect(
      berechneEinzelterminPreis({
        trainerPreisCent: 7000,
        inklusiveMonat: 0,
        bisherInklusive: 0,
      }),
    ).toEqual({ preisCent: 7000, inklusive: false });
    expect(
      berechneEinzelterminPreis({
        trainerPreisCent: 6000,
        inklusiveMonat: 0,
        bisherInklusive: 3,
      }),
    ).toEqual({ preisCent: 6000, inklusive: false });
  });
});

// PT2: Premium hat einen Einzeltermin pro Monat inklusive, weitere kosten.
describe("PT2 - Premium-Inklusivtermin", () => {
  const premium = { trainerPreisCent: 7000, inklusiveMonat: 1 };

  it("der erste Termin im Monat ist inklusive (0 EUR)", () => {
    expect(
      berechneEinzelterminPreis({ ...premium, bisherInklusive: 0 }),
    ).toEqual({ preisCent: 0, inklusive: true });
  });

  it("jeder weitere Termin im Monat kostet den Trainerpreis", () => {
    expect(
      berechneEinzelterminPreis({ ...premium, bisherInklusive: 1 }),
    ).toEqual({ preisCent: 7000, inklusive: false });
    expect(
      berechneEinzelterminPreis({ ...premium, bisherInklusive: 2 }),
    ).toEqual({ preisCent: 7000, inklusive: false });
  });

  it("Basic und Plus (kein Inklusivtermin) zahlen immer", () => {
    expect(
      berechneEinzelterminPreis({
        trainerPreisCent: 6000,
        inklusiveMonat: 0,
        bisherInklusive: 0,
      }),
    ).toEqual({ preisCent: 6000, inklusive: false });
  });

  it("nach der Absage ist der Inklusivtermin wieder frei (Annahme)", () => {
    // Der abgesagte Inklusivtermin zaehlt nicht mehr, bisherInklusive ist 0.
    expect(
      berechneEinzelterminPreis({ ...premium, bisherInklusive: 0 }),
    ).toEqual({ preisCent: 0, inklusive: true });
  });
});

// PT3: Bezahlstatus startet passend zum Preis.
describe("PT3 - Bezahlstatus", () => {
  it("ein Inklusivtermin startet bezahlt, ein kostenpflichtiger offen", () => {
    expect(startBezahlstatus(0)).toBe(BEZAHLSTATUS.BEZAHLT);
    expect(startBezahlstatus(7000)).toBe(BEZAHLSTATUS.OFFEN);
  });
});

// PT: dieselben Mitgliedschaftsvoraussetzungen wie bei Kursen (BR2).
describe("PT - Buchungsvoraussetzungen", () => {
  const stichtag = new Date("2026-06-15T10:00:00Z");
  const aktiv: MitgliedschaftFuerBuchung = {
    status: MITGLIEDSCHAFT_STATUS.AKTIV,
    gueltigAb: new Date("2026-01-01T00:00:00Z"),
    gueltigBis: null,
    tarif: { name: "Premium", buchungslimitMonat: null },
  };

  it("ohne Mitgliedschaft kein Einzeltermin", () => {
    expect(
      pruefeEinzelterminVoraussetzungen({ mitgliedschaft: null, stichtag })
        .erlaubt,
    ).toBe(false);
  });

  it("pausierte Mitgliedschaft sperrt Einzeltermine", () => {
    expect(
      pruefeEinzelterminVoraussetzungen({
        mitgliedschaft: { ...aktiv, status: MITGLIEDSCHAFT_STATUS.PAUSIERT },
        stichtag,
      }).erlaubt,
    ).toBe(false);
  });

  it("aktive Mitgliedschaft erlaubt Einzeltermine unabhaengig vom Kurslimit", () => {
    const basic: MitgliedschaftFuerBuchung = {
      ...aktiv,
      tarif: { name: "Basic", buchungslimitMonat: 5 },
    };
    expect(
      pruefeEinzelterminVoraussetzungen({ mitgliedschaft: basic, stichtag })
        .erlaubt,
    ).toBe(true);
  });
});

// PT: keine Ueberschneidung zwischen PT und Gruppenkursen.
describe("PT - Trainer darf nicht doppelt belegt sein", () => {
  const beginn = new Date("2026-06-15T18:00:00Z");
  const kurs: TrainerZeitraum = {
    id: 1,
    beginn,
    dauerMinuten: 60,
    trainerId: 7,
  };
  const pt: TrainerZeitraum = {
    id: 2,
    beginn: new Date("2026-06-15T19:00:00Z"),
    dauerMinuten: 60,
    trainerId: 7,
  };

  it("erkennt die Ueberschneidung mit einem Gruppenkurs", () => {
    expect(
      findeTrainerUeberschneidung(
        {
          beginn: new Date("2026-06-15T18:30:00Z"),
          dauerMinuten: 60,
          trainerId: 7,
        },
        [kurs],
      )?.id,
    ).toBe(1);
  });

  it("erkennt die Ueberschneidung mit einem anderen Einzeltermin", () => {
    expect(
      findeTrainerUeberschneidung(
        {
          beginn: new Date("2026-06-15T19:30:00Z"),
          dauerMinuten: 60,
          trainerId: 7,
        },
        [pt],
      )?.id,
    ).toBe(2);
  });

  it("ein anderer Trainer oder ein freier Slot ist kein Konflikt", () => {
    expect(
      findeTrainerUeberschneidung({ beginn, dauerMinuten: 60, trainerId: 8 }, [
        kurs,
      ]),
    ).toBeNull();
    expect(
      findeTrainerUeberschneidung(
        {
          beginn: new Date("2026-06-15T20:00:00Z"),
          dauerMinuten: 60,
          trainerId: 7,
        },
        [kurs, pt],
      ),
    ).toBeNull();
  });

  it("ausserIds blendet den eigenen Termin aus", () => {
    expect(
      findeTrainerUeberschneidung({ beginn, dauerMinuten: 60, trainerId: 7 }, [
        kurs,
      ], [1]),
    ).toBeNull();
  });
});
