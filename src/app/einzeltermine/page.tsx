import Link from "next/link";
import { connection } from "next/server";
import { CalendarPlus, Dumbbell, Wallet } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import {
  listeEinzeltermine,
  listeEinzeltermineFuerMitglied,
  type EinzelterminMitDetails,
} from "@/lib/einzeltermine";
import { BEZAHLSTATUS, EINZELTERMIN_STATUS } from "@/lib/einzeltermin";
import {
  formatiereCent,
  formatiereTag,
  formatiereUhrzeit,
} from "@/lib/format";
import { Badge, Button, Card, LeererZustand, PageHeader } from "@/components/ui";
import { EinzelterminStorno } from "@/components/einzeltermin-storno";
import {
  bezahlstatusAendernAction,
  einzelterminStornierenAction,
} from "./actions";

export const instant = false;

export default async function EinzeltermineSeite() {
  await connection();
  const sitzung = await erfordereBereich("einzeltermine");
  const istAdmin = sitzung.rolle === "admin";
  const termine = istAdmin
    ? await listeEinzeltermine()
    : await listeEinzeltermineFuerMitglied(sitzung.mitgliedNr);

  return (
    <>
      <PageHeader
        titel="Personal Training"
        beschreibung={
          istAdmin
            ? "Alle Einzeltermine mit Trainer, Preis und Bezahlstatus."
            : "Deine Einzeltermine mit Trainer und Preis. Premium hat den ersten Termin im Monat inklusive."
        }
        aktion={
          <Link href="/einzeltermine/neu">
            <Button>
              <CalendarPlus className="size-4" aria-hidden />
              {istAdmin ? "Einzeltermin anlegen" : "Einzeltermin buchen"}
            </Button>
          </Link>
        }
      />

      {termine.length === 0 ? (
        <LeererZustand
          icon={<Dumbbell className="size-6" aria-hidden />}
          titel="Noch keine Einzeltermine"
          beschreibung={
            istAdmin
              ? "Sobald du den ersten Einzeltermin anlegst, erscheint er hier."
              : "Du hast noch keinen Einzeltermin gebucht. Buchen kannst du hier."
          }
          aktion={
            <Link href="/einzeltermine/neu">
              <Button>
                <CalendarPlus className="size-4" aria-hidden />
                {istAdmin ? "Ersten Einzeltermin anlegen" : "Ersten Einzeltermin buchen"}
              </Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-stein-200 text-left text-xs uppercase tracking-wide text-tinte-500">
                {istAdmin ? (
                  <th className="px-5 py-3 font-medium">Mitglied</th>
                ) : null}
                <th className="px-5 py-3 font-medium">Termin</th>
                <th className="px-5 py-3 font-medium">Trainer</th>
                <th className="px-5 py-3 text-right font-medium">Preis</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Aktion</th>
              </tr>
            </thead>
            <tbody>
              {termine.map((termin) => (
                <Zeile key={termin.id} termin={termin} istAdmin={istAdmin} />
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}

function Zeile({
  termin,
  istAdmin,
}: {
  termin: EinzelterminMitDetails;
  istAdmin: boolean;
}) {
  const storniert = termin.status === EINZELTERMIN_STATUS.STORNIERT;
  const bezahlt = termin.bezahlstatus === BEZAHLSTATUS.BEZAHLT;

  return (
    <tr className="border-b border-stein-200/70 last:border-0">
      {istAdmin ? (
        <td className="px-5 py-4">
          <Link
            href={`/mitglieder/${encodeURIComponent(termin.mitgliedNr)}`}
            className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
          >
            {termin.mitglied.name}
          </Link>
        </td>
      ) : null}
      <td className="px-5 py-4 text-tinte-700 tnum">
        {formatiereTag(termin.beginn)}, {formatiereUhrzeit(termin.beginn)}
      </td>
      <td className="px-5 py-4 text-tinte-700">{termin.trainer.name}</td>
      <td className="px-5 py-4 text-right text-tinte-700 tnum">
        {termin.preisCent === 0 ? "inklusive" : formatiereCent(termin.preisCent)}
      </td>
      <td className="px-5 py-4">
        {storniert ? (
          <Badge farbe="pausiert">abgesagt</Badge>
        ) : termin.preisCent === 0 ? (
          <Badge farbe="aktiv">inklusive</Badge>
        ) : (
          <Badge farbe={bezahlt ? "aktiv" : "geplant"}>
            {bezahlt ? "bezahlt" : "offen"}
          </Badge>
        )}
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center justify-end gap-2">
          {!storniert && termin.preisCent > 0 ? (
            <form action={bezahlstatusAendernAction}>
              <input type="hidden" name="id" value={termin.id} />
              <input
                type="hidden"
                name="bezahlt"
                value={bezahlt ? "false" : "true"}
              />
              <Button
                type="submit"
                variant="secondary"
                className="px-3 py-1.5 text-xs"
              >
                <Wallet className="size-3.5" aria-hidden />
                {bezahlt ? "Zuruecknehmen" : "Bezahlen"}
              </Button>
            </form>
          ) : null}
          {!storniert ? (
            <EinzelterminStorno
              aktion={einzelterminStornierenAction}
              id={termin.id}
            />
          ) : null}
        </div>
      </td>
    </tr>
  );
}
