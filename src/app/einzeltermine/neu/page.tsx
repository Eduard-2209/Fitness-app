import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import { listeMitglieder } from "@/lib/mitglieder";
import { listePtTrainer } from "@/lib/einzeltermine";
import { PageHeader } from "@/components/ui";
import { EinzelterminFormular } from "@/components/einzeltermin-formular";
import { einzelterminAnlegenAction } from "../actions";

export const instant = false;

export default async function NeuerEinzelterminSeite() {
  await connection();
  const sitzung = await erfordereBereich("einzeltermine");
  const istAdmin = sitzung.rolle === "admin";
  const [trainer, mitglieder] = await Promise.all([
    listePtTrainer(),
    istAdmin ? listeMitglieder(new Date()) : Promise.resolve([]),
  ]);

  return (
    <>
      <Link
        href="/einzeltermine"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Zurueck zum Personal Training
      </Link>

      <PageHeader
        titel="Einzeltermin buchen"
        beschreibung="Trainer und Zeit waehlen. Der Preis haengt am Trainer; im Premium-Tarif ist der erste Termin im Monat inklusive."
      />

      <EinzelterminFormular
        aktion={einzelterminAnlegenAction}
        trainer={trainer.map((eintrag) => ({
          id: eintrag.id,
          name: eintrag.name,
          einzelterminPreis: eintrag.einzelterminPreis as number,
        }))}
        mitglieder={mitglieder.map((eintrag) => ({
          mitgliedNr: eintrag.mitgliedNr,
          name: eintrag.name,
        }))}
        alsAdmin={istAdmin}
      />
    </>
  );
}
