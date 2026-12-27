import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  CalendarCheck,
  Clock,
  Pause,
  Play,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { ladeMitglied, listeTarife } from "@/lib/mitglieder";
import { anzeigeMitgliedschaft, istKuenftig } from "@/lib/mitgliedschaft";
import {
  formatiereCent,
  formatiereDatum,
  formatiereLimit,
  formatiereTag,
  formatiereUhrzeit,
} from "@/lib/format";
import { listeBuchungenFuerMitglied } from "@/lib/buchungen";
import { listeOffeneBetraegeFuerMitglied } from "@/lib/einzeltermine";
import {
  summiereOffeneBetraege,
  zaehleOffeneBetraege,
} from "@/lib/offeneBetraege";
import { istGesperrt } from "@/lib/noshow";
import {
  BUCHUNG_STATUS,
  benachrichtigungAbgelaufen,
  istBuchungStatus,
} from "@/lib/buchung";
import { ermittleStornoGebuehr } from "@/lib/storno";
import {
  buchungStornierenAction,
  wartelisteBestaetigenAction,
} from "@/app/buchungen/actions";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { StornoKnopf } from "@/components/storno-knopf";
import {
  pauseUmschaltenAction,
  tarifWechselnAction,
} from "../actions";
import { erfordereBereich } from "@/lib/sitzung";

export const instant = false;

export default async function MitgliedProfil({
  params,
}: PageProps<"/mitglieder/[mitgliedNr]">) {
  await connection();
  const { mitgliedNr } = await params;
  const nummer = decodeURIComponent(mitgliedNr);
  const sitzung = await erfordereBereich("eigenesProfil", nummer);
  const istAdmin = sitzung.rolle === "admin";
  const [mitglied, tarife, buchungen, offeneBetraege] = await Promise.all([
    ladeMitglied(nummer),
    listeTarife(),
    listeBuchungenFuerMitglied(nummer),
    listeOffeneBetraegeFuerMitglied(nummer),
  ]);

  if (!mitglied) {
    notFound();
  }

  const stichtag = new Date();
  const gesperrt = istGesperrt(mitglied.gesperrtBis, stichtag);
  const anzeige = anzeigeMitgliedschaft(mitglied.mitgliedschaften, stichtag);
  const zeile = anzeige.zeile;
  const geplant = anzeige.art === "geplant";
  const hatAktive = anzeige.art === "aktiv";
  const pausiert = hatAktive && zeile?.status === "pausiert";
  const offeneAnzahl = zaehleOffeneBetraege(offeneBetraege);
  const offeneSumme = summiereOffeneBetraege(offeneBetraege);

  return (
    <>
      <Link
        href={istAdmin ? "/mitglieder" : "/kursplan"}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {istAdmin ? "Zurueck zu den Mitgliedern" : "Zurueck zum Kursplan"}
      </Link>

      <PageHeader
        titel={mitglied.name}
        beschreibung={`Mitgliedsnummer ${mitglied.mitgliedNr}`}
        aktion={
          <div className="flex items-center gap-2">
            {zeile ? (
              geplant ? (
                <Badge farbe="geplant">Nicht aktiv</Badge>
              ) : (
                <Badge farbe={pausiert ? "pausiert" : "aktiv"}>
                  {pausiert ? "pausiert" : "aktiv"}
                </Badge>
              )
            ) : null}
            {gesperrt ? <Badge farbe="neutral">Gesperrt</Badge> : null}
          </div>
        }
      />

      {gesperrt || mitglied.noShowZaehler > 0 ? (
        <div className="mb-6 flex items-start gap-3 rounded-card border border-stein-200 bg-stein-50 px-5 py-4 shadow-card">
          <ShieldAlert
            className="mt-0.5 size-4 shrink-0 text-akzent-600"
            aria-hidden
          />
          <div className="text-sm">
            {gesperrt ? (
              <>
                <p className="font-semibold text-akzent-700">
                  Kurs-Sperre bis {formatiereDatum(mitglied.gesperrtBis)}
                </p>
                <p className="mt-1 text-tinte-500">
                  Wegen dreier No-Shows in Folge kann dieses Mitglied bis dahin
                  keine Kurse buchen.
                </p>
              </>
            ) : (
              <p className="text-tinte-700">
                No-Shows in Folge:{" "}
                <span className="font-semibold tnum">
                  {mitglied.noShowZaehler}
                </span>{" "}
                von 3. Ab drei in Folge folgt eine Sperre von zwei Wochen.
              </p>
            )}
          </div>
        </div>
      ) : null}

      {offeneAnzahl > 0 ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-card border border-stein-200 bg-stein-50 px-5 py-4 shadow-card">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-akzent-50 text-akzent-600">
              <Wallet className="size-5" aria-hidden />
            </span>
            <div className="text-sm">
              <p className="font-semibold text-tinte-900">
                {offeneAnzahl}{" "}
                {offeneAnzahl === 1 ? "offener Betrag" : "offene Betraege"}
              </p>
              <p className="text-tinte-500 tnum">
                {formatiereCent(offeneSumme)} aus Personal Training
              </p>
            </div>
          </div>
          <Link href="/offene-betraege">
            <Button variant="secondary">Offene Betraege ansehen</Button>
          </Link>
        </div>
      ) : null}

      <div
        className={istAdmin ? "grid gap-6 lg:grid-cols-2" : "grid gap-6"}
      >
        <Card className="p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-tinte-900">
            {geplant ? "Geplanter Tarif" : "Aktueller Tarif"}
          </h2>
          {zeile ? (
            <>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-2xl font-semibold text-tinte-900">
                  {zeile.tarif.name}
                </span>
                <span className="text-tinte-700 tnum">
                  {formatiereCent(zeile.tarif.monatsbeitrag)} / Monat
                </span>
              </div>
              {geplant ? (
                <p className="mt-3 flex items-center gap-2 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
                  <Clock className="size-4 shrink-0" aria-hidden />
                  Dieser Tarif ist noch nicht aktiv. Er gilt ab{" "}
                  {formatiereDatum(zeile.gueltigAb)}.
                </p>
              ) : null}
              <dl className="mt-5 space-y-2 text-sm">
                <Zeile
                  label="Buchungslimit"
                  wert={formatiereLimit(zeile.tarif.buchungslimitMonat)}
                />
                <Zeile
                  label="Storno"
                  wert={
                    zeile.tarif.stornoFrei ? "kostenfrei" : "8,00 EUR Gebuehr"
                  }
                />
                <Zeile
                  label="Einzeltermine inklusive"
                  wert={`${zeile.tarif.einzeltermineInklusiveMonat} / Monat`}
                />
                <Zeile
                  label="Gueltig ab"
                  wert={formatiereDatum(zeile.gueltigAb)}
                />
              </dl>
            </>
          ) : (
            <p className="mt-3 text-sm text-tinte-500">
              Fuer dieses Mitglied gibt es weder eine gueltige noch eine
              geplante Mitgliedschaft.
            </p>
          )}
        </Card>

        {istAdmin ? (
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-tinte-900">Verwalten</h2>

          {!hatAktive ? (
            <p className="mt-4 rounded-xl bg-stein-200/60 px-4 py-3 text-sm text-tinte-700">
              {geplant
                ? `Tarifwechsel und Pause sind moeglich, sobald der Tarif ab ${formatiereDatum(
                    zeile?.gueltigAb ?? null,
                  )} aktiv ist.`
                : "Tarifwechsel und Pause sind erst mit einer aktiven Mitgliedschaft moeglich."}
            </p>
          ) : (
            <>
          <form action={tarifWechselnAction} className="mt-4 space-y-3">
            <input type="hidden" name="mitgliedNr" value={mitglied.mitgliedNr} />
            <label
              htmlFor="tarifId"
              className="block text-sm font-medium text-tinte-700"
            >
              Tarif wechseln
            </label>
            <select
              id="tarifId"
              name="tarifId"
              defaultValue={zeile?.tarifId ?? ""}
              className="w-full rounded-xl border border-stein-300 bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25"
            >
              {tarife.map((tarif) => (
                <option key={tarif.id} value={tarif.id}>
                  {tarif.name} - {formatiereCent(tarif.monatsbeitrag)}
                </option>
              ))}
            </select>
            <p className="text-xs text-tinte-500">
              Der Wechsel gilt ab heute, die bisherige Mitgliedschaft wird in der
              Historie geschlossen.
            </p>
            <Button type="submit" variant="secondary">
              <CalendarCheck className="size-4" aria-hidden />
              Tarif wechseln
            </Button>
          </form>

          <div className="my-6 border-t border-stein-200" />

          <form action={pauseUmschaltenAction}>
            <input type="hidden" name="mitgliedNr" value={mitglied.mitgliedNr} />
            <input
              type="hidden"
              name="pausieren"
              value={pausiert ? "false" : "true"}
            />
            <p className="mb-3 text-sm text-tinte-700">
              {pausiert
                ? "Die Mitgliedschaft ist pausiert. Waehrend der Pause ist nichts buchbar."
                : "Pausiere die Mitgliedschaft, um Buchungen voruebergehend zu sperren."}
            </p>
            <Button type="submit" variant="ghost">
              {pausiert ? (
                <>
                  <Play className="size-4" aria-hidden />
                  Mitgliedschaft fortsetzen
                </>
              ) : (
                <>
                  <Pause className="size-4" aria-hidden />
                  Mitgliedschaft pausieren
                </>
              )}
            </Button>
          </form>
            </>
            )}
          </Card>
        ) : null}
      </div>

      <h2 className="mb-4 mt-10 text-lg font-semibold text-tinte-900">
        Buchungen
      </h2>
      {buchungen.length === 0 ? (
        <Card className="p-6 sm:p-8">
          <p className="text-sm text-tinte-500">
            Dieses Mitglied hat noch keine Buchungen.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-stein-200 text-left text-xs uppercase tracking-wide text-tinte-500">
                <th className="px-5 py-3 font-medium">Kurs</th>
                <th className="px-5 py-3 font-medium">Termin</th>
                <th className="px-5 py-3 font-medium">Trainer</th>
                <th className="px-5 py-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {buchungen.map((buchung) => (
                <tr
                  key={buchung.id}
                  className="border-b border-stein-200/70 last:border-0 hover:bg-stein-100/60"
                >
                  <td className="px-5 py-4">
                    <Link
                      href={`/kursplan/${buchung.kurstermin.id}`}
                      className="font-medium text-tinte-900 underline-offset-4 hover:text-akzent-600 hover:underline"
                    >
                      {buchung.kurstermin.kurstyp.name}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-tinte-700 tnum">
                    {formatiereTag(buchung.kurstermin.beginn)},{" "}
                    {formatiereUhrzeit(buchung.kurstermin.beginn)}
                  </td>
                  <td className="px-5 py-4 text-tinte-500">
                    {buchung.kurstermin.trainer.name}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      {buchung.status === BUCHUNG_STATUS.WARTEND ? (
                        <Badge farbe="geplant">Warteliste</Badge>
                      ) : (
                        <Badge farbe="aktiv">gebucht</Badge>
                      )}
                      {buchung.status === BUCHUNG_STATUS.WARTEND &&
                      buchung.benachrichtigtAm &&
                      !benachrichtigungAbgelaufen(
                        buchung.benachrichtigtAm,
                        stichtag,
                      ) ? (
                        <form action={wartelisteBestaetigenAction}>
                          <input
                            type="hidden"
                            name="buchungId"
                            value={buchung.id}
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                          >
                            Platz bestaetigen
                          </Button>
                        </form>
                      ) : null}
                      <StornoKnopf
                        aktion={buchungStornierenAction}
                        buchungId={buchung.id}
                        gebuehrCent={ermittleStornoGebuehr({
                          status: istBuchungStatus(buchung.status)
                            ? buchung.status
                            : BUCHUNG_STATUS.STORNIERT,
                          tarifStornoFrei: zeile?.tarif.stornoFrei ?? false,
                          beginn: buchung.kurstermin.beginn,
                          jetzt: stichtag,
                        })}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <h2 className="mb-4 mt-10 text-lg font-semibold text-tinte-900">
        Verlauf
      </h2>
      <Card className="overflow-hidden">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-stein-200 text-left text-xs uppercase tracking-wide text-tinte-500">
              <th className="px-5 py-3 font-medium">Tarif</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 text-right font-medium">Gueltig ab</th>
              <th className="px-5 py-3 text-right font-medium">Gueltig bis</th>
            </tr>
          </thead>
          <tbody>
            {mitglied.mitgliedschaften.map((eintrag) => {
              const kuenftig = istKuenftig(eintrag, stichtag);
              return (
                <tr
                  key={eintrag.id}
                  className="border-b border-stein-200/70 last:border-0"
                >
                  <td className="px-5 py-4 font-medium text-tinte-900">
                    {eintrag.tarif.name}
                  </td>
                  <td className="px-5 py-4">
                    {kuenftig ? (
                      <Badge farbe="geplant">Nicht aktiv</Badge>
                    ) : (
                      <Badge
                        farbe={
                          eintrag.status === "pausiert" ? "pausiert" : "aktiv"
                        }
                      >
                        {eintrag.status}
                      </Badge>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right text-tinte-700 tnum">
                    {formatiereDatum(eintrag.gueltigAb)}
                  </td>
                  <td className="px-5 py-4 text-right text-tinte-700 tnum">
                    {eintrag.gueltigBis
                      ? formatiereDatum(eintrag.gueltigBis)
                      : "offen"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function Zeile({ label, wert }: { label: string; wert: string }) {
  return (
    <div className="flex items-center justify-between border-b border-stein-200/70 pb-2 last:border-0">
      <dt className="text-tinte-500">{label}</dt>
      <dd className="text-tinte-900 tnum">{wert}</dd>
    </div>
  );
}
