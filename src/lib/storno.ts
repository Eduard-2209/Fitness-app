// BR1 aus SPEC.md: Absage weniger als 2 Stunden vor Kursbeginn kostet einen
// fixen Betrag je Storno (Annahme: 8 EUR, SPEC nennt 8-10 EUR); Premium zahlt
// nie (storno_frei). Reine Funktionen ohne Datenbank, damit jeder Zweig testbar
// ist.

import { BUCHUNG_STATUS, type BuchungStatus } from "./buchung";

/** BR1: Frist in Minuten - eine Absage ab hier ist kostenfrei. */
export const STORNO_FRIST_MINUTEN = 120;

/** BR1: fester Betrag je Storno in Cent (8,00 EUR). */
export const STORNO_GEBUEHR_CENT = 800;

/**
 * BR1: Liegt die Absage weniger als 2 Stunden vor Kursbeginn? Genau 2 Stunden
 * vorher gilt noch als kostenfrei ("weniger als 2 Stunden").
 */
export function istKurzfristig(beginn: Date, jetzt: Date): boolean {
  const frist = STORNO_FRIST_MINUTEN * 60_000;
  return beginn.getTime() - jetzt.getTime() < frist;
}

/**
 * BR1: Stornogebuehr in Cent. Eine Wartelisten-Buchung (Status wartend) hatte
 * noch keinen festen Platz und kostet beim Absagen nie; Premium (stornoFrei)
 * zahlt nie; sonst kostet nur eine Absage weniger als 2 Stunden vor Kursbeginn
 * den fixen Betrag.
 */
export function ermittleStornoGebuehr(input: {
  status: BuchungStatus;
  tarifStornoFrei: boolean;
  beginn: Date;
  jetzt: Date;
}): number {
  if (input.status === BUCHUNG_STATUS.WARTEND) return 0;
  if (input.tarifStornoFrei) return 0;
  return istKurzfristig(input.beginn, input.jetzt) ? STORNO_GEBUEHR_CENT : 0;
}

/** Nur feste Buchungen und Wartelistenplaetze lassen sich stornieren. */
export function darfStornieren(status: BuchungStatus): boolean {
  return (
    status === BUCHUNG_STATUS.GEBUCHT || status === BUCHUNG_STATUS.WARTEND
  );
}

/** Sitzung, wie sie fuer das Storno zaehlt (Teilmenge der Sitzung). */
export type StornoBerechtigung =
  | { rolle: "admin" }
  | { rolle: "mitglied"; mitgliedNr: string }
  | null;

/**
 * Ein Mitglied storniert nur die eigene Buchung, ein Admin jede. Serverseitige
 * Rechtepruefung, unabhaengig von der Oberflaeche.
 */
export function darfBuchungStornieren(
  sitzung: StornoBerechtigung,
  buchungMitgliedNr: string,
): boolean {
  if (!sitzung) return false;
  if (sitzung.rolle === "admin") return true;
  return sitzung.mitgliedNr === buchungMitgliedNr;
}
