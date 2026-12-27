// Datenschicht fuer F-007: Personal Training / Einzeltermine.
// Fachliche Regeln liegen in einzeltermin.ts.

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import {
  aktuelleMitgliedschaft,
  istMitgliedschaftStatus,
} from "./mitgliedschaft";
import {
  pruefeBuchungsvoraussetzungen,
  type MitgliedschaftFuerBuchung,
} from "./buchungsregeln";
import { formatiereUhrzeit } from "./format";
import {
  BEZAHLSTATUS,
  EINZELTERMIN_DAUER_MINUTEN,
  EINZELTERMIN_STATUS,
  berechneEinzelterminPreis,
  findeTrainerUeberschneidung,
  startBezahlstatus,
} from "./einzeltermin";

/** Grosszuegiges Zeitfenster fuer die Trainer-Belegungspruefung. */
const FENSTER_MS = 6 * 60 * 60_000;

const EINZELTERMIN_INCLUDE = {
  trainer: true,
  mitglied: true,
} satisfies Prisma.EinzelterminInclude;

/** F-008: nur gebuchte, unbezahlte Termine mit Preis sind offene Betraege (PT3). */
const OFFENER_BETRAG_WHERE = {
  status: EINZELTERMIN_STATUS.GEBUCHT,
  bezahlstatus: BEZAHLSTATUS.OFFEN,
  preisCent: { gt: 0 },
} satisfies Prisma.EinzelterminWhereInput;

export type EinzelterminMitDetails = Prisma.EinzelterminGetPayload<{
  include: typeof EINZELTERMIN_INCLUDE;
}>;

/** Trainer, die Personal Training anbieten (Stundenpreis gesetzt, PT1). */
export async function listePtTrainer() {
  return prisma.trainer.findMany({
    where: { einzelterminPreis: { not: null } },
    orderBy: { name: "asc" },
  });
}

export async function listeEinzeltermine() {
  return prisma.einzeltermin.findMany({
    orderBy: { beginn: "asc" },
    include: EINZELTERMIN_INCLUDE,
  });
}

export async function listeEinzeltermineFuerMitglied(mitgliedNr: string) {
  return prisma.einzeltermin.findMany({
    where: { mitgliedNr },
    orderBy: { beginn: "asc" },
    include: EINZELTERMIN_INCLUDE,
  });
}

/** F-008: alle offenen PT-Betraege (Admin-Uebersicht), nach Mitglied sortiert. */
export async function listeOffeneBetraege() {
  return prisma.einzeltermin.findMany({
    where: OFFENER_BETRAG_WHERE,
    orderBy: [{ mitglied: { name: "asc" } }, { beginn: "asc" }],
    include: EINZELTERMIN_INCLUDE,
  });
}

/** F-008: die offenen PT-Betraege eines Mitglieds. */
export async function listeOffeneBetraegeFuerMitglied(mitgliedNr: string) {
  return prisma.einzeltermin.findMany({
    where: { ...OFFENER_BETRAG_WHERE, mitgliedNr },
    orderBy: { beginn: "asc" },
    include: EINZELTERMIN_INCLUDE,
  });
}

export async function ladeEinzeltermin(id: number) {
  return prisma.einzeltermin.findUnique({
    where: { id },
    select: {
      id: true,
      mitgliedNr: true,
      trainerId: true,
      status: true,
      beginn: true,
    },
  });
}

function alsBuchungsmitgliedschaft(
  zeile: {
    status: string;
    gueltigAb: Date;
    gueltigBis: Date | null;
    tarif: { name: string; buchungslimitMonat: number | null };
  } | null,
): MitgliedschaftFuerBuchung | null {
  if (!zeile || !istMitgliedschaftStatus(zeile.status)) return null;
  return {
    status: zeile.status,
    gueltigAb: zeile.gueltigAb,
    gueltigBis: zeile.gueltigBis,
    tarif: {
      name: zeile.tarif.name,
      buchungslimitMonat: zeile.tarif.buchungslimitMonat,
    },
  };
}

/**
 * PT2: Aktive (nicht stornierte) Inklusivtermine eines Mitglieds im
 * Kalendermonat des Termins. Eine Absage faellt damit aus der Zaehlung - der
 * Inklusivtermin wird wieder frei (Annahme).
 */
export async function zaehleInklusiveImMonat(
  client: Prisma.TransactionClient,
  mitgliedNr: string,
  stichtag: Date,
): Promise<number> {
  const start = new Date(stichtag.getFullYear(), stichtag.getMonth(), 1);
  const ende = new Date(stichtag.getFullYear(), stichtag.getMonth() + 1, 1);
  return client.einzeltermin.count({
    where: {
      mitgliedNr,
      status: EINZELTERMIN_STATUS.GEBUCHT,
      inklusive: true,
      beginn: { gte: start, lt: ende },
    },
  });
}

/** Belegte Zeitraeume eines Trainers im Umfeld des Termins (Kurse und PT). */
async function ladeTrainerZeitraeume(
  tx: Prisma.TransactionClient,
  trainerId: number,
  beginn: Date,
) {
  const von = new Date(beginn.getTime() - FENSTER_MS);
  const bis = new Date(beginn.getTime() + FENSTER_MS);
  const [kurstermine, einzeltermine] = await Promise.all([
    tx.kurstermin.findMany({
      where: { trainerId, beginn: { gte: von, lte: bis } },
      select: {
        id: true,
        beginn: true,
        dauerMinuten: true,
        trainerId: true,
        kurstyp: { select: { name: true } },
      },
    }),
    tx.einzeltermin.findMany({
      where: {
        trainerId,
        status: EINZELTERMIN_STATUS.GEBUCHT,
        beginn: { gte: von, lte: bis },
      },
      select: { id: true, beginn: true, dauerMinuten: true, trainerId: true },
    }),
  ]);
  return { kurstermine, einzeltermine };
}

export type BucheEinzelterminErgebnis =
  | { art: "gebucht"; id: number; preisCent: number; inklusive: boolean }
  | { art: "abgelehnt"; meldung: string };

/**
 * Bucht einen Einzeltermin. In einer Transaktion wird der Trainer auf
 * Doppelbelegung geprueft (PT/Gruppenkurs) und der Preis berechnet (PT1/PT2).
 */
export async function bucheEinzeltermin(input: {
  mitgliedNr: string;
  trainerId: number;
  beginn: Date;
  stichtag?: Date;
}): Promise<BucheEinzelterminErgebnis> {
  const stichtag = input.stichtag ?? new Date();

  return prisma.$transaction(async (tx) => {
    const trainer = await tx.trainer.findUnique({
      where: { id: input.trainerId },
    });
    if (!trainer) {
      return { art: "abgelehnt" as const, meldung: "Trainer nicht gefunden." };
    }
    if (trainer.einzelterminPreis === null) {
      return {
        art: "abgelehnt" as const,
        meldung: `${trainer.name} bietet kein Personal Training an.`,
      };
    }

    const mitglied = await tx.mitglied.findUnique({
      where: { mitgliedNr: input.mitgliedNr },
      include: { mitgliedschaften: { include: { tarif: true } } },
    });
    if (!mitglied) {
      return { art: "abgelehnt" as const, meldung: "Mitglied nicht gefunden." };
    }

    const aktuelle = aktuelleMitgliedschaft(mitglied.mitgliedschaften, stichtag);
    if (!aktuelle) {
      return {
        art: "abgelehnt" as const,
        meldung: "Fuer dieses Mitglied gibt es keine gueltige Mitgliedschaft.",
      };
    }
    const voraussetzung = pruefeBuchungsvoraussetzungen({
      mitgliedschaft: alsBuchungsmitgliedschaft(aktuelle),
      buchungenImMonat: 0,
      stichtag,
    });
    if (!voraussetzung.erlaubt) {
      return { art: "abgelehnt" as const, meldung: voraussetzung.meldung };
    }

    const { kurstermine, einzeltermine } = await ladeTrainerZeitraeume(
      tx,
      input.trainerId,
      input.beginn,
    );
    const kandidat = {
      beginn: input.beginn,
      dauerMinuten: EINZELTERMIN_DAUER_MINUTEN,
      trainerId: input.trainerId,
    };
    const kursKonflikt = findeTrainerUeberschneidung(kandidat, kurstermine);
    if (kursKonflikt) {
      return {
        art: "abgelehnt" as const,
        meldung: `${trainer.name} hat zu dieser Zeit einen Kurs (${kursKonflikt.kurstyp.name} um ${formatiereUhrzeit(kursKonflikt.beginn)}).`,
      };
    }
    if (findeTrainerUeberschneidung(kandidat, einzeltermine)) {
      return {
        art: "abgelehnt" as const,
        meldung: `${trainer.name} hat zu dieser Zeit schon einen Einzeltermin.`,
      };
    }

    const bisherInklusive = await zaehleInklusiveImMonat(
      tx,
      input.mitgliedNr,
      input.beginn,
    );
    const preis = berechneEinzelterminPreis({
      trainerPreisCent: trainer.einzelterminPreis,
      inklusiveMonat: aktuelle.tarif.einzeltermineInklusiveMonat,
      bisherInklusive,
    });

    const angelegt = await tx.einzeltermin.create({
      data: {
        mitgliedNr: input.mitgliedNr,
        trainerId: input.trainerId,
        beginn: input.beginn,
        dauerMinuten: EINZELTERMIN_DAUER_MINUTEN,
        preisCent: preis.preisCent,
        inklusive: preis.inklusive,
        status: EINZELTERMIN_STATUS.GEBUCHT,
        bezahlstatus: startBezahlstatus(preis.preisCent),
      },
    });

    return {
      art: "gebucht" as const,
      id: angelegt.id,
      preisCent: preis.preisCent,
      inklusive: preis.inklusive,
    };
  });
}

export type StorniereEinzelterminErgebnis =
  | { art: "storniert" }
  | { art: "abgelehnt"; meldung: string };

/** Sagt einen Einzeltermin ab. Ohne Stornogebuehr (siehe docs/decisions.md). */
export async function storniereEinzeltermin(
  id: number,
  jetzt: Date = new Date(),
): Promise<StorniereEinzelterminErgebnis> {
  return prisma.$transaction(async (tx) => {
    const termin = await tx.einzeltermin.findUnique({ where: { id } });
    if (!termin) {
      return {
        art: "abgelehnt" as const,
        meldung: "Einzeltermin nicht gefunden.",
      };
    }
    if (termin.status !== EINZELTERMIN_STATUS.GEBUCHT) {
      return {
        art: "abgelehnt" as const,
        meldung: "Nur ein gebuchter Einzeltermin laesst sich absagen.",
      };
    }
    await tx.einzeltermin.update({
      where: { id },
      data: { status: EINZELTERMIN_STATUS.STORNIERT, storniertAm: jetzt },
    });
    return { art: "storniert" as const };
  });
}

/** PT3/F-008: setzt den Bezahlstatus eines Einzeltermins (Rechte in der Action). */
export async function setzeBezahlstatus(
  id: number,
  bezahlt: boolean,
  jetzt: Date = new Date(),
) {
  return prisma.einzeltermin.update({
    where: { id },
    data: {
      bezahlstatus: bezahlt ? BEZAHLSTATUS.BEZAHLT : BEZAHLSTATUS.OFFEN,
      bezahltAm: bezahlt ? jetzt : null,
    },
  });
}

/** F-008: begleicht alle offenen Betraege eines Mitglieds. Liefert die Anzahl. */
export async function begleicheOffeneBetraege(
  mitgliedNr: string,
  jetzt: Date = new Date(),
) {
  const ergebnis = await prisma.einzeltermin.updateMany({
    where: { ...OFFENER_BETRAG_WHERE, mitgliedNr },
    data: { bezahlstatus: BEZAHLSTATUS.BEZAHLT, bezahltAm: jetzt },
  });
  return ergebnis.count;
}

/** Fuer die Kursplan-Pruefung: belegte Einzeltermine eines Trainers im Umfeld. */
export async function ladeTrainerEinzeltermineImFenster(
  trainerId: number,
  beginn: Date,
) {
  const von = new Date(beginn.getTime() - FENSTER_MS);
  const bis = new Date(beginn.getTime() + FENSTER_MS);
  return prisma.einzeltermin.findMany({
    where: {
      trainerId,
      status: EINZELTERMIN_STATUS.GEBUCHT,
      beginn: { gte: von, lte: bis },
    },
    select: { id: true, beginn: true, dauerMinuten: true, trainerId: true },
  });
}
