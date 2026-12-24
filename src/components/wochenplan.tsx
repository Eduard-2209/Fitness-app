import Link from "next/link";
import { Badge, Button } from "@/components/ui";
import { BuchenKnopf } from "@/components/buchen-knopf";
import { StornoKnopf } from "@/components/storno-knopf";
import { formatiereTagKurz, formatiereUhrzeit } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  BUCHUNG_STATUS,
  benachrichtigungAbgelaufen,
  reserviertPlatz,
} from "@/lib/buchung";
import { istVergangen, kursEnde, type Wochenraster } from "@/lib/kurstermine";
import { ermittleStornoGebuehr } from "@/lib/storno";
import type { KursterminMitDetails } from "@/lib/kursplan";
import {
  buchungAnlegenAction,
  buchungStornierenAction,
  wartelisteBestaetigenAction,
} from "@/app/buchungen/actions";

export type EigeneBuchung = {
  id: number;
  status: string;
  benachrichtigtAm: Date | null;
};

type Props = {
  raster: Wochenraster<KursterminMitDetails>;
  istAdmin: boolean;
  stichtag: Date;
  heute: string;
  eigeneBuchungen: Map<number, EigeneBuchung>;
  stornoFrei: boolean;
};

/**
 * Wochenraster: Tage als Spalten (Mo-So), Uhrzeiten als Zeilen. Termine, die
 * sich ueberschneiden, stehen in derselben Zelle nebeneinander und brechen bei
 * Platzmangel untereinander um (BR4-Bezug: Belegung je Termin).
 */
export function Wochenplan({
  raster,
  istAdmin,
  stichtag,
  heute,
  eigeneBuchungen,
  stornoFrei,
}: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-16 border-b border-stein-200 px-2 py-3 text-left text-xs font-medium uppercase tracking-wide text-tinte-500">
              Zeit
            </th>
            {raster.tage.map((tag) => (
              <th
                key={tag}
                className={cn(
                  "border-b border-l border-stein-200 px-2 py-3 text-left text-xs font-medium uppercase tracking-wide",
                  tag === heute ? "text-akzent-600" : "text-tinte-500",
                )}
              >
                {formatiereTagKurz(tag)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {raster.zeiten.map((zeit, zeile) => (
            <tr key={zeit}>
              <th
                scope="row"
                className="w-16 border-b border-stein-200/70 px-2 py-2 align-top text-left text-xs font-medium text-tinte-500 tnum"
              >
                {zeit}
              </th>
              {raster.tage.map((tag, spalte) => {
                const gruppe = raster.zellen[zeile][spalte];
                return (
                  <td
                    key={tag}
                    className="border-b border-l border-stein-200/70 p-1.5 align-top"
                  >
                    {gruppe ? (
                      <div className="flex flex-wrap gap-1.5">
                        {gruppe.map((termin) => (
                          <TerminKarte
                            key={termin.id}
                            termin={termin}
                            istAdmin={istAdmin}
                            stichtag={stichtag}
                            eigene={eigeneBuchungen.get(termin.id)}
                            stornoFrei={stornoFrei}
                          />
                        ))}
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TerminKarte({
  termin,
  istAdmin,
  stichtag,
  eigene,
  stornoFrei,
}: {
  termin: KursterminMitDetails;
  istAdmin: boolean;
  stichtag: Date;
  eigene: EigeneBuchung | undefined;
  stornoFrei: boolean;
}) {
  const vergangen = istVergangen(termin.beginn, stichtag);
  const gebucht = termin.buchungen.filter(
    (buchung) => buchung.status === BUCHUNG_STATUS.GEBUCHT,
  ).length;
  const reserviert = termin.buchungen.filter((buchung) =>
    reserviertPlatz(
      {
        status: BUCHUNG_STATUS.WARTEND,
        benachrichtigtAm: buchung.benachrichtigtAm,
      },
      stichtag,
    ),
  ).length;
  const voll = gebucht + reserviert >= termin.maxPlaetze;
  const spanne = `${formatiereUhrzeit(termin.beginn)}-${formatiereUhrzeit(
    kursEnde(termin.beginn, termin.dauerMinuten),
  )}`;

  return (
    <article
      className={cn(
        "flex min-w-[132px] flex-1 flex-col gap-1 rounded-xl border bg-stein-50 p-2.5 shadow-sm",
        vergangen ? "border-stein-200/70 opacity-60" : "border-stein-200",
      )}
    >
      <div className="flex items-start justify-between gap-1.5">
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
        <span className="shrink-0 text-[11px] text-tinte-500 tnum">
          {gebucht}/{termin.maxPlaetze}
        </span>
      </div>
      <span className="text-[11px] text-tinte-500 tnum">{spanne}</span>
      <span className="text-[11px] text-tinte-700">
        {termin.trainer.name} - {termin.raum ?? "Live-Stream"}
      </span>
      {!istAdmin ? (
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {eigene ? (
            <>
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
              {eigene.status === BUCHUNG_STATUS.WARTEND &&
              eigene.benachrichtigtAm &&
              !benachrichtigungAbgelaufen(eigene.benachrichtigtAm, stichtag) ? (
                <form action={wartelisteBestaetigenAction}>
                  <input type="hidden" name="buchungId" value={eigene.id} />
                  <Button
                    type="submit"
                    variant="secondary"
                    className="px-2.5 py-1 text-[11px]"
                  >
                    Platz bestaetigen
                  </Button>
                </form>
              ) : null}
              {!vergangen ? (
                <StornoKnopf
                  aktion={buchungStornierenAction}
                  buchungId={eigene.id}
                  gebuehrCent={ermittleStornoGebuehr({
                    status:
                      eigene.status === BUCHUNG_STATUS.WARTEND
                        ? BUCHUNG_STATUS.WARTEND
                        : BUCHUNG_STATUS.GEBUCHT,
                    tarifStornoFrei: stornoFrei,
                    beginn: termin.beginn,
                    jetzt: stichtag,
                  })}
                />
              ) : null}
            </>
          ) : vergangen ? null : (
            <BuchenKnopf
              aktion={buchungAnlegenAction}
              kursterminId={termin.id}
              voll={voll}
            />
          )}
        </div>
      ) : null}
    </article>
  );
}
