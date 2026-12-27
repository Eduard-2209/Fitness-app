// Fachliche Regeln fuer Personal Training / Einzeltermine (SPEC.md, Feature F-007).
// Bewusst ohne Prisma-Abhaengigkeit, damit die Regeln ohne Datenbank testbar sind.

import {
  pruefeBuchungsvoraussetzungen,
  type BuchungsAblehnungsgrund,
  type MitgliedschaftFuerBuchung,
} from "./buchungsregeln";
import { ueberschneidenSich } from "./kurstermine";

/** Ein Einzeltermin dauert eine Stunde (SPEC: Preis pro Stunde, PT1). */
export const EINZELTERMIN_DAUER_MINUTEN = 60;

/** status eines Einzeltermins. */
export const EINZELTERMIN_STATUS = {
  GEBUCHT: "gebucht",
  STORNIERT: "storniert",
} as const;

export type EinzelterminStatus =
  (typeof EINZELTERMIN_STATUS)[keyof typeof EINZELTERMIN_STATUS];

export function istEinzelterminStatus(wert: string): wert is EinzelterminStatus {
  return (Object.values(EINZELTERMIN_STATUS) as string[]).includes(wert);
}

/** PT3: Bezahlstatus eines Einzeltermins. */
export const BEZAHLSTATUS = {
  OFFEN: "offen",
  BEZAHLT: "bezahlt",
} as const;

export type Bezahlstatus = (typeof BEZAHLSTATUS)[keyof typeof BEZAHLSTATUS];

export function istBezahlstatus(wert: string): wert is Bezahlstatus {
  return (Object.values(BEZAHLSTATUS) as string[]).includes(wert);
}

export type EinzelterminPreisInput = {
  /** PT1: Stundenpreis des Trainers in Cent. */
  trainerPreisCent: number;
  /** PT2: inklusive Einzeltermine pro Monat aus dem Tarif (Premium: 1, sonst 0). */
  inklusiveMonat: number;
  /**
   * Aktive (nicht stornierte) Inklusivtermine des Mitglieds im Kalendermonat.
   * Eine Absage faellt hier heraus - der Inklusivtermin wird dadurch wieder frei.
   */
  bisherInklusive: number;
};

export type EinzelterminPreis = {
  preisCent: number;
  inklusive: boolean;
};

/**
 * PT1/PT2: Preis eines Einzeltermins. Bis zur Inklusivgrenze des Tarifs ist der
 * Termin im Kalendermonat kostenfrei (Premium: 1), jeder weitere kostet den
 * Trainerpreis. Ein abgesagter Inklusivtermin zaehlt nicht mehr mit - der
 * naechste Termin im Monat ist dann wieder inklusive (Annahme).
 */
export function berechneEinzelterminPreis(
  input: EinzelterminPreisInput,
): EinzelterminPreis {
  const inklusive = input.bisherInklusive < input.inklusiveMonat;
  return {
    preisCent: inklusive ? 0 : input.trainerPreisCent,
    inklusive,
  };
}

/** PT3: Ein Inklusivtermin ist sofort bezahlt, ein kostenpflichtiger offen. */
export function startBezahlstatus(preisCent: number): Bezahlstatus {
  return preisCent === 0 ? BEZAHLSTATUS.BEZAHLT : BEZAHLSTATUS.OFFEN;
}

export type EinzelterminPruefung =
  | { erlaubt: true }
  | { erlaubt: false; grund: BuchungsAblehnungsgrund; meldung: string };

/**
 * PT: Vor einem Einzeltermin gilt wie bei Kursen (BR2): die Mitgliedschaft muss
 * aktiv und darf nicht pausiert sein. Das Kurs-Monatslimit und die No-Show-
 * Sperre (BR5) gelten fuer Personal Training nicht.
 */
export function pruefeEinzelterminVoraussetzungen(input: {
  mitgliedschaft: MitgliedschaftFuerBuchung | null;
  stichtag?: Date;
}): EinzelterminPruefung {
  return pruefeBuchungsvoraussetzungen({
    mitgliedschaft: input.mitgliedschaft,
    buchungenImMonat: 0,
    stichtag: input.stichtag,
  });
}

/** Ein Zeitraum, den ein Trainer belegt (Gruppenkurs oder Einzeltermin). */
export type TrainerZeitraum = {
  id: number;
  beginn: Date;
  dauerMinuten: number;
  trainerId: number;
};

/**
 * Der Trainer darf nicht doppelt belegt sein: ein Einzeltermin kollidiert mit
 * jedem zeitlich ueberschneidenden Gruppenkurs oder Einzeltermin desselben
 * Trainers. ausserIds blendet Termine aus (beim Bearbeiten der eigene).
 */
export function findeTrainerUeberschneidung<T extends TrainerZeitraum>(
  kandidat: { beginn: Date; dauerMinuten: number; trainerId: number },
  vorhandene: T[],
  ausserIds: number[] = [],
): T | null {
  return (
    vorhandene.find(
      (termin) =>
        !ausserIds.includes(termin.id) &&
        termin.trainerId === kandidat.trainerId &&
        ueberschneidenSich(kandidat, termin),
    ) ?? null
  );
}
