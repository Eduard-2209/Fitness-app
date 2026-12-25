// BR2 und BR4 aus SPEC.md: online buchen, Buchungslimit und Warteliste.
// Reine Funktionen ohne Datenbank, damit jeder Zweig testbar ist.

import {
  pruefeBuchungsvoraussetzungen,
  type BuchungsAblehnungsgrund,
  type MitgliedschaftFuerBuchung,
} from "./buchungsregeln";

export const BUCHUNG_STATUS = {
  GEBUCHT: "gebucht",
  WARTEND: "wartend",
  STORNIERT: "storniert",
  NICHT_ERSCHIENEN: "nicht_erschienen",
} as const;

export type BuchungStatus =
  (typeof BUCHUNG_STATUS)[keyof typeof BUCHUNG_STATUS];

export function istBuchungStatus(wert: string): wert is BuchungStatus {
  return (Object.values(BUCHUNG_STATUS) as string[]).includes(wert);
}

/** Status, die einen Platz oder Wartelistenplatz belegen. */
export const BUCHUNG_AKTIV_STATUS = [
  BUCHUNG_STATUS.GEBUCHT,
  BUCHUNG_STATUS.WARTEND,
] as const;

/** BR4: je Kurs hoechstens 5 Wartende. */
export const BUCHUNG_WARTELISTE_MAX = 5;

/** BR4: etwa 30 Minuten Zeit, den nachgerueckten Platz zu bestaetigen. */
export const WARTELISTE_BESTAETIGUNG_MINUTEN = 30;

/** Zaehlt diese Buchung auf das Monatslimit? Nur fest gebuchte Plaetze (BR2). */
export function zaehltZumMonatslimit(status: BuchungStatus): boolean {
  return status === BUCHUNG_STATUS.GEBUCHT;
}

export function istKursVoll(
  belegtePlaetze: number,
  maxPlaetze: number,
): boolean {
  return belegtePlaetze >= maxPlaetze;
}

export type BuchungAblehnungsgrund =
  | BuchungsAblehnungsgrund
  | "bereits_gebucht"
  | "kurs_vergangen"
  | "mitglied_gesperrt"
  | "warteliste_voll";

export type BuchungPruefungInput = {
  mitgliedschaft: MitgliedschaftFuerBuchung | null;
  /** Nur fest gebuchte Plaetze im Kalendermonat (wartend zaehlt nicht, BR2). */
  buchungenImMonat: number;
  maxPlaetze: number;
  belegtePlaetze: number;
  /** Anzahl der aktuell Wartenden. */
  wartende: number;
  /** Hat dieses Mitglied schon eine aktive Buchung fuer den Termin? */
  bereitsGebucht: boolean;
  /** BR5: Ist das Mitglied wegen wiederholter No-Shows gesperrt? */
  gesperrt: boolean;
  /** Liegt der Kursbeginn vor dem Stichtag? */
  vergangen: boolean;
  stichtag?: Date;
};

export type BuchungErgebnis =
  | { art: "gebucht" }
  | { art: "wartend"; position: number }
  | { art: "abgelehnt"; grund: BuchungAblehnungsgrund; meldung: string };

function ablehnung(
  grund: BuchungAblehnungsgrund,
  meldung: string,
): BuchungErgebnis {
  return { art: "abgelehnt", grund, meldung };
}

/**
 * Entscheidet, ob eine Buchung als fester Platz, als Wartelistenplatz oder
 * gar nicht zustande kommt. Reihenfolge: schon gebucht, dann BR2
 * (Mitgliedschaft, Tarif, Monatslimit), dann freie Plaetze und Warteliste.
 */
export function pruefeBuchung(input: BuchungPruefungInput): BuchungErgebnis {
  if (input.vergangen) {
    return ablehnung(
      "kurs_vergangen",
      "Dieser Kurs hat schon stattgefunden und ist nicht mehr buchbar.",
    );
  }

  if (input.bereitsGebucht) {
    return ablehnung(
      "bereits_gebucht",
      "Dieses Mitglied hat fuer den Kurs schon eine Buchung.",
    );
  }

  if (input.gesperrt) {
    return ablehnung(
      "mitglied_gesperrt",
      "Dieses Mitglied ist wegen wiederholter No-Shows gesperrt und kann zurzeit keine Kurse buchen.",
    );
  }

  const voraussetzungen = pruefeBuchungsvoraussetzungen({
    mitgliedschaft: input.mitgliedschaft,
    buchungenImMonat: input.buchungenImMonat,
    stichtag: input.stichtag,
  });
  if (!voraussetzungen.erlaubt) {
    return ablehnung(voraussetzungen.grund, voraussetzungen.meldung);
  }

  if (!istKursVoll(input.belegtePlaetze, input.maxPlaetze)) {
    return { art: "gebucht" };
  }
  if (input.wartende >= BUCHUNG_WARTELISTE_MAX) {
    return ablehnung(
      "warteliste_voll",
      `Der Kurs ist voll und die Warteliste ist mit ${BUCHUNG_WARTELISTE_MAX} Personen voll.`,
    );
  }
  return { art: "wartend", position: input.wartende + 1 };
}

/** Eine Wartelisten-Buchung, wie sie die Nachrueck-Regeln brauchen. */
export type WartendeBuchung = {
  id: number;
  gebuchtAm: Date;
  status: BuchungStatus;
  benachrichtigtAm: Date | null;
};

/** BR4: Ist die 30-Minuten-Bestaetigungsfrist abgelaufen? */
export function benachrichtigungAbgelaufen(
  benachrichtigtAm: Date | null,
  jetzt: Date,
): boolean {
  if (benachrichtigtAm === null) return false;
  const frist = WARTELISTE_BESTAETIGUNG_MINUTEN * 60_000;
  return jetzt.getTime() - benachrichtigtAm.getTime() > frist;
}

/** Wartende in Reihenfolge, aelteste zuerst (BR4: first come, first served). */
export function sortiereWartende<T extends WartendeBuchung>(
  wartende: T[],
): T[] {
  return [...wartende]
    .filter((buchung) => buchung.status === BUCHUNG_STATUS.WARTEND)
    .sort((a, b) => a.gebuchtAm.getTime() - b.gebuchtAm.getTime());
}

/** BR4: Wartende, deren Bestaetigungsfrist abgelaufen ist - sie verlieren den Platz. */
export function abgelaufeneWartende<T extends WartendeBuchung>(
  wartende: T[],
  jetzt: Date,
): T[] {
  return sortiereWartende(wartende).filter((buchung) =>
    benachrichtigungAbgelaufen(buchung.benachrichtigtAm, jetzt),
  );
}

/**
 * BR4: Wer rueckt nach? Der aelteste Wartende, dessen Frist nicht abgelaufen
 * ist. null, wenn niemand mehr uebrig ist.
 */
export function naechsterWartender<T extends WartendeBuchung>(
  wartende: T[],
  jetzt: Date = new Date(),
): T | null {
  return (
    sortiereWartende(wartende).find(
      (buchung) => !benachrichtigungAbgelaufen(buchung.benachrichtigtAm, jetzt),
    ) ?? null
  );
}

/**
 * BR4: Ein benachrichtigter Wartender haelt den Platz reserviert, solange die
 * 30-Minuten-Frist laeuft. Solange gilt der Platz als belegt und darf nicht an
 * eine andere Person gehen.
 */
export function reserviertPlatz(
  buchung: Pick<WartendeBuchung, "status" | "benachrichtigtAm">,
  jetzt: Date,
): boolean {
  return (
    buchung.status === BUCHUNG_STATUS.WARTEND &&
    buchung.benachrichtigtAm !== null &&
    !benachrichtigungAbgelaufen(buchung.benachrichtigtAm, jetzt)
  );
}

/** Anzahl der gerade reservierten Plaetze (benachrichtigt, Frist laeuft). */
export function zaehleReservierungen<T extends WartendeBuchung>(
  wartende: T[],
  jetzt: Date,
): number {
  return wartende.filter((buchung) => reserviertPlatz(buchung, jetzt)).length;
}

/** Der Wartende mit laufender Reservierung, aelteste zuerst. */
export function reservierterWartender<T extends WartendeBuchung>(
  wartende: T[],
  jetzt: Date,
): T | null {
  return (
    sortiereWartende(wartende).find((buchung) =>
      reserviertPlatz(buchung, jetzt),
    ) ?? null
  );
}

/** Der naechste Wartende, der noch nie benachrichtigt wurde (first come). */
export function naechsterUnbenachrichtigter<T extends WartendeBuchung>(
  wartende: T[],
): T | null {
  return (
    sortiereWartende(wartende).find(
      (buchung) => buchung.benachrichtigtAm === null,
    ) ?? null
  );
}

/**
 * Belegung eines Termins: fest gebuchte Plaetze plus reservierte Plaetze
 * (laufende Wartelisten-Bestaetigung). Nur diese Summe darf eine neue Buchung
 * als "frei" ansehen (BR4: ein Platz nie an zwei Personen).
 */
export function zaehleBelegung<T extends WartendeBuchung>(
  buchungen: T[],
  jetzt: Date,
): {
  gebuchte: number;
  wartende: number;
  reserviert: number;
  belegtePlaetze: number;
} {
  const gebuchte = buchungen.filter(
    (buchung) => buchung.status === BUCHUNG_STATUS.GEBUCHT,
  ).length;
  const wartende = buchungen.filter(
    (buchung) => buchung.status === BUCHUNG_STATUS.WARTEND,
  ).length;
  const reserviert = zaehleReservierungen(buchungen, jetzt);
  return {
    gebuchte,
    wartende,
    reserviert,
    belegtePlaetze: gebuchte + reserviert,
  };
}

/** Rolle, wie sie fuer die Buchung zaehlt (Teilmenge der Sitzung). */
export type BuchungsSitzung =
  | { rolle: "admin" }
  | { rolle: "mitglied"; mitgliedNr: string }
  | null;

/**
 * Wer wird gebucht? Ein Admin fuer die im Formular gewaehlte Person, ein
 * Mitglied immer nur fuer sich selbst - ein manipuliertes Formularfeld wird
 * ignoriert (serverseitige Rechtepruefung).
 */
export function ermittleBuchungsMitglied(
  sitzung: BuchungsSitzung,
  formMitgliedNr: string | null,
): string | null {
  if (!sitzung) return null;
  if (sitzung.rolle === "mitglied") return sitzung.mitgliedNr;
  const gewaehlt = formMitgliedNr?.trim() ?? "";
  return gewaehlt === "" ? null : gewaehlt;
}
