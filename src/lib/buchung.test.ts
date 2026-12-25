import { describe, expect, it } from "vitest";
import {
  BUCHUNG_STATUS,
  BUCHUNG_WARTELISTE_MAX,
  benachrichtigungAbgelaufen,
  ermittleBuchungsMitglied,
  istKursVoll,
  naechsterUnbenachrichtigter,
  naechsterWartender,
  pruefeBuchung,
  reserviertPlatz,
  reservierterWartender,
  zaehleBelegung,
  zaehleReservierungen,
  zaehltZumMonatslimit,
} from "./buchung";
import { MITGLIEDSCHAFT_STATUS } from "./mitgliedschaft";

const plus = {
  status: MITGLIEDSCHAFT_STATUS.AKTIV,
  gueltigAb: new Date("2026-01-01T00:00:00Z"),
  gueltigBis: null,
  tarif: { name: "Plus", buchungslimitMonat: null },
};
const basic = {
  ...plus,
  tarif: { name: "Basic", buchungslimitMonat: 5 },
};
const stichtag = new Date("2026-06-15T12:00:00Z");

const basis = {
  mitgliedschaft: plus,
  buchungenImMonat: 0,
  maxPlaetze: 10,
  belegtePlaetze: 0,
  wartende: 0,
  bereitsGebucht: false,
  gesperrt: false,
  vergangen: false,
  stichtag,
};

// BR2: freie Plaetze und erlaubte Mitgliedschaft ergeben einen festen Platz
describe("BR2 - Buchung erlaubt", () => {
  it("bucht einen freien Platz", () => {
    expect(pruefeBuchung(basis)).toEqual({ art: "gebucht" });
  });

  it("blockt ohne aktive Mitgliedschaft", () => {
    const ergebnis = pruefeBuchung({ ...basis, mitgliedschaft: null });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "keine_aktive_mitgliedschaft",
    });
  });

  it("blockt eine pausierte Mitgliedschaft", () => {
    const ergebnis = pruefeBuchung({
      ...basis,
      mitgliedschaft: { ...plus, status: MITGLIEDSCHAFT_STATUS.PAUSIERT },
    });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "mitgliedschaft_pausiert",
    });
  });
});

// BR5: eine laufende No-Show-Sperre blockiert jede Kursbuchung.
describe("BR5 - gesperrtes Mitglied", () => {
  it("lehnt trotz freiem Platz und aktiver Mitgliedschaft ab", () => {
    const ergebnis = pruefeBuchung({ ...basis, gesperrt: true });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "mitglied_gesperrt",
    });
  });

  it("weicht auch bei vollem Kurs nicht auf die Warteliste aus", () => {
    const ergebnis = pruefeBuchung({
      ...basis,
      gesperrt: true,
      belegtePlaetze: 10,
      wartende: 0,
    });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "mitglied_gesperrt",
    });
  });
});

// BR2: Basic hoechstens 5 pro Monat, wartende Buchungen zaehlen nicht
describe("BR2 - Buchungslimit", () => {
  it("blockt die sechste feste Buchung im Monat", () => {
    const ergebnis = pruefeBuchung({
      ...basis,
      mitgliedschaft: basic,
      buchungenImMonat: 5,
    });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "buchungslimit_erreicht",
    });
  });

  it("erlaubt die fuenfte feste Buchung im Monat", () => {
    expect(
      pruefeBuchung({ ...basis, mitgliedschaft: basic, buchungenImMonat: 4 }),
    ).toEqual({ art: "gebucht" });
  });

  it("zaehlt nur gebuchte Plaetze zum Monatslimit", () => {
    expect(zaehltZumMonatslimit(BUCHUNG_STATUS.GEBUCHT)).toBe(true);
    expect(zaehltZumMonatslimit(BUCHUNG_STATUS.WARTEND)).toBe(false);
    expect(zaehltZumMonatslimit(BUCHUNG_STATUS.STORNIERT)).toBe(false);
    expect(zaehltZumMonatslimit(BUCHUNG_STATUS.NICHT_ERSCHIENEN)).toBe(false);
  });
});

// BR4: voller Kurs -> Warteliste, hoechstens 5 Wartende
describe("BR4 - Warteliste", () => {
  it("setzt bei vollem Kurs auf die Warteliste", () => {
    const ergebnis = pruefeBuchung({
      ...basis,
      maxPlaetze: 10,
      belegtePlaetze: 10,
      wartende: 0,
    });
    expect(ergebnis).toEqual({ art: "wartend", position: 1 });
  });

  it("nimmt den sechsten Wartenden nicht mehr auf", () => {
    const ergebnis = pruefeBuchung({
      ...basis,
      maxPlaetze: 10,
      belegtePlaetze: 10,
      wartende: BUCHUNG_WARTELISTE_MAX,
    });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "warteliste_voll",
    });
  });

  it("vergibt keinen zweiten Platz an dasselbe Mitglied", () => {
    const ergebnis = pruefeBuchung({ ...basis, bereitsGebucht: true });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "bereits_gebucht",
    });
  });

  it("erkennt einen vollen Kurs", () => {
    expect(istKursVoll(10, 10)).toBe(true);
    expect(istKursVoll(9, 10)).toBe(false);
  });
});

// BR4: nachruecken und 30-Minuten-Bestaetigung
describe("BR4 - Nachruecken", () => {
  const wartende = [
    {
      id: 3,
      gebuchtAm: new Date("2026-06-01T09:00:00Z"),
      status: BUCHUNG_STATUS.WARTEND,
      benachrichtigtAm: null,
    },
    {
      id: 1,
      gebuchtAm: new Date("2026-06-01T08:00:00Z"),
      status: BUCHUNG_STATUS.WARTEND,
      benachrichtigtAm: null,
    },
    {
      id: 2,
      gebuchtAm: new Date("2026-06-01T08:30:00Z"),
      status: BUCHUNG_STATUS.WARTEND,
      benachrichtigtAm: null,
    },
  ];

  it("nimmt den aeltesten Wartenden zuerst", () => {
    expect(naechsterWartender(wartende, stichtag)?.id).toBe(1);
  });

  it("ueberspringt einen Wartenden mit abgelaufener Frist", () => {
    const mitAbgelaufen = wartende.map((buchung) =>
      buchung.id === 1
        ? { ...buchung, benachrichtigtAm: new Date("2026-06-15T11:00:00Z") }
        : buchung,
    );
    // Frist ist 30 Minuten; 11:00 + 30 Min < 12:00 -> abgelaufen.
    expect(naechsterWartender(mitAbgelaufen, stichtag)?.id).toBe(2);
  });

  it("gibt null zurueck, wenn niemand mehr uebrig ist", () => {
    expect(naechsterWartender([], stichtag)).toBeNull();
  });

  it("kennt die 30-Minuten-Grenze", () => {
    const start = new Date("2026-06-15T12:00:00Z");
    expect(benachrichtigungAbgelaufen(null, start)).toBe(false);
    expect(
      benachrichtigungAbgelaufen(new Date("2026-06-15T11:45:00Z"), start),
    ).toBe(false);
    expect(
      benachrichtigungAbgelaufen(new Date("2026-06-15T11:29:00Z"), start),
    ).toBe(true);
  });
});

// BR4: Wer benachrichtigt ist, haelt den Platz fuer 30 Minuten reserviert.
describe("BR4 - Reservierung durch Benachrichtigung", () => {
  const wartend = {
    id: 1,
    gebuchtAm: new Date("2026-06-01T08:00:00Z"),
    status: BUCHUNG_STATUS.WARTEND,
    benachrichtigtAm: null,
  };
  const benachrichtigt = {
    ...wartend,
    benachrichtigtAm: new Date("2026-06-15T11:45:00Z"),
  };
  const abgelaufen = {
    ...wartend,
    benachrichtigtAm: new Date("2026-06-15T11:00:00Z"),
  };

  it("reserviert nur, solange die Frist laeuft", () => {
    expect(reserviertPlatz(wartend, stichtag)).toBe(false);
    expect(reserviertPlatz(benachrichtigt, stichtag)).toBe(true);
    expect(reserviertPlatz(abgelaufen, stichtag)).toBe(false);
  });

  it("zaehlt nur laufende Reservierungen", () => {
    expect(
      zaehleReservierungen([wartend, benachrichtigt, abgelaufen], stichtag),
    ).toBe(1);
  });

  it("findet die laufende Reservierung", () => {
    expect(reservierterWartender([wartend, benachrichtigt], stichtag)?.id).toBe(
      1,
    );
    expect(reservierterWartender([wartend, abgelaufen], stichtag)).toBeNull();
  });

  it("benachrichtigt nur, wer noch nie benachrichtigt wurde", () => {
    expect(naechsterUnbenachrichtigter([benachrichtigt, wartend])?.id).toBe(1);
    expect(
      naechsterUnbenachrichtigter([benachrichtigt, abgelaufen]),
    ).toBeNull();
  });

  it("zaehlt reservierte Plaetze als belegt", () => {
    const gebucht = {
      id: 2,
      gebuchtAm: new Date("2026-06-01T07:00:00Z"),
      status: BUCHUNG_STATUS.GEBUCHT,
      benachrichtigtAm: null,
    };
    expect(zaehleBelegung([gebucht, benachrichtigt, wartend], stichtag)).toEqual(
      {
        gebuchte: 1,
        wartende: 2,
        reserviert: 1,
        belegtePlaetze: 2,
      },
    );
  });
});

// Vergangene Kurse sind nicht mehr buchbar.
describe("Buchung - vergangener Kurs", () => {
  it("lehnt einen Kurs ab, der schon stattgefunden hat", () => {
    const ergebnis = pruefeBuchung({ ...basis, vergangen: true });
    expect(ergebnis).toMatchObject({
      art: "abgelehnt",
      grund: "kurs_vergangen",
    });
  });

  it("bucht einen kommenden Kurs", () => {
    expect(pruefeBuchung({ ...basis, vergangen: false })).toEqual({
      art: "gebucht",
    });
  });
});

// Serverseitige Rechtepruefung: ein Mitglied bucht nur fuer sich selbst.
describe("Buchung - wer bucht", () => {
  const admin = { rolle: "admin" } as const;
  const mitglied = { rolle: "mitglied", mitgliedNr: "M-01" } as const;

  it("Admin bucht die gewaehlte Person", () => {
    expect(ermittleBuchungsMitglied(admin, "M-02")).toBe("M-02");
  });

  it("Admin ohne Auswahl bucht niemanden", () => {
    expect(ermittleBuchungsMitglied(admin, "")).toBeNull();
    expect(ermittleBuchungsMitglied(admin, null)).toBeNull();
  });

  it("Mitglied bucht immer sich selbst, auch bei manipuliertem Feld", () => {
    expect(ermittleBuchungsMitglied(mitglied, "M-02")).toBe("M-01");
    expect(ermittleBuchungsMitglied(mitglied, null)).toBe("M-01");
  });

  it("ohne Sitzung wird niemand gebucht", () => {
    expect(ermittleBuchungsMitglied(null, "M-02")).toBeNull();
  });
});
