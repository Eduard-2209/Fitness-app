import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Trash2 } from "lucide-react";
import { ladeKurstermin, listeKurstypen, listeTrainer } from "@/lib/kursplan";
import { alsDateInput, alsTimeInput, formatiereTag, formatiereUhrzeit } from "@/lib/format";
import { kursEnde } from "@/lib/kurstermine";
import { Button, Card, PageHeader } from "@/components/ui";
import {
  KursterminFormular,
  type TrainerOption,
} from "@/components/kurstermin-formular";
import {
  kursterminAktualisierenAction,
  kursterminLoeschenAction,
} from "../actions";

export const instant = false;

export default async function KursterminSeite({
  params,
}: PageProps<"/kursplan/[id]">) {
  await connection();
  const { id } = await params;
  const terminId = Number(id);
  if (!Number.isInteger(terminId) || terminId <= 0) {
    notFound();
  }

  const [termin, kurstypen, trainer] = await Promise.all([
    ladeKurstermin(terminId),
    listeKurstypen(),
    listeTrainer(),
  ]);
  if (!termin) {
    notFound();
  }

  const trainerOptionen: TrainerOption[] = trainer.map((eintrag) => ({
    id: eintrag.id,
    name: eintrag.name,
    kurstypIds: eintrag.qualifikationen.map((zeile) => zeile.kurstypId),
    kurse: eintrag.qualifikationen.map((zeile) => zeile.kurstyp.name),
  }));
  const aktualisieren = kursterminAktualisierenAction.bind(null, termin.id);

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
        titel={termin.kurstyp.name}
        beschreibung={`${formatiereTag(termin.beginn)}, ${formatiereUhrzeit(
          termin.beginn,
        )} - ${formatiereUhrzeit(
          kursEnde(termin.beginn, termin.dauerMinuten),
        )} Uhr, ${termin.raum ? `in ${termin.raum}` : "online"} bei ${
          termin.trainer.name
        } - Termin bearbeiten`}
      />

      <KursterminFormular
        aktion={aktualisieren}
        kurstypen={kurstypen.map((kurstyp) => ({
          id: kurstyp.id,
          name: kurstyp.name,
        }))}
        trainer={trainerOptionen}
        startwerte={{
          kurstypId: termin.kurstypId,
          trainerId: termin.trainerId,
          datum: alsDateInput(termin.beginn),
          uhrzeit: alsTimeInput(termin.beginn),
          raum: termin.raum ?? "",
          dauerMinuten: termin.dauerMinuten,
          maxPlaetze: termin.maxPlaetze,
          format: termin.format,
        }}
        absendenLabel="Aenderungen speichern"
        abbrechenHref="/kursplan"
      />

      <Card className="mt-6 max-w-2xl p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-tinte-900">
          Termin loeschen
        </h2>
        <p className="mt-2 text-sm text-tinte-500">
          Der Termin verschwindet aus dem Kursplan. Das laesst sich nicht
          rueckgaengig machen.
        </p>
        <form action={kursterminLoeschenAction} className="mt-4">
          <input type="hidden" name="id" value={termin.id} />
          <Button type="submit" variant="danger">
            <Trash2 className="size-4" aria-hidden />
            Kurstermin loeschen
          </Button>
        </form>
      </Card>
    </>
  );
}
