// BR5 aus SPEC.md: Wer dreimal hintereinander gebucht hat und nicht erschienen
// ist, kann 2 Wochen keine Live-Kurse buchen, in jedem Tarif.
// SPEC-Annahmen (Offene Fragen): Studio und Live-Stream sind gesperrt, Videos
// erlaubt. Zaehler und Sperre werden bei jeder Aenderung aus dem Kursverlauf
// neu berechnet, nicht schrittweise hoch- oder runtergezaehlt.
// Reine Funktionen ohne Datenbank, damit jeder Zweig testbar ist.

/** BR5: ab so vielen No-Shows in Folge greift die Sperre. */
export const NO_SHOW_GRENZE = 3;

/** BR5: Dauer der Sperre in Tagen. */
export const SPERRE_TAGE = 14;

const TAG_MS = 24 * 60 * 60_000;

/** BR5: Ist das Mitglied am Stichtag gesperrt? */
export function istGesperrt(
  gesperrtBis: Date | null,
  jetzt: Date = new Date(),
): boolean {
  return gesperrtBis !== null && gesperrtBis.getTime() > jetzt.getTime();
}

/** Ein Termin im Kursverlauf eines Mitglieds, in zeitlicher Reihenfolge. */
export type AnwesenheitEreignis = {
  /** Kursbeginn des Termins. */
  beginn: Date;
  /** true = erschienen, false = nicht erschienen (No-Show). */
  erschienen: boolean;
};

/** Neuer Zaehlerstand und Sperre eines Mitglieds nach einer Erfassung. */
export type NoShowFolge = {
  /** No-Shows in Folge am Ende des Kursverlaufs. */
  noShowZaehler: number;
  /** Sperre bis zu diesem Zeitpunkt oder null, wenn keine gesetzt ist. */
  gesperrtBis: Date | null;
};

/**
 * BR5: Berechnet Zaehler und Sperre neu aus dem Kursverlauf. Der Zaehler ist die
 * Anzahl der No-Shows am Ende des Verlaufs, ein Besuch setzt ihn auf 0. Ab
 * `NO_SHOW_GRENZE` No-Shows in Folge wird das Mitglied fuer `SPERRE_TAGE` ab dem
 * No-Show gesperrt, der die Folge voll macht. Faellt der Verlauf wieder unter
 * die Grenze (z. B. nach einer Korrektur auf "erschienen"), bleibt gesperrtBis
 * null - die Sperre wird also mit aufgehoben.
 */
export function berechneNoShowFolge(
  verlauf: AnwesenheitEreignis[],
): NoShowFolge {
  let zaehler = 0;
  let sperreAb: Date | null = null;
  for (const ereignis of verlauf) {
    if (ereignis.erschienen) {
      zaehler = 0;
      sperreAb = null;
      continue;
    }
    zaehler += 1;
    if (zaehler === NO_SHOW_GRENZE) {
      sperreAb = ereignis.beginn;
    }
  }
  if (zaehler >= NO_SHOW_GRENZE && sperreAb !== null) {
    return {
      noShowZaehler: zaehler,
      gesperrtBis: new Date(sperreAb.getTime() + SPERRE_TAGE * TAG_MS),
    };
  }
  return { noShowZaehler: zaehler, gesperrtBis: null };
}
