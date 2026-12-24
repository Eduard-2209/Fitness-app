// Fachliche Regeln rund um Kurstermine (SPEC.md, Feature F-002).
// Bewusst ohne Prisma-Abhaengigkeit, damit die Regeln ohne Datenbank testbar sind.

export const KURS_FORMATE = ["Studio", "Live-Stream"] as const;
export type KursFormat = (typeof KURS_FORMATE)[number];

export function istKursFormat(wert: string): wert is KursFormat {
  return (KURS_FORMATE as readonly string[]).includes(wert);
}

export const MAX_PLAETZE_MIN = 1;
export const MAX_PLAETZE_MAX = 40;

/** Kurse dauern standardmaessig 60 Minuten, andere Laengen sind waehlbar. */
export const KURS_DAUER_STANDARD_MINUTEN = 60;
export const KURS_DAUERN = [30, 45, 60, 75, 90, 120] as const;
export type KursDauer = (typeof KURS_DAUERN)[number];
export const MAX_KURS_DAUER_MINUTEN = Math.max(...KURS_DAUERN);

export function istKursDauer(wert: number): wert is KursDauer {
  return (KURS_DAUERN as readonly number[]).includes(wert);
}

export type KursterminEingabe = {
  kurstypId: number | null;
  trainerId: number | null;
  /** Datum im Format yyyy-mm-dd */
  datum: string;
  /** Uhrzeit im Format HH:mm */
  uhrzeit: string;
  /** Nur beim Format "Studio" noetig. */
  raum: string;
  dauerMinuten: number | null;
  maxPlaetze: number | null;
  format: string;
};

export type KursterminFelder = Partial<
  Record<
    | "kurstypId"
    | "trainerId"
    | "beginn"
    | "raum"
    | "dauerMinuten"
    | "maxPlaetze"
    | "format",
    string
  >
>;

export type KursterminPruefung =
  | { ok: true; beginn: Date; raum: string | null; dauerMinuten: number }
  | { ok: false; felder: KursterminFelder; fehler: string };

/** Schluessel fuer die Kombination aus Kurstyp und Trainer. */
export function qualifikationsSchluessel(
  kurstypId: number,
  trainerId: number,
): string {
  return `${kurstypId}:${trainerId}`;
}

export type KursterminOptionen = {
  stichtag?: Date;
  /** Erlaubte Kurstyp-Trainer-Kombinationen; ohne Angabe wird nicht geprueft. */
  qualifikationen?: ReadonlySet<string>;
};

/**
 * Baut aus Datum (yyyy-mm-dd) und Uhrzeit (HH:mm) einen Zeitpunkt in der
 * Zeitzone des Servers (Europe/Berlin). Gibt null zurueck, wenn das Format
 * ungueltig ist oder es den Tag nicht gibt (z. B. 31.02.).
 */
export function alsZeitpunkt(datum: string, uhrzeit: string): Date | null {
  const datumTreffer = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  const zeitTreffer = /^(\d{2}):(\d{2})$/.exec(uhrzeit);
  if (!datumTreffer || !zeitTreffer) return null;

  const jahr = Number(datumTreffer[1]);
  const monat = Number(datumTreffer[2]);
  const tag = Number(datumTreffer[3]);
  const stunde = Number(zeitTreffer[1]);
  const minute = Number(zeitTreffer[2]);
  if (monat < 1 || monat > 12) return null;
  if (tag < 1 || tag > 31) return null;
  if (stunde > 23 || minute > 59) return null;

  const zeitpunkt = new Date(jahr, monat - 1, tag, stunde, minute, 0, 0);
  const passt =
    zeitpunkt.getFullYear() === jahr &&
    zeitpunkt.getMonth() === monat - 1 &&
    zeitpunkt.getDate() === tag &&
    zeitpunkt.getHours() === stunde &&
    zeitpunkt.getMinutes() === minute;
  return passt ? zeitpunkt : null;
}

/**
 * Prueft die Eingaben fuer einen neuen oder geaenderten Kurstermin.
 * Liefert bei Erfolg den fertigen Zeitpunkt, sonst Feldfehler.
 */
export function pruefeKurstermin(
  eingabe: KursterminEingabe,
  optionen: KursterminOptionen = {},
): KursterminPruefung {
  const stichtag = optionen.stichtag ?? new Date();
  const felder: KursterminFelder = {};

  if (
    eingabe.kurstypId === null ||
    !Number.isInteger(eingabe.kurstypId) ||
    eingabe.kurstypId <= 0
  ) {
    felder.kurstypId = "Bitte einen Kurstyp waehlen.";
  }
  if (
    eingabe.trainerId === null ||
    !Number.isInteger(eingabe.trainerId) ||
    eingabe.trainerId <= 0
  ) {
    felder.trainerId = "Bitte einen Trainer waehlen.";
  }
  if (
    eingabe.kurstypId !== null &&
    eingabe.trainerId !== null &&
    optionen.qualifikationen &&
    !optionen.qualifikationen.has(
      qualifikationsSchluessel(eingabe.kurstypId, eingabe.trainerId),
    )
  ) {
    felder.trainerId = "Dieser Trainer gibt diesen Kurs nicht.";
  }
  // Online-Kurse brauchen keinen Raum, Studio-Kurse schon.
  const istLiveStream = eingabe.format === "Live-Stream";
  if (!istKursFormat(eingabe.format)) {
    felder.format = "Bitte ein Format waehlen.";
  } else if (!istLiveStream && eingabe.raum.trim() === "") {
    felder.raum = "Bitte einen Raum angeben.";
  }
  if (
    eingabe.dauerMinuten === null ||
    !Number.isInteger(eingabe.dauerMinuten) ||
    !istKursDauer(eingabe.dauerMinuten)
  ) {
    felder.dauerMinuten = "Bitte eine Dauer waehlen.";
  }
  if (
    eingabe.maxPlaetze === null ||
    !Number.isInteger(eingabe.maxPlaetze) ||
    eingabe.maxPlaetze < MAX_PLAETZE_MIN ||
    eingabe.maxPlaetze > MAX_PLAETZE_MAX
  ) {
    felder.maxPlaetze = `Bitte eine Platzzahl zwischen ${MAX_PLAETZE_MIN} und ${MAX_PLAETZE_MAX} angeben.`;
  }
  const beginn = alsZeitpunkt(eingabe.datum, eingabe.uhrzeit);
  if (!beginn) {
    felder.beginn = "Bitte Datum und Uhrzeit angeben.";
  } else if (beginn.getTime() < stichtag.getTime()) {
    felder.beginn = "Der Kursbeginn liegt in der Vergangenheit.";
  }

  if (Object.keys(felder).length > 0) {
    return { ok: false, felder, fehler: "Bitte die markierten Felder pruefen." };
  }
  return {
    ok: true,
    beginn: beginn as Date,
    raum: istLiveStream ? null : eingabe.raum.trim(),
    dauerMinuten: eingabe.dauerMinuten as number,
  };
}

const tagesschluesselFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Tagesschluessel yyyy-mm-dd in Europe/Berlin, zum Gruppieren des Kursplans. */
export function tagesschluessel(beginn: Date): string {
  return tagesschluesselFormat.format(beginn);
}

/** Liegt der Termin vor dem Stichtag? */
export function istVergangen(beginn: Date, stichtag: Date = new Date()): boolean {
  return beginn.getTime() < stichtag.getTime();
}

/** Ein Kurszeitraum, wie ihn die Ueberschneidungspruefung braucht. */
export type Kurszeitraum = { beginn: Date; dauerMinuten: number };

/** Ende eines Kurses. */
export function kursEnde(beginn: Date, dauerMinuten: number): Date {
  return new Date(beginn.getTime() + dauerMinuten * 60_000);
}

/** Ueberschneiden sich zwei Kurse mit ihrer jeweiligen Dauer? */
export function ueberschneidenSich(a: Kurszeitraum, b: Kurszeitraum): boolean {
  return (
    a.beginn.getTime() < kursEnde(b.beginn, b.dauerMinuten).getTime() &&
    b.beginn.getTime() < kursEnde(a.beginn, a.dauerMinuten).getTime()
  );
}

/** Raumvergleich ohne Gross-/Kleinschreibung und ohne Leerzeichen am Rand. */
export function normalisiereRaum(raum: string): string {
  return raum.trim().toLowerCase();
}

export type KonfliktArt = "raum" | "trainer";
export type Konflikt<T> = { art: KonfliktArt; termin: T };

export type KonfliktKandidat = {
  beginn: Date;
  dauerMinuten: number;
  /** null bei Online-Kursen; die belegen keinen Raum. */
  raum: string | null;
  trainerId: number;
  /** Der Termin selbst (beim Bearbeiten), wird nicht mit sich verglichen. */
  ausserId?: number;
};

export type KonfliktTermin = {
  id: number;
  beginn: Date;
  dauerMinuten: number;
  raum: string | null;
  trainerId: number;
};

/**
 * Findet Termine, die mit dem Kandidaten kollidieren: derselbe Raum zur
 * gleichen Zeit oder derselbe Trainer zur gleichen Zeit.
 */
export function findeKonflikte<T extends KonfliktTermin>(
  kandidat: KonfliktKandidat,
  vorhandene: T[],
): Konflikt<T>[] {
  const konflikte: Konflikt<T>[] = [];
  for (const termin of vorhandene) {
    if (kandidat.ausserId !== undefined && termin.id === kandidat.ausserId) {
      continue;
    }
    if (!ueberschneidenSich(kandidat, termin)) continue;
    const gleicherRaum =
      kandidat.raum !== null &&
      termin.raum !== null &&
      normalisiereRaum(termin.raum) === normalisiereRaum(kandidat.raum);
    if (gleicherRaum) {
      konflikte.push({ art: "raum", termin });
    }
    if (termin.trainerId === kandidat.trainerId) {
      konflikte.push({ art: "trainer", termin });
    }
  }
  return konflikte;
}
/** Ein gueltiger Tagesschluessel (yyyy-mm-dd). */
export function istTagesschluessel(wert: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wert)) return false;
  const [jahr, monat, tag] = wert.split("-").map(Number);
  const datum = new Date(Date.UTC(jahr, monat - 1, tag));
  return (
    datum.getUTCFullYear() === jahr &&
    datum.getUTCMonth() === monat - 1 &&
    datum.getUTCDate() === tag
  );
}

/** Verschiebt einen Tagesschluessel um ganze Tage. */
export function tagPlusTage(tag: string, tage: number): string {
  const [jahr, monat, nummer] = tag.split("-").map(Number);
  const datum = new Date(Date.UTC(jahr, monat - 1, nummer));
  datum.setUTCDate(datum.getUTCDate() + tage);
  return datum.toISOString().slice(0, 10);
}

/** Montag (yyyy-mm-dd) der Woche, in der der Tag liegt. */
export function montagVon(tag: string): string {
  const [jahr, monat, nummer] = tag.split("-").map(Number);
  const datum = new Date(Date.UTC(jahr, monat - 1, nummer));
  const wochentag = (datum.getUTCDay() + 6) % 7; // Montag = 0
  return tagPlusTage(tag, -wochentag);
}

/** Montag (yyyy-mm-dd) der Woche eines Zeitpunkts (Europe/Berlin). */
export function wochenBeginn(beginn: Date): string {
  return montagVon(tagesschluessel(beginn));
}

/** Die sieben Tage Montag bis Sonntag einer Woche. */
export function wocheTage(montag: string): string[] {
  return Array.from({ length: 7 }, (_, index) => tagPlusTage(montag, index));
}

/** ISO-Kalenderwoche (1-53) eines Tages. */
export function isoKalenderwoche(tag: string): number {
  const [jahr, monat, nummer] = tag.split("-").map(Number);
  const datum = new Date(Date.UTC(jahr, monat - 1, nummer));
  const wochentag = (datum.getUTCDay() + 6) % 7; // Montag = 0
  datum.setUTCDate(datum.getUTCDate() - wochentag + 3); // Donnerstag der Woche
  const ersterDonnerstag = new Date(Date.UTC(datum.getUTCFullYear(), 0, 4));
  const versatz = (ersterDonnerstag.getUTCDay() + 6) % 7;
  ersterDonnerstag.setUTCDate(ersterDonnerstag.getUTCDate() - versatz + 3);
  return (
    1 +
    Math.round((datum.getTime() - ersterDonnerstag.getTime()) / 604_800_000)
  );
}

const uhrzeitSchluesselFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Berlin",
  hour: "2-digit",
  minute: "2-digit",
});

/** Startzeit als HH:mm in Europe/Berlin, z. B. "18:00". */
export function uhrzeitschluessel(beginn: Date): string {
  return uhrzeitSchluesselFormat.format(beginn);
}

/**
 * Fasst Termine eines Tages, die sich zeitlich ueberschneiden, zu Gruppen
 * zusammen (jede Gruppe steht spaeter nebeneinander).
 */
export function gruppiereUeberschneidungen<T extends Kurszeitraum>(
  termine: T[],
): T[][] {
  const sortiert = [...termine].sort(
    (a, b) => a.beginn.getTime() - b.beginn.getTime(),
  );
  const gruppen: T[][] = [];
  for (const termin of sortiert) {
    const letzte = gruppen[gruppen.length - 1];
    if (
      letzte &&
      letzte.some((vorhanden) => ueberschneidenSich(vorhanden, termin))
    ) {
      letzte.push(termin);
    } else {
      gruppen.push([termin]);
    }
  }
  return gruppen;
}

export type Wochenraster<T> = {
  /** Sieben Tagesschluessel, Montag bis Sonntag. */
  tage: string[];
  /** Sortierte Startzeiten (HH:mm), die in der Woche vorkommen. */
  zeiten: string[];
  /** zellen[zeile][tag]: ueberlappende Termine oder null. */
  zellen: (T[] | null)[][];
};

/**
 * Baut das Wochenraster: Tage als Spalten, Startzeiten als Zeilen. Termine,
 * die sich ueberschneiden, landen in derselben Zelle (nebeneinander).
 */
export function baueWochenraster<T extends Kurszeitraum>(
  montag: string,
  termine: T[],
): Wochenraster<T> {
  const tage = wocheTage(montag);
  const spalte = new Map(tage.map((tag, index) => [tag, index] as const));
  const proTag: T[][] = tage.map(() => []);
  for (const termin of termine) {
    const index = spalte.get(tagesschluessel(termin.beginn));
    if (index !== undefined) proTag[index].push(termin);
  }
  const gruppenProTag = proTag.map((liste) =>
    gruppiereUeberschneidungen(liste),
  );
  const zeiten = [
    ...new Set(
      gruppenProTag.flatMap((gruppen) =>
        gruppen.map((gruppe) => uhrzeitschluessel(gruppe[0].beginn)),
      ),
    ),
  ].sort();
  const zellen = zeiten.map((zeit) =>
    gruppenProTag.map(
      (gruppen) =>
        gruppen.find(
          (gruppe) => uhrzeitschluessel(gruppe[0].beginn) === zeit,
        ) ?? null,
    ),
  );
  return { tage, zeiten, zellen };
}
