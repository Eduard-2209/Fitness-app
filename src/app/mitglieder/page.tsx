import Link from "next/link";
import { connection } from "next/server";
import { Plus, Users } from "lucide-react";
import {
  listeMitglieder,
  listeTarife,
  type MitgliedMitAnzeige,
} from "@/lib/mitglieder";
import { formatiereDatum } from "@/lib/format";
import {
  gruppiereNachTarif,
  istMitgliedschaftAktiv,
} from "@/lib/mitgliedschaft";
import { Badge, Button, LeererZustand, PageHeader } from "@/components/ui";
import { TarifKacheln } from "@/components/tarif-kacheln";
import { istGesperrt } from "@/lib/noshow";
import { erfordereBereich } from "@/lib/sitzung";

export const instant = false;

export default async function MitgliederSeite() {
  await connection();
  await erfordereBereich("mitglieder");
  const stichtag = new Date();
  const [mitglieder, tarife] = await Promise.all([
    listeMitglieder(stichtag),
    listeTarife(),
  ]);

  const aktive = mitglieder.filter((mitglied) =>
    istMitgliedschaftAktiv(mitglied.anzeige),
  );
  const inaktive = mitglieder.filter(
    (mitglied) => !istMitgliedschaftAktiv(mitglied.anzeige),
  );
  const tarifOptionen = tarife.map((tarif) => ({
    id: tarif.id,
    name: tarif.name,
  }));
  const gruppenAktiv = gruppiereNachTarif(aktive, tarifOptionen);
  const gruppenInaktiv = gruppiereNachTarif(inaktive, tarifOptionen);

  return (
    <>
      <PageHeader
        titel="Mitglieder"
        beschreibung="Alle Mitglieder nach Tarif. Tarif wechseln und Pausen steuerst du im Profil."
        aktion={
          <Link href="/mitglieder/neu">
            <Button>
              <Plus className="size-4" aria-hidden />
              Mitglied anlegen
            </Button>
          </Link>
        }
      />

      {mitglieder.length === 0 ? (
        <LeererZustand
          icon={<Users className="size-6" aria-hidden />}
          titel="Noch keine Mitglieder"
          beschreibung="Sobald du das erste Mitglied anlegst, erscheint es hier nach Tarif sortiert."
          aktion={
            <Link href="/mitglieder/neu">
              <Button>
                <Plus className="size-4" aria-hidden />
                Erstes Mitglied anlegen
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          <TarifKacheln
            gruppen={gruppenAktiv}
            leerText="Keine aktiven Mitglieder in diesem Tarif."
            renderMitglied={(mitglied) => (
              <MitgliedZeile mitglied={mitglied} />
            )}
          />

          {inaktive.length > 0 ? (
            <section className="mt-12">
              <h2 className="mb-4 text-xl font-semibold text-tinte-900">
                Nicht aktive Tarife
              </h2>
              <TarifKacheln
                gruppen={gruppenInaktiv}
                leerText="Keine inaktiven Mitglieder in diesem Tarif."
                renderMitglied={(mitglied) => (
                  <MitgliedZeile mitglied={mitglied} />
                )}
              />
            </section>
          ) : null}
        </>
      )}
    </>
  );
}

function MitgliedZeile({ mitglied }: { mitglied: MitgliedMitAnzeige }) {
  const zeile = mitglied.anzeige.zeile;
  const geplant = mitglied.anzeige.art === "geplant";
  const pausiert = zeile?.status === "pausiert";
  const gesperrt = istGesperrt(mitglied.gesperrtBis);

  return (
    <Link
      href={`/mitglieder/${encodeURIComponent(mitglied.mitgliedNr)}`}
      className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-stein-100/70"
    >
      <span className="flex flex-col">
        <span className="font-medium text-tinte-900">{mitglied.name}</span>
        <span className="text-sm text-tinte-500 tnum">
          {mitglied.mitgliedNr}
        </span>
      </span>
      <span className="flex flex-col items-end gap-1">
        {geplant ? (
          <Badge farbe="geplant">Nicht aktiv</Badge>
        ) : (
          <Badge farbe={pausiert ? "pausiert" : "aktiv"}>
            {pausiert ? "pausiert" : "aktiv"}
          </Badge>
        )}
        {geplant && zeile ? (
          <span className="text-xs text-tinte-500">
            ab {formatiereDatum(zeile.gueltigAb)}
          </span>
        ) : null}
        {gesperrt ? <Badge farbe="neutral">Gesperrt</Badge> : null}
      </span>
    </Link>
  );
}
