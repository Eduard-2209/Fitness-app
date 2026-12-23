-- CreateTable
CREATE TABLE "buchung" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "mitglied_nr" TEXT NOT NULL,
    "kurstermin_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'gebucht',
    "gebucht_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "storniert_am" DATETIME,
    "benachrichtigt_am" DATETIME,
    "storno_gebuehr" INTEGER,
    CONSTRAINT "buchung_mitglied_nr_fkey" FOREIGN KEY ("mitglied_nr") REFERENCES "mitglied" ("mitglied_nr") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "buchung_kurstermin_id_fkey" FOREIGN KEY ("kurstermin_id") REFERENCES "kurstermin" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "buchung_kurstermin_id_idx" ON "buchung"("kurstermin_id");

-- CreateIndex
CREATE INDEX "buchung_mitglied_nr_idx" ON "buchung"("mitglied_nr");
