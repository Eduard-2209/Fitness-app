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
// Chris Bodyworkout. Preise fuer Einzeltermine kommen erst mit dem Personal
// Training (F-007).
const trainer = [
  { name: "Marie", kurse: ["Yoga", "Pilates"] },
  { name: "Tom", kurse: ["Spinning", "HIIT"] },
  { name: "Chris", kurse: ["Bodyworkout"] },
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
      update: {},
      create: { name: eintrag.name },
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

  console.log(
    `Seed fertig: ${tarife.length} Tarife, ${kurstypen.length} Kurstypen, ${trainer.length} Trainer.`,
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
