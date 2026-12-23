-- CreateTable
CREATE TABLE "kurstyp" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "trainer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "einzeltermin_preis" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "kurstermin" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kurstyp_id" INTEGER NOT NULL,
    "trainer_id" INTEGER NOT NULL,
    "beginn" DATETIME NOT NULL,
    "raum" TEXT NOT NULL,
    "max_plaetze" INTEGER NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'Studio',
    "erstellt_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kurstermin_kurstyp_id_fkey" FOREIGN KEY ("kurstyp_id") REFERENCES "kurstyp" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kurstermin_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "trainer_qualifikation" (
    "trainer_id" INTEGER NOT NULL,
    "kurstyp_id" INTEGER NOT NULL,

    PRIMARY KEY ("trainer_id", "kurstyp_id"),
    CONSTRAINT "trainer_qualifikation_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainer" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "trainer_qualifikation_kurstyp_id_fkey" FOREIGN KEY ("kurstyp_id") REFERENCES "kurstyp" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "kurstyp_name_key" ON "kurstyp"("name");

-- CreateIndex
CREATE UNIQUE INDEX "trainer_name_key" ON "trainer"("name");

-- CreateIndex
CREATE INDEX "kurstermin_beginn_idx" ON "kurstermin"("beginn");
