"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarPlus, Info } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { alsDateInput, formatiereCent } from "@/lib/format";
import type { EinzelterminFormularZustand } from "@/app/einzeltermine/actions";

type Aktion = (
  zustand: EinzelterminFormularZustand,
  formData: FormData,
) => Promise<EinzelterminFormularZustand>;

export type PtTrainerOption = {
  id: number;
  name: string;
  einzelterminPreis: number;
};

export type PtMitgliedOption = { mitgliedNr: string; name: string };

/**
 * Formular fuer einen Einzeltermin (Personal Training). Ein Mitglied waehlt nur
 * Trainer und Zeit; ein Admin zusaetzlich das Mitglied.
 */
export function EinzelterminFormular({
  aktion,
  trainer,
  mitglieder,
  alsAdmin,
}: {
  aktion: Aktion;
  trainer: PtTrainerOption[];
  mitglieder: PtMitgliedOption[];
  alsAdmin: boolean;
}) {
  const [zustand, formAction, laeuft] = useActionState(aktion, {});
  const [heute] = useState(() => alsDateInput(new Date()));
  const [trainerId, setTrainerId] = useState("");
  const felder = zustand.felder ?? {};
  const gewaehlt = trainer.find((eintrag) => String(eintrag.id) === trainerId);

  return (
    <Card className="max-w-2xl p-6 sm:p-8">
      <form action={formAction} className="space-y-6">
        {zustand.fehler ? (
          <p className="flex items-center gap-2 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
            <AlertCircle className="size-4 shrink-0" aria-hidden />
            {zustand.fehler}
          </p>
        ) : null}

        {alsAdmin ? (
          <div>
            <label
              htmlFor="mitgliedNr"
              className="mb-2 block text-sm font-medium text-tinte-700"
            >
              Mitglied <span className="text-akzent-600">*</span>
            </label>
            <select
              id="mitgliedNr"
              name="mitgliedNr"
              required
              defaultValue=""
              className={cn(
                "w-full rounded-xl border bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25",
                felder.mitgliedNr ? "border-akzent-500" : "border-stein-300",
              )}
            >
              <option value="" disabled>
                Bitte waehlen
              </option>
              {mitglieder.map((mitglied) => (
                <option key={mitglied.mitgliedNr} value={mitglied.mitgliedNr}>
                  {mitglied.name} ({mitglied.mitgliedNr})
                </option>
              ))}
            </select>
            <FeldFehler text={felder.mitgliedNr} />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="trainerId"
            className="mb-2 block text-sm font-medium text-tinte-700"
          >
            Trainer <span className="text-akzent-600">*</span>
          </label>
          <select
            id="trainerId"
            name="trainerId"
            required
            value={trainerId}
            onChange={(ereignis) => setTrainerId(ereignis.target.value)}
            className={cn(
              "w-full rounded-xl border bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25",
              felder.trainerId ? "border-akzent-500" : "border-stein-300",
            )}
          >
            <option value="" disabled>
              Bitte waehlen
            </option>
            {trainer.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.name} - {formatiereCent(eintrag.einzelterminPreis)} / Std.
              </option>
            ))}
          </select>
          <FeldFehler text={felder.trainerId} />
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-stein-100 px-4 py-3 text-sm text-tinte-700">
          <Info className="mt-0.5 size-4 shrink-0 text-akzent-600" aria-hidden />
          <span>
            {gewaehlt
              ? `${gewaehlt.name} kostet ${formatiereCent(gewaehlt.einzelterminPreis)} pro Stunde.`
              : "Der Preis haengt am Trainer."}{" "}
            Im Premium-Tarif ist der erste Einzeltermin im Monat inklusive, jeder
            weitere kostet den Trainerpreis.
          </span>
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Feld
            label="Datum"
            name="datum"
            type="date"
            pflicht
            defaultValue={heute}
            fehler={felder.beginn}
          />
          <Feld
            label="Uhrzeit"
            name="uhrzeit"
            type="time"
            pflicht
            defaultValue="18:00"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" disabled={laeuft}>
            <CalendarPlus className="size-4" aria-hidden />
            {laeuft ? "Wird gebucht..." : "Einzeltermin buchen"}
          </Button>
          <Link href="/einzeltermine">
            <Button type="button" variant="ghost">
              Abbrechen
            </Button>
          </Link>
        </div>
      </form>
    </Card>
  );
}

function Feld({
  label,
  name,
  type = "text",
  pflicht = false,
  defaultValue,
  fehler,
}: {
  label: string;
  name: string;
  type?: string;
  pflicht?: boolean;
  defaultValue?: string;
  fehler?: string;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-tinte-700"
      >
        {label} {pflicht ? <span className="text-akzent-600">*</span> : null}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        className={cn(
          "w-full rounded-xl border bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition placeholder:text-tinte-300 focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25",
          fehler ? "border-akzent-500" : "border-stein-300",
        )}
      />
      <FeldFehler text={fehler} />
    </div>
  );
}

function FeldFehler({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-1.5 text-xs text-akzent-700">{text}</p>;
}
