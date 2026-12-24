import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays, CalendarPlus } from "lucide-react";
import { listeKurstermine } from "@/lib/kursplan";
import {
  gruppiereNachTag,
  istVergangen,
  kursEnde,
  sortiereKursplan,
} from "@/lib/kurstermine";
import { formatiereTag, formatiereUhrzeit } from "@/lib/format";
import { Badge, Button, Card, LeererZustand, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { BUCHUNG_STATUS, benachrichtigungAbgelaufen } from "@/lib/buchung";
import { listeEigeneBuchungen } from "@/lib/buchungen";
import { istTarifStornoFrei } from "@/lib/mitglieder";
import { ermittleStornoGebuehr } from "@/lib/storno";
import { erfordereBereich } from "@/lib/sitzung";
import { BuchenKnopf } from "@/components/buchen-knopf";
import { StornoKnopf } from "@/components/storno-knopf";
import {
  buchungAnlegenAction,
  buchungStornierenAction,
} from "@/app/buchungen/actions";

export const instant = false;

export default async function KursplanSeite() {
  await connection();
  const sitzung = await erfordereBereich("kursplan");
  const istAdmin = sitzung.rolle === "admin";
  const stichtag = new Date();
  const termine = sortiereKursplan(await listeKurstermine(), stichtag);
  const gruppen = gruppiereNachTag(termine);
  const eigeneBuchungen =
    sitzung.rolle === "mitglied"
      ? new Map(
          (await listeEigeneBuchungen(sitzung.mitgliedNr)).map((buchung) => [
            buchung.kursterminId,
            { id: buchung.id, status: buchung.status },
          ]),
        )
      : new Map<number, { id: number; status: string }>();
  // BR1: fuer die Stornogebuehr je Zeile zaehlt der Tarif des Mitglieds.
  const stornoFrei =
    sitzung.rolle === "mitglied"
      ? await istTarifStornoFrei(sitzung.mitgliedNr, stichtag)
      : false;

  return (
    <>
      <PageHeader
        titel="Kursplan"
        beschreibung={
          istAdmin
            ? "Alle Kurstermine mit Trainer, Raum und Plaetzen. Plane hier neue Termine und passe bestehende an."
            : "Alle Kurstermine mit Trainer, Raum und Plaetzen."
        }
        aktion={
          istAdmin ? (
            <Link href="/kursplan/neu">
              <Button>
                <CalendarPlus className="size-4" aria-hidden />
                Kurstermin planen
              </Button>
            </Link>
          ) : null
        }
      />

      {termine.length === 0 ? (
        <LeererZustand
          icon={<CalendarDays className="size-6" aria-hidden />}
          titel="Noch keine Kurstermine"
          beschreibung="Sobald du den ersten Kurstermin planst, erscheint er hier im Kursplan."
          aktion={
            istAdmin ? (
              <Link href="/kursplan/neu">
                <Button>
                  <CalendarPlus className="size-4" aria-hidden />
                  Ersten Kurstermin planen
                </Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-8">
          {gruppen.map((gruppe) => {
            const tagVergangen = gruppe.termine.every((termin) =>
              istVergangen(termin.beginn, stichtag),
            );
            return (
              <section key={gruppe.tag}>
                <h2
                  className={cn(
                    "mb-3 text-sm font-semibold uppercase tracking-wide",
                    tagVergangen ? "text-tinte-300" : "text-tinte-500",
                  )}
                >
                  {formatiereTag(gruppe.termine[0].beginn)}
                </h2>
                <Card className="overflow-hidden">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-stein-200 text-left text-xs uppercase tracking-wide text-tinte-500">
                        <th className="px-5 py-3 font-medium">Zeit</th>
                        <th className="px-5 py-3 font-medium">Kurs</th>
                        <th className="px-5 py-3 font-medium">Trainer</th>
                        <th className="px-5 py-3 font-medium">Raum</th>
                        <th className="px-5 py-3 font-medium">Format</th>
                        <th className="px-5 py-3 text-right font-medium">
                          Belegung
                        </th>
                        {!istAdmin ? (
                          <th className="px-5 py-3 text-right font-medium">
                            Buchen / Stornieren
                          </th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody>
                      {gruppe.termine.map((termin) => {
                        const vergangen = istVergangen(termin.beginn, stichtag);
                        const belegt = termin.buchungen.filter(
                          (buchung) =>
                            buchung.status === BUCHUNG_STATUS.GEBUCHT,
                        ).length;
                        const wartend = termin.buchungen.filter(
                          (buchung) =>
                            buchung.status === BUCHUNG_STATUS.WARTEND,
                        ).length;
                        const reserviert = termin.buchungen.filter(
                          (buchung) =>
                            buchung.status === BUCHUNG_STATUS.WARTEND &&
                            buchung.benachrichtigtAm !== null &&
                            !benachrichtigungAbgelaufen(
                              buchung.benachrichtigtAm,
                              stichtag,
                            ),
                        ).length;
                        const voll = belegt + reserviert >= termin.maxPlaetze;
                        const eigene = eigeneBuchungen.get(termin.id);
                        return (
                          <tr
                            key={termin.id}
                            className={cn(
                              "border-b border-stein-200/70 last:border-0",
                              vergangen
                                ? "text-tinte-300"
                                : "hover:bg-stein-100/60",
                            )}
                          >
                            <td className="px-5 py-4 text-tinte-700 tnum">
                              {formatiereUhrzeit(termin.beginn)}-
                              {formatiereUhrzeit(
                                kursEnde(termin.beginn, termin.dauerMinuten),
                              )}
                            </td>
                            <td className="px-5 py-4">
                              {istAdmin ? (
                                <Link
                                  href={`/kursplan/${termin.id}`}
                                  className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
                                >
                                  {termin.kurstyp.name}
                                </Link>
                              ) : (
                                <span className="font-medium text-tinte-900">
                                  {termin.kurstyp.name}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4 text-tinte-700">
                              {termin.trainer.name}
                            </td>
                            <td className="px-5 py-4 text-tinte-500">
                              {termin.raum ?? "-"}
                            </td>
                            <td className="px-5 py-4">
                              <Badge
                                farbe={
                                  termin.format === "Live-Stream"
                                    ? "neutral"
                                    : "pausiert"
                                }
                              >
                                {termin.format}
                              </Badge>
                            </td>
                            <td className="px-5 py-4 text-right text-tinte-700 tnum">
                              {belegt}/{termin.maxPlaetze}
                              {wartend > 0 ? (
                                <span className="ml-1 text-xs text-tinte-500">
                                  +{wartend} wartend
                                </span>
                              ) : null}
                            </td>
                            {!istAdmin ? (
                              <td className="px-5 py-4 text-right">
                                {eigene ? (
                                  <div className="flex items-center justify-end gap-2">
                                    <Badge
                                      farbe={
                                        eigene.status === BUCHUNG_STATUS.WARTEND
                                          ? "geplant"
                                          : "aktiv"
                                      }
                                    >
                                      {eigene.status === BUCHUNG_STATUS.WARTEND
                                        ? "Warteliste"
                                        : "Gebucht"}
                                    </Badge>
                                    {!vergangen ? (
                                      <StornoKnopf
                                        aktion={buchungStornierenAction}
                                        buchungId={eigene.id}
                                        gebuehrCent={ermittleStornoGebuehr({
                                          tarifStornoFrei: stornoFrei,
                                          beginn: termin.beginn,
                                          jetzt: stichtag,
                                        })}
                                      />
                                    ) : null}
                                  </div>
                                ) : vergangen ? (
                                  <span className="text-tinte-300">-</span>
                                ) : (
                                  <BuchenKnopf
                                    aktion={buchungAnlegenAction}
                                    kursterminId={termin.id}
                                    voll={voll}
                                  />
                                )}
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
