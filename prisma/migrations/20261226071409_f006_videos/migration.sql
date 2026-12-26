-- CreateTable
CREATE TABLE "video" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "titel" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "beschreibung" TEXT,
    "erstellt_am" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "video_freigabe" (
    "video_id" INTEGER NOT NULL,
    "tarif_id" INTEGER NOT NULL,

    PRIMARY KEY ("video_id", "tarif_id"),
    CONSTRAINT "video_freigabe_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "video" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "video_freigabe_tarif_id_fkey" FOREIGN KEY ("tarif_id") REFERENCES "tarif" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
