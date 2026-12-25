import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Trash2 } from "lucide-react";
import { ladeKurstermin, listeKurstypen, listeTrainer } from "@/lib/kursplan";
import {
  alsDateInput,
  alsTimeInput,
  formatiereDatum,
  formatiereTag,
  formatiereUhrzeit,
} from "@/lib/format";
import { kursEnde } from "@/lib/kurstermine";
import {
  listeAktiveBuchungen,
  listeBuchungenFuerTermin,
} from "@/lib/buchungen";
import { listeMitglieder } from "@/lib/mitglieder";
import { aktuelleMitgliedschaft } from "@/lib/mitgliedschaft";
import {
  BUCHUNG_STATUS,
  benachrichtigungAbgelaufen,
  reserviertPlatz,
} from "@/lib/buchung";
import { ermittleStornoGebuehr } from "@/lib/storno";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { StornoKnopf } from "@/components/storno-knopf";
import {
  KursterminFormular,
  type TrainerOption,
} from "@/components/kurstermin-formular";
import { BuchungFormular } from "@/components/buchung-formular";
import {
  besuchErfassenAction,
  buchungAnlegenAction,
  buchungStornierenAction,
  noShowErfassenAction,
  wartelisteBestaetigenAction,
  wartelisteNachrueckenAction,
} from "@/app/buchungen/actions";
import {
  kursterminAktualisierenAction,
  kursterminLoeschenAction,
} from "../actions";
import { erfordereBereich } from "@/lib/sitzung";

export const instant = false;

export default async function KursterminSeite({
  params,
}: PageProps<"/kursplan/[id]">) {
  await connection();
  await erfordereBereich("kursplanBearbeiten");
  const { id } = await params;
  const terminId = Number(id);
  if (!Number.isInteger(terminId) || terminId <= 0) {
    notFound();
  }

  const [termin, kurstypen, trainer, buchungen, anwesenheit, mitglieder] =
    await Promise.all([
      ladeKurstermin(terminId),
      listeKurstypen(),
      listeTrainer(),
      listeAktiveBuchungen(terminId),
      listeBuchungenFuerTermin(terminId),
      listeMitglieder(new Date()),
    ]);
  if (!termin) {
    notFound();
  }

  const jetzt = new Date();
  const vergangen = termin.beginn.getTime() < jetzt.getTime();
  const gebuchte = anwesenheit.filter(
    (buchung) => buchung.status === BUCHUNG_STATUS.GEBUCHT,
  );
  const wartende = buchungen.filter(
    (buchung) => buchung.status === BUCHUNG_STATUS.WARTEND,
  );
  // Reservierte Plaetze (laufende Bestaetigungsfrist) zaehlen als belegt (BR4).
  const reserviert = wartende.filter((buchung) =>
    reserviertPlatz(
      {
        status: BUCHUNG_STATUS.WARTEND,
        benachrichtigtAm: buchung.benachrichtigtAm,
      },
      jetzt,
    ),
  ).length;
  const voll = gebuchte.length + reserviert >= termin.maxPlaetze;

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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-tinte-900">Buchungen</h2>
          <span className="text-sm text-tinte-700 tnum">
            {gebuchte.length}/{termin.maxPlaetze} Plaetze belegt
            {wartende.length > 0
              ? ` - ${wartende.length} auf der Warteliste`
              : ""}
          </span>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-tinte-500">
              {vergangen ? "Anwesenheit" : "Gebucht"}
            </h3>
            {anwesenheit.length === 0 ? (
              <p className="mt-2 text-sm text-tinte-500">
                Noch ist niemand gebucht.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-stein-200/70">
                {anwesenheit.map((buchung) => {
                  const nichtErschienen =
                    buchung.status === BUCHUNG_STATUS.NICHT_ERSCHIENEN;
                  return (
                    <li
                      key={buchung.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                    >
                      <Link
                        href={`/mitglieder/${encodeURIComponent(buchung.mitgliedNr)}`}
                        className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
                      >
                        {buchung.mitglied.name}
                      </Link>
                      <span className="flex items-center gap-2">
                        {nichtErschienen ? (
                          <Badge farbe="pausiert">Nicht erschienen</Badge>
                        ) : (
                          <span className="text-tinte-500 tnum">
                            {formatiereDatum(buchung.gebuchtAm)}
                          </span>
                        )}
                        {vergangen ? (
                          <>
                            <form action={besuchErfassenAction}>
                              <input
                                type="hidden"
                                name="buchungId"
                                value={buchung.id}
                              />
                              <Button
                                type="submit"
                                variant="ghost"
                                className="px-3 py-1.5 text-xs"
                                disabled={!nichtErschienen}
                              >
                                Erschienen
                              </Button>
                            </form>
                            <form action={noShowErfassenAction}>
                              <input
                                type="hidden"
                                name="buchungId"
                                value={buchung.id}
                              />
                              <Button
                                type="submit"
                                variant="danger"
                                className="px-3 py-1.5 text-xs"
                                disabled={nichtErschienen}
                              >
                                Nicht erschienen
                              </Button>
                            </form>
                          </>
                        ) : (
                          <StornoKnopf
                            aktion={buchungStornierenAction}
                            buchungId={buchung.id}
                            gebuehrCent={ermittleStornoGebuehr({
                              status: BUCHUNG_STATUS.GEBUCHT,
                              tarifStornoFrei:
                                aktuelleMitgliedschaft(
                                  buchung.mitglied.mitgliedschaften,
                                  jetzt,
                                )?.tarif.stornoFrei ?? false,
                              beginn: termin.beginn,
                              jetzt,
                            })}
                          />
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-tinte-500">
                Warteliste
              </h3>
              {wartende.length > 0 ? (
                <form action={wartelisteNachrueckenAction}>
                  <input type="hidden" name="kursterminId" value={termin.id} />
                  <Button
                    type="submit"
                    variant="ghost"
                    className="px-3 py-1.5 text-xs"
                  >
                    Warteliste nachruecken
                  </Button>
                </form>
              ) : null}
            </div>
            {wartende.length === 0 ? (
              <p className="mt-2 text-sm text-tinte-500">
                Niemand auf der Warteliste.
              </p>
            ) : (
              <ol className="mt-2 divide-y divide-stein-200/70">
                {wartende.map((buchung, index) => {
                  const reserviert = reserviertPlatz(
                    {
                      status: BUCHUNG_STATUS.WARTEND,
                      benachrichtigtAm: buchung.benachrichtigtAm,
                    },
                    jetzt,
                  );
                  const fristAbgelaufen =
                    buchung.benachrichtigtAm !== null &&
                    benachrichtigungAbgelaufen(buchung.benachrichtigtAm, jetzt);
                  return (
                    <li
                      key={buchung.id}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-tinte-500 tnum">
                          {index + 1}.
                        </span>
                        <Link
                          href={`/mitglieder/${encodeURIComponent(buchung.mitgliedNr)}`}
                          className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
                        >
                          {buchung.mitglied.name}
                        </Link>
                      </span>
                      <span className="flex items-center gap-3">
                        {reserviert ? (
                        <form action={wartelisteBestaetigenAction}>
                          <input
                            type="hidden"
                            name="buchungId"
                            value={buchung.id}
                          />
                          <input
                            type="hidden"
                            name="kursterminId"
                            value={termin.id}
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                          >
                            Platz bestaetigen
                          </Button>
                        </form>
                      ) : fristAbgelaufen ? (
                        <Badge farbe="pausiert">Frist abgelaufen</Badge>
                      ) : (
                        <span className="text-xs text-tinte-500">
                          wartet auf einen Platz
                        </span>
                        )}
                        <StornoKnopf
                          aktion={buchungStornierenAction}
                          buchungId={buchung.id}
                          gebuehrCent={ermittleStornoGebuehr({
                            status: BUCHUNG_STATUS.WARTEND,
                            tarifStornoFrei:
                              aktuelleMitgliedschaft(
                                buchung.mitglied.mitgliedschaften,
                                jetzt,
                              )?.tarif.stornoFrei ?? false,
                            beginn: termin.beginn,
                            jetzt,
                          })}
                        />
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        <div className="my-6 border-t border-stein-200" />

        <h3 className="text-sm font-medium text-tinte-700">Mitglied buchen</h3>
        <p className="mt-1 text-xs text-tinte-500">
          {voll
            ? "Der Kurs ist voll; das Mitglied landet auf der Warteliste."
            : "Freie Plaetze sind sofort buchbar."}
        </p>
        <div className="mt-4">
          <BuchungFormular
            aktion={buchungAnlegenAction}
            kursterminId={termin.id}
            mitglieder={mitglieder.map((eintrag) => ({
              mitgliedNr: eintrag.mitgliedNr,
              name: eintrag.name,
            }))}
            voll={voll}
          />
        </div>
      </Card>

      <Card className="mt-6 max-w-2xl p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-tinte-900">
          Termin loeschen
        </h2>
        {buchungen.length > 0 ? (
          <p className="mt-2 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
            Dieser Termin hat Buchungen und kann nicht geloescht werden.
            Storniere zuerst die Buchungen.
          </p>
        ) : (
          <>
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
          </>
        )}
      </Card>
    </>
  );
}
