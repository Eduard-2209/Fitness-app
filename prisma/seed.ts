// Seed fuer FitZone Berlin: legt Tarife, Kurstypen und Trainer an.
// Idempotent: upsert, damit mehrfaches Ausfuehren nichts kaputt macht.
import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

const tarife = [
  {
    name: "Basic",
    monatsbeitrag: 3900,
    buchungslimitMonat: 5,
    stornoFrei: false,
    einzeltermineInklusiveMonat: 0,
  },
  {
    name: "Plus",
    monatsbeitrag: 5900,
    buchungslimitMonat: null,
    stornoFrei: false,
    einzeltermineInklusiveMonat: 0,
  },
  {
    name: "Premium",
    monatsbeitrag: 8900,
    buchungslimitMonat: null,
    stornoFrei: true,
    einzeltermineInklusiveMonat: 1,
  },
];

const kurstypen = ["Yoga", "Pilates", "Spinning", "HIIT", "Bodyworkout"];

// kurse = welche Kurstypen der Trainer gibt (SPEC: Trainer n:m Kurstyp).
// Annahme von Lisa: Marie gibt Yoga und Pilates, Tom Spinning und HIIT,
// Chris Bodyworkout. einzelterminPreis = Stundenpreis fuer Personal Training
// (SPEC PT1: Tom 70 EUR, Marie 60 EUR). Chris hat keinen Preis und bietet
// daher kein Personal Training an (SPEC nennt nur Tom und Marie).
const trainer = [
  { name: "Marie", kurse: ["Yoga", "Pilates"], einzelterminPreis: 6000 },
  { name: "Tom", kurse: ["Spinning", "HIIT"], einzelterminPreis: 7000 },
  { name: "Chris", kurse: ["Bodyworkout"], einzelterminPreis: null },
];

async function main() {
  for (const tarif of tarife) {
    await prisma.tarif.upsert({
      where: { name: tarif.name },
      update: {
        monatsbeitrag: tarif.monatsbeitrag,
        buchungslimitMonat: tarif.buchungslimitMonat,
        stornoFrei: tarif.stornoFrei,
        einzeltermineInklusiveMonat: tarif.einzeltermineInklusiveMonat,
      },
      create: tarif,
    });
  }

  for (const name of kurstypen) {
    await prisma.kurstyp.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const eintrag of trainer) {
    const angelegt = await prisma.trainer.upsert({
      where: { name: eintrag.name },
      update: { einzelterminPreis: eintrag.einzelterminPreis },
      create: {
        name: eintrag.name,
        einzelterminPreis: eintrag.einzelterminPreis,
      },
    });

    const kurstypIds: number[] = [];
    for (const kursName of eintrag.kurse) {
      const kurstyp = await prisma.kurstyp.findUnique({
        where: { name: kursName },
      });
      if (!kurstyp) continue;
      kurstypIds.push(kurstyp.id);
      await prisma.trainerQualifikation.upsert({
        where: {
          trainerId_kurstypId: {
            trainerId: angelegt.id,
            kurstypId: kurstyp.id,
          },
        },
        update: {},
        create: { trainerId: angelegt.id, kurstypId: kurstyp.id },
      });
    }

    // Der Seed ist die Wahrheit: nicht mehr genannte Zuordnungen entfernen.
    await prisma.trainerQualifikation.deleteMany({
      where: { trainerId: angelegt.id, kurstypId: { notIn: kurstypIds } },
    });
  }

  // Testmitglieder zum Ausprobieren. M-01 und M-02 sind bereits per App
  // angelegt; hier kommen M-03 bis M-20 dazu, mit unterschiedlichen Tarifen.
  // Idempotent: nur anlegen, was noch fehlt.
  const demoMitglieder = [
    { nr: "M-03", name: "Lena Hoffmann", tarif: "Basic" },
    { nr: "M-04", name: "Jonas KrÃ¼ger", tarif: "Plus" },
    { nr: "M-05", name: "Sophie Neumann", tarif: "Premium" },
    { nr: "M-06", name: "David Fischer", tarif: "Basic" },
    { nr: "M-07", name: "Mia Schneider", tarif: "Plus" },
    { nr: "M-08", name: "Leon Wagner", tarif: "Premium" },
    { nr: "M-09", name: "Emma Becker", tarif: "Basic" },
    { nr: "M-10", name: "Paul Schmitt", tarif: "Plus" },
    { nr: "M-11", name: "Hannah Vogel", tarif: "Premium" },
    { nr: "M-12", name: "Felix Braun", tarif: "Basic" },
    { nr: "M-13", name: "Clara Wolf", tarif: "Plus" },
    { nr: "M-14", name: "Niklas Lehmann", tarif: "Premium" },
    { nr: "M-15", name: "Marie Schulz", tarif: "Basic" },
    { nr: "M-16", name: "Timo Krause", tarif: "Plus" },
    { nr: "M-17", name: "Laura Zimmermann", tarif: "Premium" },
    { nr: "M-18", name: "Elena Bauer", tarif: "Basic" },
    { nr: "M-19", name: "Moritz Klein", tarif: "Plus" },
    { nr: "M-20", name: "Sara Peters", tarif: "Premium" },
  ];

  const tarifIds = new Map<string, number>();
  for (const tarif of tarife) {
    const zeile = await prisma.tarif.findUnique({ where: { name: tarif.name } });
    if (zeile) tarifIds.set(tarif.name, zeile.id);
  }
  const gueltigAb = new Date("2026-01-01T00:00:00Z");
  let angelegteMitglieder = 0;
  for (const eintrag of demoMitglieder) {
    const vorhanden = await prisma.mitglied.findUnique({
      where: { mitgliedNr: eintrag.nr },
    });
    if (vorhanden) continue;
    const tarifId = tarifIds.get(eintrag.tarif);
    if (tarifId === undefined) continue;
    await prisma.mitglied.create({
      data: {
        mitgliedNr: eintrag.nr,
        name: eintrag.name,
        mitgliedschaften: {
          create: { tarifId, gueltigAb, status: "aktiv" },
        },
      },
    });
    angelegteMitglieder += 1;
  }

  // Videos (F-006, BR3). Keine echten Videos: Platzhalter-Links, als Demo
  // gekennzeichnet. Gespeichert wird nur die Plus-Freigabe (die Mehrheit);
  // Premium sieht alle Videos automatisch, Basic keines (siehe
  // src/lib/videoFreigabe.ts). Der Seed ist die Wahrheit und setzt die
  // Freigaben neu.
  const videos = [
    { titel: "Morgen-Yoga", url: "https://example.com/videos/yoga-1", beschreibung: "Sanfter Start in den Tag.", tarife: ["Plus"] },
    { titel: "Ruecken-Pilates", url: "https://example.com/videos/pilates-1", beschreibung: "Kraeftigung fuer die Rueckenmuskulatur.", tarife: ["Plus"] },
    { titel: "HIIT Express", url: "https://example.com/videos/hiit-1", beschreibung: "Kurzes, intensives Workout.", tarife: ["Plus"] },
    { titel: "Sanfte Dehnung am Abend", url: "https://example.com/videos/dehnung-1", beschreibung: "Entspannendes Stretching zum Feierabend.", tarife: [] },
    { titel: "Meditation & Atem", url: "https://example.com/videos/meditation-1", beschreibung: "Gefuehrte Atemuebung zum Runterkommen.", tarife: [] },
  ];
  let angelegteVideos = 0;
  for (const eintrag of videos) {
    const freigabeIds: number[] = [];
    for (const tarifName of eintrag.tarife) {
      const id = tarifIds.get(tarifName);
      if (id !== undefined) freigabeIds.push(id);
    }
    const vorhanden = await prisma.video.findFirst({
      where: { titel: eintrag.titel },
    });
    let videoId: number;
    if (vorhanden) {
      await prisma.video.update({
        where: { id: vorhanden.id },
        data: { url: eintrag.url, beschreibung: eintrag.beschreibung },
      });
      videoId = vorhanden.id;
    } else {
      const neu = await prisma.video.create({
        data: {
          titel: eintrag.titel,
          url: eintrag.url,
          beschreibung: eintrag.beschreibung,
        },
      });
      videoId = neu.id;
      angelegteVideos += 1;
    }
    await prisma.videoFreigabe.deleteMany({ where: { videoId } });
    for (const tarifId of freigabeIds) {
      await prisma.videoFreigabe.create({ data: { videoId, tarifId } });
    }
  }

  console.log(
    `Seed fertig: ${tarife.length} Tarife, ${kurstypen.length} Kurstypen, ${trainer.length} Trainer, ${angelegteMitglieder} Testmitglieder, ${angelegteVideos} Videos neu.`,
  );
}

main()
  .catch((fehler) => {
    console.error(fehler);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
