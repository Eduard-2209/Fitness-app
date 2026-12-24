import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Users } from "lucide-react";
import {
  listeMitglieder,
  listeTarife,
  type MitgliedMitAnzeige,
} from "@/lib/mitglieder";
import { gruppiereNachTarif } from "@/lib/mitgliedschaft";
import { alsMitgliedAnmeldenAction } from "@/app/start/actions";
import { LeererZustand, PageHeader } from "@/components/ui";
import { TarifKacheln } from "@/components/tarif-kacheln";

export const instant = false;

export default async function MitgliedAuswahlSeite() {
  await connection();
  const [mitglieder, tarife] = await Promise.all([
    listeMitglieder(new Date()),
    listeTarife(),
  ]);
  const gruppen = gruppiereNachTarif(
    mitglieder,
    tarife.map((tarif) => ({ id: tarif.id, name: tarif.name })),
  );

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Zurueck zur Rollenauswahl
      </Link>

      <PageHeader
        titel="Als Mitglied anmelden"
        beschreibung="Waehle dich aus der Liste. Danach siehst du den Kursplan und deine eigenen Daten."
      />

      {mitglieder.length === 0 ? (
        <LeererZustand
          icon={<Users className="size-6" aria-hidden />}
          titel="Noch keine Mitglieder"
          beschreibung="Es gibt noch keine Mitglieder, mit denen du dich anmelden koenntest."
        />
      ) : (
        <TarifKacheln
          gruppen={gruppen}
          leerText="Keine Mitglieder in diesem Tarif."
          renderMitglied={(mitglied) => <AnmeldeZeile mitglied={mitglied} />}
        />
      )}
    </div>
  );
}

function AnmeldeZeile({ mitglied }: { mitglied: MitgliedMitAnzeige }) {
  return (
    <form action={alsMitgliedAnmeldenAction}>
      <input type="hidden" name="mitgliedNr" value={mitglied.mitgliedNr} />
      <button
        type="submit"
        className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-stein-100/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-akzent-500"
      >
        <span className="flex flex-col">
          <span className="font-medium text-tinte-900">{mitglied.name}</span>
          <span className="text-sm text-tinte-500 tnum">
            {mitglied.mitgliedNr}
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-medium text-akzent-600">
          Anmelden
          <ArrowRight
            className="size-4 transition group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
      </button>
    </form>
  );
}
