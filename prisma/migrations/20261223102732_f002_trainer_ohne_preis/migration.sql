/*
  Warnings:

  - You are about to drop the column `einzeltermin_preis` on the `trainer` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_trainer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);
INSERT INTO "new_trainer" ("id", "name") SELECT "id", "name" FROM "trainer";
DROP TABLE "trainer";
ALTER TABLE "new_trainer" RENAME TO "trainer";
CREATE UNIQUE INDEX "trainer_name_key" ON "trainer"("name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
