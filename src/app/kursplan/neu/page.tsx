import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { listeKurstypen, listeTrainer } from "@/lib/kursplan";
import { alsDateInput } from "@/lib/format";
import { KURS_DAUER_STANDARD_MINUTEN } from "@/lib/kurstermine";
import { PageHeader } from "@/components/ui";
import {
  KursterminFormular,
  type TrainerOption,
} from "@/components/kurstermin-formular";
import { kursterminAnlegenAction } from "../actions";
import { erfordereBereich } from "@/lib/sitzung";

export const instant = false;

export default async function NeuerKursterminSeite() {
  await connection();
  await erfordereBereich("kursplanBearbeiten");
  const [kurstypen, trainer] = await Promise.all([
    listeKurstypen(),
    listeTrainer(),
  ]);

  const trainerOptionen: TrainerOption[] = trainer.map((eintrag) => ({
    id: eintrag.id,
    name: eintrag.name,
    kurstypIds: eintrag.qualifikationen.map((zeile) => zeile.kurstypId),
    kurse: eintrag.qualifikationen.map((zeile) => zeile.kurstyp.name),
  }));

  return (
    <>
      <Link
        href="/kursplan"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Zurueck zum Kursplan
      </Link>

      <PageHeader
        titel="Kurstermin planen"
        beschreibung="Waehle Kurstyp, Trainer, Zeit und Raum. Nach dem Speichern erscheint der Termin im Kursplan."
      />

      <KursterminFormular
        aktion={kursterminAnlegenAction}
        kurstypen={kurstypen.map((kurstyp) => ({
          id: kurstyp.id,
          name: kurstyp.name,
        }))}
        trainer={trainerOptionen}
        startwerte={{
          kurstypId: null,
          trainerId: null,
          datum: alsDateInput(new Date()),
          uhrzeit: "18:00",
          raum: "",
          dauerMinuten: KURS_DAUER_STANDARD_MINUTEN,
          maxPlaetze: 12,
          format: "Studio",
        }}
        absendenLabel="Kurstermin planen"
        abbrechenHref="/kursplan"
      />
    </>
  );
}
