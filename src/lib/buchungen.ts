// Datenschicht fuer F-003: Buchungen und Warteliste.
// Fachliche Regeln liegen in buchung.ts.

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import {
  aktuelleMitgliedschaft,
  istMitgliedschaftStatus,
} from "./mitgliedschaft";
import type { MitgliedschaftFuerBuchung } from "./buchungsregeln";
import {
  BUCHUNG_AKTIV_STATUS,
  BUCHUNG_STATUS,
  abgelaufeneWartende,
  benachrichtigungAbgelaufen,
  istBuchungStatus,
  naechsterUnbenachrichtigter,
  pruefeBuchung,
  zaehleBelegung,
  type BuchungErgebnis,
  type WartendeBuchung,
} from "./buchung";
import { darfStornieren, ermittleStornoGebuehr } from "./storno";
import {
  berechneNoShowFolge,
  istGesperrt,
  type AnwesenheitEreignis,
} from "./noshow";

/** Fasst eine Buchungszeile auf die Felder zusammen, die die Regeln brauchen. */
function alsBuchungKurz(buchung: {
  id: number;
  gebuchtAm: Date;
  status: string;
  benachrichtigtAm: Date | null;
}): WartendeBuchung {
  return {
    id: buchung.id,
    gebuchtAm: buchung.gebuchtAm,
    status: istBuchungStatus(buchung.status)
      ? buchung.status
      : BUCHUNG_STATUS.STORNIERT,
    benachrichtigtAm: buchung.benachrichtigtAm,
  };
}

/** Alle noch gueltigen Buchungen (gebucht oder wartend) eines Termins. */
export async function listeAktiveBuchungen(kursterminId: number) {
  return prisma.buchung.findMany({
    where: { kursterminId, status: { in: [...BUCHUNG_AKTIV_STATUS] } },
    orderBy: { gebuchtAm: "asc" },
    include: {
      mitglied: {
        include: { mitgliedschaften: { include: { tarif: true } } },
      },
    },
  });
}

/** Eine einzelne Buchung in Kurzform (fuer die Rechtepruefung). */
export async function ladeBuchung(buchungId: number) {
  return prisma.buchung.findUnique({
    where: { id: buchungId },
    select: { id: true, mitgliedNr: true, kursterminId: true, status: true },
  });
}

/** Aktive Buchungen eines Mitglieds als (Termin, Status, ID) - fuer die Anzeige. */
export async function listeEigeneBuchungen(mitgliedNr: string) {
  return prisma.buchung.findMany({
    where: { mitgliedNr, status: { in: [...BUCHUNG_AKTIV_STATUS] } },
    select: {
      id: true,
      kursterminId: true,
      status: true,
      benachrichtigtAm: true,
    },
  });
}

/** Alle gueltigen Buchungen eines Mitglieds, nach Kursbeginn sortiert. */
export async function listeBuchungenFuerMitglied(mitgliedNr: string) {
  return prisma.buchung.findMany({
    where: { mitgliedNr, status: { in: [...BUCHUNG_AKTIV_STATUS] } },
    orderBy: { kurstermin: { beginn: "asc" } },
    include: {
      kurstermin: { include: { kurstyp: true, trainer: true } },
    },
  });
}

/** Anzahl aktiver Buchungen eines Termins (Sperre beim Loeschen, BR4). */
export async function zaehleAktiveBuchungen(kursterminId: number) {
  return prisma.buchung.count({
    where: { kursterminId, status: { in: [...BUCHUNG_AKTIV_STATUS] } },
  });
}

/**
 * Fest gebuchte Plaetze im Kalendermonat des Stichtags. Nur Status "gebucht"
 * zaehlt (BR2): eine Wartelisten-Buchung zaehlt erst, wenn sie nachrueckt und
 * bestaetigt wurde.
 */
export async function zaehleBuchungenImMonat(
  client: Prisma.TransactionClient,
  mitgliedNr: string,
  stichtag: Date,
): Promise<number> {
  const start = new Date(stichtag.getFullYear(), stichtag.getMonth(), 1);
  const ende = new Date(stichtag.getFullYear(), stichtag.getMonth() + 1, 1);
  return client.buchung.count({
    where: {
      mitgliedNr,
      status: BUCHUNG_STATUS.GEBUCHT,
      gebuchtAm: { gte: start, lt: ende },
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

export type BucheKursErgebnis = BuchungErgebnis & { buchungId: number | null };

/**
 * Bucht ein Mitglied auf einen Kurs. In einer Transaktion wird die Belegung
 * neu gezaehlt und geprueft, damit ein Platz nie doppelt vergeben wird (BR4).
 * Voller Kurs mit freier Warteliste -> Status "wartend".
 */
export async function bucheKurs(input: {
  mitgliedNr: string;
  kursterminId: number;
  stichtag?: Date;
}): Promise<BucheKursErgebnis> {
  const stichtag = input.stichtag ?? new Date();

  return prisma.$transaction(async (tx) => {
    const termin = await tx.kurstermin.findUnique({
      where: { id: input.kursterminId },
    });
    if (!termin) {
      throw new Error("Kurstermin nicht gefunden.");
    }

    const mitglied = await tx.mitglied.findUnique({
      where: { mitgliedNr: input.mitgliedNr },
      include: { mitgliedschaften: { include: { tarif: true } } },
    });
    if (!mitglied) {
      throw new Error("Mitglied nicht gefunden.");
    }

    const mitgliedschaft = alsBuchungsmitgliedschaft(
      aktuelleMitgliedschaft(mitglied.mitgliedschaften, stichtag),
    );

    const aktive = await tx.buchung.findMany({
      where: {
        kursterminId: input.kursterminId,
        status: { in: [...BUCHUNG_AKTIV_STATUS] },
      },
    });
    // Reservierte Plaetze (laufende Wartelisten-Bestaetigung) zaehlen als
    // belegt, damit ein Platz nie an zwei Personen geht (BR4).
    const belegung = zaehleBelegung(aktive.map(alsBuchungKurz), stichtag);
    const bereitsGebucht = aktive.some(
      (buchung) => buchung.mitgliedNr === input.mitgliedNr,
    );
    const buchungenImMonat = await zaehleBuchungenImMonat(
      tx,
      input.mitgliedNr,
      stichtag,
    );
    const vergangen = termin.beginn.getTime() < stichtag.getTime();
    // BR5: eine laufende No-Show-Sperre blockiert jede Kursbuchung.
    const gesperrt = istGesperrt(mitglied.gesperrtBis, stichtag);

    const ergebnis = pruefeBuchung({
      mitgliedschaft,
      buchungenImMonat,
      maxPlaetze: termin.maxPlaetze,
      belegtePlaetze: belegung.belegtePlaetze,
      wartende: belegung.wartende,
      bereitsGebucht,
      gesperrt,
      vergangen,
      stichtag,
    });
    if (ergebnis.art === "abgelehnt") {
      return { ...ergebnis, buchungId: null };
    }

    const angelegt = await tx.buchung.create({
      data: {
        mitgliedNr: input.mitgliedNr,
        kursterminId: input.kursterminId,
        status:
          ergebnis.art === "gebucht"
            ? BUCHUNG_STATUS.GEBUCHT
            : BUCHUNG_STATUS.WARTEND,
        gebuchtAm: stichtag,
      },
    });
    return { ...ergebnis, buchungId: angelegt.id };
  });
}

export type NachrueckenErgebnis = {
  /** Abgelaufene Reservierungen, die freigegeben (storniert) wurden. */
  freigegeben: number;
  /** Buchungs-ID der neu benachrichtigten Person, sonst null. */
  benachrichtigt: number | null;
};

/**
 * BR4: Warteliste nachruecken. Gibt zuerst abgelaufene Reservierungen frei
 * (deren 30-Minuten-Frist ohne Bestaetigung vorbei ist) und benachrichtigt
 * dann die naechste wartende Person, wenn ein Platz frei ist. Wird nach einer
 * Stornierung (F-004), nach mehr Plaetzen oder per Knopf aufgerufen; ohne
 * freien Platz und ohne abgelaufene Frist passiert nichts.
 */
export async function nachruecken(
  kursterminId: number,
  jetzt: Date = new Date(),
): Promise<NachrueckenErgebnis> {
  return prisma.$transaction(async (tx) => {
    const termin = await tx.kurstermin.findUnique({
      where: { id: kursterminId },
    });
    if (!termin) {
      throw new Error("Kurstermin nicht gefunden.");
    }

    const aktive = await tx.buchung.findMany({
      where: { kursterminId, status: { in: [...BUCHUNG_AKTIV_STATUS] } },
    });
    const kurz = aktive.map(alsBuchungKurz);

    // 1. Abgelaufene Reservierungen freigeben (BR4).
    const abgelaufen = abgelaufeneWartende(kurz, jetzt);
    for (const buchung of abgelaufen) {
      await tx.buchung.update({
        where: { id: buchung.id },
        data: { status: BUCHUNG_STATUS.STORNIERT, storniertAm: jetzt },
      });
    }
    const abgelaufenIds = new Set(abgelaufen.map((buchung) => buchung.id));
    const verbleibend = kurz.filter(
      (buchung) => !abgelaufenIds.has(buchung.id),
    );

    // 2. Nur benachrichtigen, wenn tatsaechlich ein Platz frei ist.
    const belegung = zaehleBelegung(verbleibend, jetzt);
    if (belegung.belegtePlaetze >= termin.maxPlaetze) {
      return { freigegeben: abgelaufen.length, benachrichtigt: null };
    }
    const naechster = naechsterUnbenachrichtigter(verbleibend);
    if (!naechster) {
      return { freigegeben: abgelaufen.length, benachrichtigt: null };
    }

    await tx.buchung.update({
      where: { id: naechster.id },
      data: { benachrichtigtAm: jetzt },
    });
    return { freigegeben: abgelaufen.length, benachrichtigt: naechster.id };
  });
}

export type WartelisteBestaetigung =
  | { art: "bestaetigt" }
  | { art: "abgelaufen"; meldung: string }
  | { art: "kein_platz"; meldung: string }
  | { art: "nicht_benachrichtigt"; meldung: string }
  | { art: "nicht_wartend"; meldung: string };

/**
 * BR4: Eine benachrichtigte Person bestaetigt ihren Platz. Aus "wartend" wird
 * "gebucht", solange die Frist laeuft und ein Platz frei ist. Ist die Frist
 * abgelaufen, wird die Buchung freigegeben (storniert).
 */
export async function bestatigeWarteliste(
  buchungId: number,
  jetzt: Date = new Date(),
): Promise<WartelisteBestaetigung> {
  return prisma.$transaction(async (tx) => {
    const buchung = await tx.buchung.findUnique({ where: { id: buchungId } });
    if (!buchung || buchung.status !== BUCHUNG_STATUS.WARTEND) {
      return {
        art: "nicht_wartend",
        meldung: "Diese Buchung steht nicht auf der Warteliste.",
      };
    }
    if (buchung.benachrichtigtAm === null) {
      return {
        art: "nicht_benachrichtigt",
        meldung: "Dieser Platz ist noch nicht an der Reihe.",
      };
    }
    if (benachrichtigungAbgelaufen(buchung.benachrichtigtAm, jetzt)) {
      await tx.buchung.update({
        where: { id: buchungId },
        data: { status: BUCHUNG_STATUS.STORNIERT, storniertAm: jetzt },
      });
      return {
        art: "abgelaufen",
        meldung:
          "Die Bestaetigungsfrist ist abgelaufen. Der Platz geht an die naechste Person.",
      };
    }

    const termin = await tx.kurstermin.findUnique({
      where: { id: buchung.kursterminId },
    });
    if (!termin) {
      throw new Error("Kurstermin nicht gefunden.");
    }
    const gebuchte = await tx.buchung.count({
      where: {
        kursterminId: buchung.kursterminId,
        status: BUCHUNG_STATUS.GEBUCHT,
      },
    });
    if (gebuchte >= termin.maxPlaetze) {
      return {
        art: "kein_platz",
        meldung: "Der Kurs ist inzwischen wieder voll.",
      };
    }

    await tx.buchung.update({
      where: { id: buchungId },
      data: { status: BUCHUNG_STATUS.GEBUCHT },
    });
    return { art: "bestaetigt" };
  });
}

export type StornoErgebnis =
  | { art: "storniert"; gebuehr: number }
  | { art: "abgelehnt"; meldung: string };

/**
 * BR1: Storniert eine Buchung. Eine Absage weniger als 2 Stunden vor
 * Kursbeginn kostet den fixen Betrag, Premium zahlt nie. Nur aktive Buchungen
 * lassen sich stornieren; war ein fester Platz belegt, rueckt die Warteliste
 * nach (BR4).
 */
export async function storniereBuchung(
  buchungId: number,
  jetzt: Date = new Date(),
): Promise<StornoErgebnis> {
  const ergebnis = await prisma.$transaction(async (tx) => {
    const buchung = await tx.buchung.findUnique({
      where: { id: buchungId },
      include: {
        kurstermin: true,
        mitglied: {
          include: { mitgliedschaften: { include: { tarif: true } } },
        },
      },
    });
    if (!buchung) {
      return { art: "abgelehnt" as const, meldung: "Buchung nicht gefunden." };
    }
    if (!istBuchungStatus(buchung.status) || !darfStornieren(buchung.status)) {
      return {
        art: "abgelehnt" as const,
        meldung: "Diese Buchung kann nicht mehr storniert werden.",
      };
    }

    const mitgliedschaft = aktuelleMitgliedschaft(
      buchung.mitglied.mitgliedschaften,
      jetzt,
    );
    const gebuehr = ermittleStornoGebuehr({
      status: buchung.status,
      tarifStornoFrei: mitgliedschaft?.tarif.stornoFrei ?? false,
      beginn: buchung.kurstermin.beginn,
      jetzt,
    });

    await tx.buchung.update({
      where: { id: buchungId },
      data: {
        status: BUCHUNG_STATUS.STORNIERT,
        storniertAm: jetzt,
        stornoGebuehr: gebuehr,
      },
    });

    return {
      art: "storniert" as const,
      gebuehr,
      kursterminId: buchung.kursterminId,
    };
  });

  if (ergebnis.art === "abgelehnt") {
    return ergebnis;
  }
  // BR4: Ein frei gewordener Platz geht an die Warteliste.
  await nachruecken(ergebnis.kursterminId, jetzt);
  return { art: "storniert", gebuehr: ergebnis.gebuehr };
}

/** Alle Buchungen eines Termins inklusive No-Shows (Anwesenheitsliste). */
export async function listeBuchungenFuerTermin(kursterminId: number) {
  return prisma.buchung.findMany({
    where: {
      kursterminId,
      status: {
        in: [BUCHUNG_STATUS.GEBUCHT, BUCHUNG_STATUS.NICHT_ERSCHIENEN],
      },
    },
    orderBy: { gebuchtAm: "asc" },
    include: {
      mitglied: {
        include: { mitgliedschaften: { include: { tarif: true } } },
      },
    },
  });
}

/**
 * BR5: Kursverlauf eines Mitglieds - nur vergangene, fest gebuchte oder als
 * No-Show erfasste Termine, nach Kursbeginn sortiert. Wartend und storniert
 * zaehlen nicht.
 */
async function verlaufFuerMitglied(
  tx: Prisma.TransactionClient,
  mitgliedNr: string,
  jetzt: Date,
): Promise<AnwesenheitEreignis[]> {
  const buchungen = await tx.buchung.findMany({
    where: {
      mitgliedNr,
      status: {
        in: [BUCHUNG_STATUS.GEBUCHT, BUCHUNG_STATUS.NICHT_ERSCHIENEN],
      },
      kurstermin: { beginn: { lte: jetzt } },
    },
    orderBy: { kurstermin: { beginn: "asc" } },
    select: { status: true, kurstermin: { select: { beginn: true } } },
  });
  return buchungen.map((buchung) => ({
    beginn: buchung.kurstermin.beginn,
    erschienen: buchung.status === BUCHUNG_STATUS.GEBUCHT,
  }));
}

/**
 * BR5: Berechnet Zaehler und Sperre eines Mitglieds aus seinem Kursverlauf neu
 * und schreibt beide Felder (auch das Aufheben der Sperre).
 */
async function aktualisiereNoShow(
  tx: Prisma.TransactionClient,
  mitgliedNr: string,
  jetzt: Date,
): Promise<Date | null> {
  const verlauf = await verlaufFuerMitglied(tx, mitgliedNr, jetzt);
  const folge = berechneNoShowFolge(verlauf);
  await tx.mitglied.update({
    where: { mitgliedNr },
    data: {
      noShowZaehler: folge.noShowZaehler,
      gesperrtBis: folge.gesperrtBis,
    },
  });
  return folge.gesperrtBis;
}

export type NoShowErgebnis =
  | { art: "erfasst"; gesperrtBis: Date | null }
  | { art: "abgelehnt"; meldung: string };

/**
 * BR5: Erfasst, dass ein Mitglied nicht erschienen ist. Nur eine vergangene,
 * fest gebuchte Buchung zaehlt. Danach werden Zaehler und Sperre des Mitglieds
 * aus dem gesamten Kursverlauf neu berechnet - die Sperre wird dabei gesetzt
 * oder wieder aufgehoben.
 */
export async function erfasseNoShow(
  buchungId: number,
  jetzt: Date = new Date(),
): Promise<NoShowErgebnis> {
  return prisma.$transaction(async (tx) => {
    const buchung = await tx.buchung.findUnique({
      where: { id: buchungId },
      include: { kurstermin: true },
    });
    if (!buchung) {
      return { art: "abgelehnt" as const, meldung: "Buchung nicht gefunden." };
    }
    if (buchung.status !== BUCHUNG_STATUS.GEBUCHT) {
      return {
        art: "abgelehnt" as const,
        meldung: "Nur ein fester Platz laesst sich als No-Show erfassen.",
      };
    }
    if (buchung.kurstermin.beginn.getTime() > jetzt.getTime()) {
      return {
        art: "abgelehnt" as const,
        meldung: "Der Kurs hat noch nicht begonnen.",
      };
    }

    await tx.buchung.update({
      where: { id: buchungId },
      data: { status: BUCHUNG_STATUS.NICHT_ERSCHIENEN },
    });
    const gesperrtBis = await aktualisiereNoShow(tx, buchung.mitgliedNr, jetzt);
    return { art: "erfasst" as const, gesperrtBis };
  });
}

export type BesuchErgebnis =
  | { art: "erfasst" }
  | { art: "abgelehnt"; meldung: string };

/**
 * BR5: Erfasst, dass ein Mitglied erschienen ist. Die Buchung bleibt ein fester
 * Platz; Zaehler und Sperre werden aus dem Kursverlauf neu berechnet. Auch zum
 * Korrigieren eines No-Shows gedacht - dann faellt der Zaehler und eine nicht
 * mehr begruendete Sperre wird aufgehoben.
 */
export async function erfasseBesuch(
  buchungId: number,
  jetzt: Date = new Date(),
): Promise<BesuchErgebnis> {
  return prisma.$transaction(async (tx) => {
    const buchung = await tx.buchung.findUnique({
      where: { id: buchungId },
      include: { kurstermin: true },
    });
    if (!buchung) {
      return { art: "abgelehnt" as const, meldung: "Buchung nicht gefunden." };
    }
    if (
      buchung.status !== BUCHUNG_STATUS.GEBUCHT &&
      buchung.status !== BUCHUNG_STATUS.NICHT_ERSCHIENEN
    ) {
      return {
        art: "abgelehnt" as const,
        meldung: "Nur ein fester Platz laesst sich als Besuch erfassen.",
      };
    }
    if (buchung.kurstermin.beginn.getTime() > jetzt.getTime()) {
      return {
        art: "abgelehnt" as const,
        meldung: "Der Kurs hat noch nicht begonnen.",
      };
    }

    await tx.buchung.update({
      where: { id: buchungId },
      data: { status: BUCHUNG_STATUS.GEBUCHT },
    });
    await aktualisiereNoShow(tx, buchung.mitgliedNr, jetzt);
    return { art: "erfasst" as const };
  });
}
