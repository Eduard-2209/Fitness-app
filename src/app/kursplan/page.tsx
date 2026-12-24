import Link from "next/link";
import { connection } from "next/server";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { listeKurstermine } from "@/lib/kursplan";
import {
  baueWochenraster,
  isoKalenderwoche,
  istTagesschluessel,
  montagVon,
  tagesschluessel,
  tagPlusTage,
  wochenBeginn,
} from "@/lib/kurstermine";
import { formatiereDatum } from "@/lib/format";
import { Button, Card, LeererZustand, PageHeader } from "@/components/ui";
import { listeEigeneBuchungen } from "@/lib/buchungen";
import { istTarifStornoFrei } from "@/lib/mitglieder";
import { erfordereBereich } from "@/lib/sitzung";
import { Wochenplan, type EigeneBuchung } from "@/components/wochenplan";

export const instant = false;

export default async function KursplanSeite({
  searchParams,
}: {
  searchParams: Promise<{ woche?: string | string[] }>;
}) {
  await connection();
  const sitzung = await erfordereBereich("kursplan");
  const istAdmin = sitzung.rolle === "admin";
  const stichtag = new Date();
  const heute = tagesschluessel(stichtag);
  const aktuelleWoche = wochenBeginn(stichtag);

  const { woche } = await searchParams;
  const gewuenscht = Array.isArray(woche) ? woche[0] : woche;
  const montag =
    gewuenscht && istTagesschluessel(gewuenscht)
      ? montagVon(gewuenscht)
      : aktuelleWoche;

  const alleTermine = await listeKurstermine();
  const termineDerWoche = alleTermine.filter(
    (termin) => wochenBeginn(termin.beginn) === montag,
  );

  const eigeneBuchungen =
    sitzung.rolle === "mitglied"
      ? new Map<number, EigeneBuchung>(
          (await listeEigeneBuchungen(sitzung.mitgliedNr)).map((buchung) => [
            buchung.kursterminId,
            {
              id: buchung.id,
              status: buchung.status,
              benachrichtigtAm: buchung.benachrichtigtAm,
            },
          ]),
        )
      : new Map<number, EigeneBuchung>();
  // BR1: fuer die Stornogebuehr je Karte zaehlt der Tarif des Mitglieds.
  const stornoFrei =
    sitzung.rolle === "mitglied"
      ? await istTarifStornoFrei(sitzung.mitgliedNr, stichtag)
      : false;

  const raster = baueWochenraster(montag, termineDerWoche);
  const istAktuelleWoche = montag === aktuelleWoche;

  return (
    <>
      <PageHeader
        titel="Kursplan"
        beschreibung={
          istAdmin
            ? "Wochenansicht aller Kurse. Plane hier neue Termine und passe bestehende an."
            : "Wochenansicht aller Kurse mit Trainer, Raum und Plaetzen."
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

      {alleTermine.length === 0 ? (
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
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link
                href={`/kursplan?woche=${tagPlusTage(montag, -7)}`}
                aria-label="Vorherige Woche"
              >
                <Button variant="secondary" className="px-3 py-2">
                  <ChevronLeft className="size-4" aria-hidden />
                  Vorherige Woche
                </Button>
              </Link>
              <Link
                href={`/kursplan?woche=${tagPlusTage(montag, 7)}`}
                aria-label="Naechste Woche"
              >
                <Button variant="secondary" className="px-3 py-2">
                  Naechste Woche
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-tinte-900">
                KW {isoKalenderwoche(montag)} - {formatiereDatum(montag)} bis{" "}
                {formatiereDatum(tagPlusTage(montag, 6))}
                {istAktuelleWoche ? (
                  <span className="ml-2 font-normal text-akzent-600">
                    Diese Woche
                  </span>
                ) : null}
              </span>
              {!istAktuelleWoche ? (
                <Link href="/kursplan">
                  <Button variant="ghost" className="px-3 py-2">
                    Heute
                  </Button>
                </Link>
              ) : null}
            </div>
          </div>

          {termineDerWoche.length === 0 ? (
            <Card className="px-6 py-14 text-center">
              <p className="text-sm text-tinte-500">
                In dieser Woche gibt es keine Kurstermine. Nutze die Tasten
                oben, um andere Wochen zu sehen.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <Wochenplan
                raster={raster}
                istAdmin={istAdmin}
                stichtag={stichtag}
                heute={heute}
                eigeneBuchungen={eigeneBuchungen}
                stornoFrei={stornoFrei}
              />
            </Card>
          )}
        </>
      )}
    </>
  );
}
