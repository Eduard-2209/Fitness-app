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

export const instant = false;

export default async function KursplanSeite() {
  await connection();
  const stichtag = new Date();
  const termine = sortiereKursplan(await listeKurstermine(), stichtag);
  const gruppen = gruppiereNachTag(termine);

  return (
    <>
      <PageHeader
        titel="Kursplan"
        beschreibung="Alle Kurstermine mit Trainer, Raum und Plaetzen. Plane hier neue Termine und passe bestehende an."
        aktion={
          <Link href="/kursplan/neu">
            <Button>
              <CalendarPlus className="size-4" aria-hidden />
              Kurstermin planen
            </Button>
          </Link>
        }
      />

      {termine.length === 0 ? (
        <LeererZustand
          icon={<CalendarDays className="size-6" aria-hidden />}
          titel="Noch keine Kurstermine"
          beschreibung="Sobald du den ersten Kurstermin planst, erscheint er hier im Kursplan."
          aktion={
            <Link href="/kursplan/neu">
              <Button>
                <CalendarPlus className="size-4" aria-hidden />
                Ersten Kurstermin planen
              </Button>
            </Link>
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
                          Plaetze
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {gruppe.termine.map((termin) => {
                        const vergangen = istVergangen(termin.beginn, stichtag);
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
                              <Link
                                href={`/kursplan/${termin.id}`}
                                className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
                              >
                                {termin.kurstyp.name}
                              </Link>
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
                              {termin.maxPlaetze}
                            </td>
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
