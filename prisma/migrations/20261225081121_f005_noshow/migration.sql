-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_mitglied" (
    "mitglied_nr" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "gesperrt_bis" DATETIME,
    "no_show_zaehler" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "new_mitglied" ("gesperrt_bis", "mitglied_nr", "name") SELECT "gesperrt_bis", "mitglied_nr", "name" FROM "mitglied";
DROP TABLE "mitglied";
ALTER TABLE "new_mitglied" RENAME TO "mitglied";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
