// Datenschicht fuer F-002: Kurstypen, Trainer und Kurstermine.
// Fachliche Regeln liegen in kurstermine.ts.

import { prisma } from "./prisma";
import {
  MAX_KURS_DAUER_MINUTEN,
  qualifikationsSchluessel,
} from "./kurstermine";

export async function listeKurstypen() {
  return prisma.kurstyp.findMany({ orderBy: { name: "asc" } });
}

/** Alle erlaubten Kurstyp-Trainer-Kombinationen als Schluessel-Menge. */
export async function ladeQualifikationsSchluessel(): Promise<Set<string>> {
  const zeilen = await prisma.trainerQualifikation.findMany();
  return new Set(
    zeilen.map((zeile) =>
      qualifikationsSchluessel(zeile.kurstypId, zeile.trainerId),
    ),
  );
}

export async function listeTrainer() {
  return prisma.trainer.findMany({
    orderBy: { name: "asc" },
    include: {
      qualifikationen: {
        include: { kurstyp: true },
        orderBy: { kurstyp: { name: "asc" } },
      },
    },
  });
}

export type TrainerMitKursen = Awaited<ReturnType<typeof listeTrainer>>[number];

export async function listeKurstermine() {
  return prisma.kurstermin.findMany({
    orderBy: { beginn: "asc" },
    include: {
      kurstyp: true,
      trainer: true,
      buchungen: { select: { status: true, benachrichtigtAm: true } },
    },
  });
}

export type KursterminMitDetails = Awaited<
  ReturnType<typeof listeKurstermine>
>[number];

export async function ladeKurstermin(id: number) {
  return prisma.kurstermin.findUnique({
    where: { id },
    include: { kurstyp: true, trainer: true },
  });
}

/**
 * Termine im Umfeld des Kandidaten, die zeitlich ueberlappen koennten.
 * Raum und Trainer prueft danach `findeKonflikte` ohne Datenbank.
 */
export async function ladeKonfliktKandidaten(
  beginn: Date,
  ausserId?: number,
) {
  // Grosszuegiges Fenster ueber die laengste moegliche Kursdauer; die genaue
  // Pruefung macht danach `findeKonflikte`.
  const fenster = MAX_KURS_DAUER_MINUTEN * 60_000;
  return prisma.kurstermin.findMany({
    where: {
      beginn: {
        gte: new Date(beginn.getTime() - fenster),
        lte: new Date(beginn.getTime() + fenster),
      },
      ...(ausserId !== undefined ? { id: { not: ausserId } } : {}),
    },
    include: { kurstyp: true, trainer: true },
  });
}

export type KursterminDaten = {
  kurstypId: number;
  trainerId: number;
  beginn: Date;
  dauerMinuten: number;
  /** null bei Online-Kursen. */
  raum: string | null;
  maxPlaetze: number;
  format: string;
};

export async function legeKursterminAn(daten: KursterminDaten) {
  return prisma.kurstermin.create({ data: daten });
}

export async function aktualisiereKurstermin(
  id: number,
  daten: KursterminDaten,
) {
  return prisma.kurstermin.update({ where: { id }, data: daten });
}

export async function loescheKurstermin(id: number) {
  return prisma.kurstermin.delete({ where: { id } });
}
