-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_kurstermin" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kurstyp_id" INTEGER NOT NULL,
    "trainer_id" INTEGER NOT NULL,
    "beginn" DATETIME NOT NULL,
    "dauer_minuten" INTEGER NOT NULL DEFAULT 60,
    "raum" TEXT,
    "max_plaetze" INTEGER NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'Studio',
    "erstellt_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kurstermin_kurstyp_id_fkey" FOREIGN KEY ("kurstyp_id") REFERENCES "kurstyp" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kurstermin_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_kurstermin" ("beginn", "erstellt_am", "format", "id", "kurstyp_id", "max_plaetze", "raum", "trainer_id") SELECT "beginn", "erstellt_am", "format", "id", "kurstyp_id", "max_plaetze", "raum", "trainer_id" FROM "kurstermin";
DROP TABLE "kurstermin";
ALTER TABLE "new_kurstermin" RENAME TO "kurstermin";
CREATE INDEX "kurstermin_beginn_idx" ON "kurstermin"("beginn");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
