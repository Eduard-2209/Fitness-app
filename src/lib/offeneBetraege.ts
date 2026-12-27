// Fachliche Regeln fuer F-008: offene Betraege aus dem Personal Training (PT3).
// Bewusst ohne Prisma-Abhaengigkeit, damit die Regeln ohne Datenbank testbar sind.

import { BEZAHLSTATUS, EINZELTERMIN_STATUS } from "./einzeltermin";

/** Felder eines Einzeltermins, die fuer "offener Betrag?" zaehlen. */
export type Betragsfelder = {
  preisCent: number;
  status: string;
  bezahlstatus: string;
};

/**
 * PT3: Ein Betrag ist offen, wenn der Einzeltermin fest gebucht ist, noch nicht
 * bezahlt wurde und ueberhaupt etwas kostet. Inklusivtermine (0 EUR) und
 * abgesagte Termine sind nie offen.
 */
export function istOffenerBetrag(termin: Betragsfelder): boolean {
  return (
    termin.status === EINZELTERMIN_STATUS.GEBUCHT &&
    termin.bezahlstatus === BEZAHLSTATUS.OFFEN &&
    termin.preisCent > 0
  );
}

/** Summe aller offenen Betraege in Cent. */
export function summiereOffeneBetraege(termine: Betragsfelder[]): number {
  return termine
    .filter(istOffenerBetrag)
    .reduce((summe, termin) => summe + termin.preisCent, 0);
}

/** Anzahl der offenen Betraege. */
export function zaehleOffeneBetraege(termine: Betragsfelder[]): number {
  return termine.filter(istOffenerBetrag).length;
}

/** Ein offener Betrag mit Mitglied, fuer die Gruppierung in der Uebersicht. */
export type BetragMitMitglied = Betragsfelder & {
  mitgliedNr: string;
  mitgliedName: string;
};

export type MitgliedBetraege<T extends BetragMitMitglied> = {
  mitgliedNr: string;
  mitgliedName: string;
  summeCent: number;
  positionen: T[];
};

/**
 * Gruppiert offene Betraege nach Mitglied und summiert sie. Die Reihenfolge der
 * Eingabe bleibt erhalten (erste Nennung eines Mitglieds zuerst).
 */
export function gruppiereNachMitglied<T extends BetragMitMitglied>(
  betraege: T[],
): MitgliedBetraege<T>[] {
  const gruppen = new Map<string, MitgliedBetraege<T>>();
  for (const betrag of betraege) {
    let gruppe = gruppen.get(betrag.mitgliedNr);
    if (!gruppe) {
      gruppe = {
        mitgliedNr: betrag.mitgliedNr,
        mitgliedName: betrag.mitgliedName,
        summeCent: 0,
        positionen: [],
      };
      gruppen.set(betrag.mitgliedNr, gruppe);
    }
    gruppe.summeCent += betrag.preisCent;
    gruppe.positionen.push(betrag);
  }
  return [...gruppen.values()];
}

/** Sitzung, wie sie fuer das Bezahlen zaehlt (Teilmenge der Sitzung). */
export type BezahlBerechtigung =
  | { rolle: "admin" }
  | { rolle: "mitglied"; mitgliedNr: string }
  | null;

/**
 * F-008: bezahlen darf nur das Mitglied selbst. Der Admin sieht die offenen
 * Betraege nur und kann sie nicht begleichen (serverseitige Pruefung).
 */
export function darfBezahlen(
  sitzung: BezahlBerechtigung,
  mitgliedNr: string,
): boolean {
  if (!sitzung) return false;
  if (sitzung.rolle === "admin") return false;
  return sitzung.mitgliedNr === mitgliedNr;
}
