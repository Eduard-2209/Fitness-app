import Link from "next/link";
import { connection } from "next/server";
import { ReceiptText, Wallet } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import {
  listeOffeneBetraege,
  listeOffeneBetraegeFuerMitglied,
  type EinzelterminMitDetails,
} from "@/lib/einzeltermine";
import {
  gruppiereNachMitglied,
  summiereOffeneBetraege,
  type MitgliedBetraege,
} from "@/lib/offeneBetraege";
import {
  formatiereCent,
  formatiereTag,
  formatiereUhrzeit,
} from "@/lib/format";
import { Button, Card, LeererZustand, PageHeader } from "@/components/ui";
import { alleBezahlenAction, bezahlstatusAendernAction } from "./actions";

export const instant = false;

type OffenePosition = EinzelterminMitDetails & { mitgliedName: string };

export default async function OffeneBetraegeSeite() {
  await connection();
  const sitzung = await erfordereBereich("offeneBetraege");
  const istAdmin = sitzung.rolle === "admin";
  const positionen = istAdmin
    ? await listeOffeneBetraege()
    : await listeOffeneBetraegeFuerMitglied(sitzung.mitgliedNr);

  const summe = summiereOffeneBetraege(positionen);
  const gruppen = gruppiereNachMitglied<OffenePosition>(
    positionen.map((termin) => ({
      ...termin,
      mitgliedName: termin.mitglied.name,
    })),
  );

  return (
    <>
      <PageHeader
        titel="Offene Betraege"
        beschreibung={
          istAdmin
            ? "Alle offenen Personal-Training-Betraege auf einen Blick. Die Mitglieder begleichen sie selbst, hier siehst du nur zu."
            : "Deine offenen Personal-Training-Betraege. Du kannst sie hier begleichen."
        }
      />

      {positionen.length === 0 ? (
        <LeererZustand
          icon={<Wallet className="size-6" aria-hidden />}
          titel="Keine offenen Betraege"
          beschreibung={
            istAdmin
              ? "Aktuell hat niemand offene Personal-Training-Betraege."
              : "Du hast gerade keine offenen Betraege. Alles beglichen."
          }
          aktion={
            <Link href="/einzeltermine">
              <Button variant="secondary">Zu den Einzelterminen</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8">
            <div className="flex items-center gap-4">
              <span className="flex size-12 items-center justify-center rounded-full bg-akzent-50 text-akzent-600">
                <ReceiptText className="size-6" aria-hidden />
              </span>
              <div>
                <p className="text-sm text-tinte-500">Offene Betraege gesamt</p>
                <p className="text-3xl font-semibold text-tinte-900 tnum">
                  {formatiereCent(summe)}
                </p>
              </div>
            </div>
            <p className="text-sm text-tinte-500 tnum">
              {positionen.length}{" "}
              {positionen.length === 1 ? "offener Termin" : "offene Termine"}
            </p>
          </Card>

          {gruppen.map((gruppe) => (
            <Gruppe
              key={gruppe.mitgliedNr}
              gruppe={gruppe}
              istAdmin={istAdmin}
              darfHandeln={!istAdmin}
            />
          ))}
        </div>
      )}
    </>
  );
}

function Gruppe({
  gruppe,
  istAdmin,
  darfHandeln,
}: {
  gruppe: MitgliedBetraege<OffenePosition>;
  istAdmin: boolean;
  darfHandeln: boolean;
}) {
  const anzahl = gruppe.positionen.length;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stein-200 px-5 py-4">
        <div className="flex items-baseline gap-3">
          {istAdmin ? (
            <Link
              href={`/mitglieder/${encodeURIComponent(gruppe.mitgliedNr)}`}
              className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
            >
              {gruppe.mitgliedName}
            </Link>
          ) : (
            <span className="font-medium text-tinte-900">
              {gruppe.mitgliedName}
            </span>
          )}
          <span className="text-sm text-tinte-500 tnum">
            {anzahl} {anzahl === 1 ? "Termin" : "Termine"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-tinte-900 tnum">
            {formatiereCent(gruppe.summeCent)}
          </span>
          {darfHandeln ? (
            <form action={alleBezahlenAction}>
              <input type="hidden" name="mitgliedNr" value={gruppe.mitgliedNr} />
              <Button
                type="submit"
                variant="secondary"
                className="px-3 py-1.5 text-xs"
              >
                <Wallet className="size-3.5" aria-hidden />
                Alle begleichen
              </Button>
            </form>
          ) : null}
        </div>
      </div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-stein-200 text-left text-xs uppercase tracking-wide text-tinte-500">
            <th className="px-5 py-3 font-medium">Termin</th>
            <th className="px-5 py-3 font-medium">Trainer</th>
            <th className="px-5 py-3 text-right font-medium">Betrag</th>
            {darfHandeln ? (
              <th className="px-5 py-3 text-right font-medium">Aktion</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {gruppe.positionen.map((termin) => (
            <tr
              key={termin.id}
              className="border-b border-stein-200/70 last:border-0"
            >
              <td className="px-5 py-4 text-tinte-700 tnum">
                {formatiereTag(termin.beginn)},{" "}
                {formatiereUhrzeit(termin.beginn)}
              </td>
              <td className="px-5 py-4 text-tinte-700">{termin.trainer.name}</td>
              <td className="px-5 py-4 text-right text-tinte-700 tnum">
                {formatiereCent(termin.preisCent)}
              </td>
              {darfHandeln ? (
                <td className="px-5 py-4">
                  <div className="flex items-center justify-end">
                    <form action={bezahlstatusAendernAction}>
                      <input type="hidden" name="id" value={termin.id} />
                      <input type="hidden" name="bezahlt" value="true" />
                      <Button type="submit" className="px-3 py-1.5 text-xs">
                        <Wallet className="size-3.5" aria-hidden />
                        Bezahlen
                      </Button>
                    </form>
                  </div>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
