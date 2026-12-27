-- AlterTable
ALTER TABLE "trainer" ADD COLUMN "einzeltermin_preis" INTEGER;

-- CreateTable
CREATE TABLE "einzeltermin" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "mitglied_nr" TEXT NOT NULL,
    "trainer_id" INTEGER NOT NULL,
    "beginn" DATETIME NOT NULL,
    "dauer_minuten" INTEGER NOT NULL DEFAULT 60,
    "preis_cent" INTEGER NOT NULL,
    "inklusive" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'gebucht',
    "bezahlstatus" TEXT NOT NULL DEFAULT 'offen',
    "gebucht_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "storniert_am" DATETIME,
    CONSTRAINT "einzeltermin_mitglied_nr_fkey" FOREIGN KEY ("mitglied_nr") REFERENCES "mitglied" ("mitglied_nr") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "einzeltermin_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "einzeltermin_trainer_id_idx" ON "einzeltermin"("trainer_id");

-- CreateIndex
CREATE INDEX "einzeltermin_mitglied_nr_idx" ON "einzeltermin"("mitglied_nr");

-- CreateIndex
CREATE INDEX "einzeltermin_beginn_idx" ON "einzeltermin"("beginn");
