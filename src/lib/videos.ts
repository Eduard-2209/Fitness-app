// Datenschicht fuer F-006: Videos lesen und schreiben.
// Fachliche Regeln (BR3) liegen in videoFreigabe.ts.

import { prisma } from "./prisma";

export async function listeVideos() {
  return prisma.video.findMany({
    orderBy: { erstelltAm: "asc" },
    include: {
      freigaben: {
        include: { tarif: true },
        orderBy: { tarif: { monatsbeitrag: "asc" } },
      },
    },
  });
}

export type VideoMitDetails = Awaited<ReturnType<typeof listeVideos>>[number];

export async function ladeVideo(id: number) {
  return prisma.video.findUnique({
    where: { id },
    include: {
      freigaben: {
        include: { tarif: true },
        orderBy: { tarif: { monatsbeitrag: "asc" } },
      },
    },
  });
}

export async function legeVideoAn(input: {
  titel: string;
  url: string;
  beschreibung: string | null;
  tarifIds: number[];
}) {
  return prisma.video.create({
    data: {
      titel: input.titel,
      url: input.url,
      beschreibung: input.beschreibung,
      freigaben: {
        create: input.tarifIds.map((tarifId) => ({ tarifId })),
      },
    },
  });
}

export async function loescheVideo(id: number) {
  return prisma.video.delete({ where: { id } });
}

export async function aktualisiereVideo(
  id: number,
  input: {
    titel: string;
    url: string;
    beschreibung: string | null;
    tarifIds: number[];
  },
) {
  // Felder aendern und die Freigaben komplett neu setzen (deleteMany + create).
  return prisma.video.update({
    where: { id },
    data: {
      titel: input.titel,
      url: input.url,
      beschreibung: input.beschreibung,
      freigaben: {
        deleteMany: {},
        create: input.tarifIds.map((tarifId) => ({ tarifId })),
      },
    },
  });
}