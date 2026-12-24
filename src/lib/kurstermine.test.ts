import { describe, expect, it } from "vitest";
import {
  KURS_DAUER_STANDARD_MINUTEN,
  MAX_KURS_DAUER_MINUTEN,
  MAX_PLAETZE_MAX,
  alsZeitpunkt,
  baueWochenraster,
  findeKonflikte,
  gruppiereUeberschneidungen,
  isoKalenderwoche,
  istKursDauer,
  istKursFormat,
  istTagesschluessel,
  istVergangen,
  kursEnde,
  montagVon,
  normalisiereRaum,
  pruefeKurstermin,
  qualifikationsSchluessel,
  tagPlusTage,
  tagesschluessel,
  ueberschneidenSich,
  wocheTage,
  wochenBeginn,
  type KonfliktKandidat,
  type KursterminEingabe,
} from "./kurstermine";

const basis: KursterminEingabe = {
  kurstypId: 1,
  trainerId: 2,
  datum: "2026-06-15",
  uhrzeit: "18:00",
  raum: "Studio 1",
  dauerMinuten: KURS_DAUER_STANDARD_MINUTEN,
  maxPlaetze: 12,
  format: "Studio",
};

const stichtag = new Date(2026, 0, 1, 0, 0);

describe("istKursFormat", () => {
  it("akzeptiert Studio und Live-Stream", () => {
    expect(istKursFormat("Studio")).toBe(true);
    expect(istKursFormat("Live-Stream")).toBe(true);
  });

  it("lehnt andere Formate ab", () => {
    expect(istKursFormat("Online")).toBe(false);
    expect(istKursFormat("")).toBe(false);
  });
});

describe("istKursDauer", () => {
  it("akzeptiert die angebotenen Dauern", () => {
    expect(istKursDauer(KURS_DAUER_STANDARD_MINUTEN)).toBe(true);
    expect(istKursDauer(90)).toBe(true);
    expect(istKursDauer(MAX_KURS_DAUER_MINUTEN)).toBe(true);
  });

  it("lehnt andere Werte ab", () => {
    expect(istKursDauer(0)).toBe(false);
    expect(istKursDauer(200)).toBe(false);
    expect(istKursDauer(62)).toBe(false);
  });
});

describe("alsZeitpunkt", () => {
  it("baut Datum und Uhrzeit zusammen", () => {
    const zeitpunkt = alsZeitpunkt("2026-06-15", "18:30");
    expect(zeitpunkt?.getTime()).toBe(new Date(2026, 5, 15, 18, 30).getTime());
  });

  it("lehnt ein unmoegliches Datum ab (31.02.)", () => {
    expect(alsZeitpunkt("2026-02-31", "10:00")).toBeNull();
  });

  it("lehnt ein falsches Format ab", () => {
    expect(alsZeitpunkt("15.06.2026", "18:00")).toBeNull();
    expect(alsZeitpunkt("2026-06-15", "18")).toBeNull();
    expect(alsZeitpunkt("2026-06-15", "25:00")).toBeNull();
  });
});

describe("pruefeKurstermin - gueltige Eingabe", () => {
  it("liefert Zeitpunkt, Raum und Dauer", () => {
    const ergebnis = pruefeKurstermin(basis, { stichtag });
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) {
      expect(ergebnis.beginn.getTime()).toBe(
        new Date(2026, 5, 15, 18, 0).getTime(),
      );
      expect(ergebnis.raum).toBe("Studio 1");
      expect(ergebnis.dauerMinuten).toBe(KURS_DAUER_STANDARD_MINUTEN);
    }
  });

  it("nimmt die gewaehlte Dauer an", () => {
    const ergebnis = pruefeKurstermin({ ...basis, dauerMinuten: 90 }, { stichtag });
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) expect(ergebnis.dauerMinuten).toBe(90);
  });
});

describe("pruefeKurstermin - Pflichtfelder", () => {
  it("verlangt einen Kurstyp", () => {
    const ergebnis = pruefeKurstermin({ ...basis, kurstypId: null }, { stichtag });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.felder.kurstypId).toBeDefined();
  });

  it("verlangt einen Trainer", () => {
    const ergebnis = pruefeKurstermin({ ...basis, trainerId: null }, { stichtag });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.felder.trainerId).toBeDefined();
  });
});

describe("pruefeKurstermin - Raum und Format", () => {
  it("verlangt bei Studio einen Raum", () => {
    const ergebnis = pruefeKurstermin({ ...basis, raum: "   " }, { stichtag });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.felder.raum).toBeDefined();
  });

  it("erlaubt Live-Stream ohne Raum und setzt den Raum auf null", () => {
    const ergebnis = pruefeKurstermin(
      { ...basis, format: "Live-Stream", raum: "" },
      { stichtag },
    );
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) expect(ergebnis.raum).toBeNull();
  });

  it("lehnt ein unbekanntes Format ab", () => {
    const ergebnis = pruefeKurstermin({ ...basis, format: "Online" }, { stichtag });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.felder.format).toBeDefined();
  });

  it("lehnt einen Kursbeginn in der Vergangenheit ab", () => {
    const ergebnis = pruefeKurstermin(basis, {
      stichtag: new Date(2026, 6, 1),
    });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.felder.beginn).toBeDefined();
  });
});

describe("pruefeKurstermin - Platzzahl und Dauer", () => {
  it("akzeptiert die Grenzen der Platzzahl", () => {
    expect(pruefeKurstermin({ ...basis, maxPlaetze: 1 }, { stichtag }).ok).toBe(
      true,
    );
    expect(
      pruefeKurstermin({ ...basis, maxPlaetze: MAX_PLAETZE_MAX }, { stichtag })
        .ok,
    ).toBe(true);
  });

  it("lehnt 0, zu viele Plaetze und eine fehlende Zahl ab", () => {
    for (const maxPlaetze of [0, MAX_PLAETZE_MAX + 1, null]) {
      const ergebnis = pruefeKurstermin({ ...basis, maxPlaetze }, { stichtag });
      expect(ergebnis.ok).toBe(false);
      if (!ergebnis.ok) expect(ergebnis.felder.maxPlaetze).toBeDefined();
    }
  });

  it("lehnt eine unzulaessige Dauer ab", () => {
    for (const dauerMinuten of [0, 200, null]) {
      const ergebnis = pruefeKurstermin(
        { ...basis, dauerMinuten },
        { stichtag },
      );
      expect(ergebnis.ok).toBe(false);
      if (!ergebnis.ok) expect(ergebnis.felder.dauerMinuten).toBeDefined();
    }
  });
});

describe("pruefeKurstermin - Trainer-Qualifikation", () => {
  const qualifikationen = new Set([qualifikationsSchluessel(1, 2)]);

  it("erlaubt einen Trainer, der den Kurs gibt", () => {
    expect(pruefeKurstermin(basis, { stichtag, qualifikationen }).ok).toBe(true);
  });

  it("lehnt einen Trainer ab, der den Kurs nicht gibt", () => {
    const ergebnis = pruefeKurstermin(
      { ...basis, trainerId: 3 },
      { stichtag, qualifikationen },
    );
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.felder.trainerId).toBeDefined();
  });

  it("prueft die Qualifikation nicht, wenn keine Liste uebergeben wird", () => {
    expect(pruefeKurstermin({ ...basis, trainerId: 99 }, { stichtag }).ok).toBe(
      true,
    );
  });
});

describe("tagesschluessel", () => {
  it("liefert den Kalendertag in Europe/Berlin", () => {
    expect(tagesschluessel(new Date(2026, 5, 15, 23, 30))).toBe("2026-06-15");
  });
});


describe("istVergangen", () => {
  it("erkennt einen Termin vor dem Stichtag", () => {
    expect(istVergangen(new Date(2026, 0, 1), new Date(2026, 5, 1))).toBe(true);
    expect(istVergangen(new Date(2026, 6, 1), new Date(2026, 5, 1))).toBe(false);
  });
});

describe("kursEnde", () => {
  it("rechnet die Dauer auf den Beginn", () => {
    expect(kursEnde(new Date(2026, 5, 15, 18, 0), 90).getTime()).toBe(
      new Date(2026, 5, 15, 19, 30).getTime(),
    );
  });
});

describe("ueberschneidenSich", () => {
  const um = (stunde: number, minute = 0) =>
    new Date(2026, 5, 15, stunde, minute);

  it("erkennt denselben Beginn als Ueberschneidung", () => {
    expect(
      ueberschneidenSich(
        { beginn: um(18), dauerMinuten: 60 },
        { beginn: um(18), dauerMinuten: 60 },
      ),
    ).toBe(true);
  });

  it("erkennt Kurse innerhalb der Dauer als Ueberschneidung", () => {
    expect(
      ueberschneidenSich(
        { beginn: um(18), dauerMinuten: 60 },
        { beginn: um(18, 30), dauerMinuten: 60 },
      ),
    ).toBe(true);
  });

  it("erkennt Kurse im Abstand der vollen Dauer als frei", () => {
    expect(
      ueberschneidenSich(
        { beginn: um(18), dauerMinuten: 60 },
        { beginn: um(19), dauerMinuten: 60 },
      ),
    ).toBe(false);
  });

  it("beruecksichtigt unterschiedliche Dauern", () => {
    expect(
      ueberschneidenSich(
        { beginn: um(18), dauerMinuten: 90 },
        { beginn: um(19), dauerMinuten: 60 },
      ),
    ).toBe(true);
    expect(
      ueberschneidenSich(
        { beginn: um(18), dauerMinuten: 60 },
        { beginn: um(19), dauerMinuten: 90 },
      ),
    ).toBe(false);
  });

  it("erkennt weit auseinanderliegende Kurse als frei", () => {
    expect(
      ueberschneidenSich(
        { beginn: um(9), dauerMinuten: 60 },
        { beginn: um(18), dauerMinuten: 60 },
      ),
    ).toBe(false);
  });
});

describe("normalisiereRaum", () => {
  it("ignoriert Gross-/Kleinschreibung und Leerzeichen am Rand", () => {
    expect(normalisiereRaum("  Studio 1 ")).toBe(normalisiereRaum("studio 1"));
  });
});

describe("findeKonflikte", () => {
  const vorhandene = [
    {
      id: 1,
      beginn: new Date(2026, 5, 15, 18, 0),
      dauerMinuten: 60,
      raum: "Studio 1",
      trainerId: 2,
    },
    {
      id: 2,
      beginn: new Date(2026, 5, 15, 20, 0),
      dauerMinuten: 60,
      raum: null,
      trainerId: 3,
    },
  ];

  function kandidat(overrides: Partial<KonfliktKandidat> = {}): KonfliktKandidat {
    return {
      beginn: new Date(2026, 5, 15, 18, 30),
      dauerMinuten: 60,
      raum: "Studio 1",
      trainerId: 9,
      ...overrides,
    };
  }

  it("meldet denselben Raum zur gleichen Zeit", () => {
    const konflikte = findeKonflikte(kandidat({ raum: "studio 1" }), vorhandene);
    expect(konflikte.map((konflikt) => konflikt.art)).toEqual(["raum"]);
  });

  it("meldet denselben Trainer zur gleichen Zeit", () => {
    const konflikte = findeKonflikte(
      kandidat({
        beginn: new Date(2026, 5, 15, 17, 30),
        raum: "Studio 5",
        trainerId: 2,
      }),
      vorhandene,
    );
    expect(konflikte.map((konflikt) => konflikt.art)).toEqual(["trainer"]);
  });

  it("meldet Raum und Trainer, wenn beides kollidiert", () => {
    const konflikte = findeKonflikte(
      kandidat({ beginn: new Date(2026, 5, 15, 18, 0), trainerId: 2 }),
      vorhandene,
    );
    expect(konflikte.map((konflikt) => konflikt.art).sort()).toEqual([
      "raum",
      "trainer",
    ]);
  });

  it("meldet keinen Konflikt bei freiem Raum und freiem Trainer", () => {
    expect(findeKonflikte(kandidat({ raum: "Studio 9" }), vorhandene)).toEqual(
      [],
    );
  });

  it("ignoriert den Termin selbst beim Bearbeiten", () => {
    expect(
      findeKonflikte(
        kandidat({
          beginn: new Date(2026, 5, 15, 18, 0),
          trainerId: 2,
          ausserId: 1,
        }),
        vorhandene,
      ),
    ).toEqual([]);
  });

  it("belegt keinen Raum, wenn der Kandidat online ist", () => {
    expect(
      findeKonflikte(kandidat({ raum: null, trainerId: 9 }), vorhandene),
    ).toEqual([]);
  });

  it("meldet keinen Raumkonflikt fuer einen Online-Termin", () => {
    expect(
      findeKonflikte(
        kandidat({ beginn: new Date(2026, 5, 15, 20, 30), trainerId: 9 }),
        vorhandene,
      ),
    ).toEqual([]);
  });
});

describe("Wochenraster", () => {
  const montag = "2026-12-21";

  it("kennt Montag und die sieben Tage", () => {
    expect(montagVon("2026-12-24")).toBe("2026-12-21");
    expect(tagPlusTage("2026-12-21", 6)).toBe("2026-12-27");
    expect(wocheTage(montag)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
  });

  it("erkennt gueltige Tagesschluessel", () => {
    expect(istTagesschluessel("2026-12-21")).toBe(true);
    expect(istTagesschluessel("2026-2-1")).toBe(false);
    expect(istTagesschluessel("2026-02-31")).toBe(false);
    expect(istTagesschluessel("quatsch")).toBe(false);
  });

  it("berechnet die ISO-Kalenderwoche", () => {
    expect(isoKalenderwoche("2026-01-01")).toBe(1);
    expect(isoKalenderwoche("2025-12-29")).toBe(1);
    expect(isoKalenderwoche("2026-01-05")).toBe(2);
  });

  it("legt den Wochenbeginn eines Zeitpunkts fest", () => {
    expect(wochenBeginn(new Date(2026, 11, 24, 12, 0))).toBe("2026-12-21");
    expect(wochenBeginn(new Date(2026, 11, 21, 12, 0))).toBe("2026-12-21");
  });

  it("gruppiert ueberlappende Termine", () => {
    const um = (stunde: number, minute = 0) =>
      new Date(2026, 11, 22, stunde, minute);
    expect(
      gruppiereUeberschneidungen([
        { beginn: um(18), dauerMinuten: 60 },
        { beginn: um(18), dauerMinuten: 60 },
      ]).map((gruppe) => gruppe.length),
    ).toEqual([2]);
    expect(
      gruppiereUeberschneidungen([
        { beginn: um(18), dauerMinuten: 60 },
        { beginn: um(19), dauerMinuten: 60 },
      ]).map((gruppe) => gruppe.length),
    ).toEqual([1, 1]);
    expect(
      gruppiereUeberschneidungen([
        { beginn: um(18), dauerMinuten: 90 },
        { beginn: um(18, 30), dauerMinuten: 60 },
      ]).map((gruppe) => gruppe.length),
    ).toEqual([2]);
  });

  it("baut das Raster mit Tagen als Spalten und Startzeiten als Zeilen", () => {
    const termin = {
      id: 1,
      beginn: new Date(2026, 11, 22, 18, 0),
      dauerMinuten: 60,
    };
    const raster = baueWochenraster(montag, [termin]);
    expect(raster.tage).toHaveLength(7);
    expect(raster.zeiten).toEqual(["18:00"]);
    expect(raster.zellen[0][1]).toEqual([termin]);
    expect(raster.zellen[0][0]).toBeNull();
  });

  it("ignoriert Termine ausserhalb der Woche", () => {
    const termin = {
      id: 9,
      beginn: new Date(2026, 11, 30, 10, 0),
      dauerMinuten: 60,
    };
    expect(baueWochenraster(montag, [termin]).zeiten).toEqual([]);
  });
});
