"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Video } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  KURS_DAUER_STANDARD_MINUTEN,
  KURS_DAUERN,
  KURS_FORMATE,
} from "@/lib/kurstermine";
import type { FormularZustand } from "@/app/kursplan/actions";

export type KurstypOption = { id: number; name: string };

export type TrainerOption = {
  id: number;
  name: string;
  /** Kurstypen, die dieser Trainer gibt (SPEC: Trainer n:m Kurstyp). */
  kurstypIds: number[];
  /** Dieselben Kurse als Namen, fuer die Anzeige. */
  kurse: string[];
};

export type KursterminStartwerte = {
  kurstypId: number | null;
  trainerId: number | null;
  datum: string;
  uhrzeit: string;
  raum: string;
  dauerMinuten: number | null;
  maxPlaetze: number | null;
  format: string;
};

type Aktion = (
  zustand: FormularZustand,
  formData: FormData,
) => Promise<FormularZustand>;

export function KursterminFormular({
  aktion,
  kurstypen,
  trainer,
  startwerte,
  absendenLabel,
  abbrechenHref,
}: {
  aktion: Aktion;
  kurstypen: KurstypOption[];
  trainer: TrainerOption[];
  startwerte: KursterminStartwerte;
  absendenLabel: string;
  abbrechenHref: string;
}) {
  const [zustand, formAction, laeuft] = useActionState(aktion, {});
  const [kurstypId, setKurstypId] = useState<number | null>(
    startwerte.kurstypId,
  );
  const [trainerId, setTrainerId] = useState<number | null>(
    startwerte.trainerId,
  );
  const [format, setFormat] = useState(startwerte.format);
  const felder = zustand.felder ?? {};
  const istLiveStream = format === "Live-Stream";

  // Nur Trainer anbieten, die diesen Kurs geben.
  const moeglicheTrainer = trainer.filter(
    (eintrag) => kurstypId !== null && eintrag.kurstypIds.includes(kurstypId),
  );
  const gewaehlterTrainer =
    moeglicheTrainer.find((eintrag) => eintrag.id === trainerId) ?? null;

  function waehleKurstyp(neu: number | null) {
    setKurstypId(neu);
    const erlaubt = trainer.filter(
      (eintrag) => neu !== null && eintrag.kurstypIds.includes(neu),
    );
    if (!erlaubt.some((eintrag) => eintrag.id === trainerId)) {
      setTrainerId(null);
    }
  }

  return (
    <Card className="max-w-2xl p-6 sm:p-8">
      <form action={formAction} className="space-y-6">
        {zustand.fehler ? (
          <p className="flex items-center gap-2 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
            <AlertCircle className="size-4 shrink-0" aria-hidden />
            {zustand.fehler}
          </p>
        ) : null}

        <AuswahlFeld
          label="Kurstyp"
          name="kurstypId"
          pflicht
          value={kurstypId ?? ""}
          fehler={felder.kurstypId}
          onChange={(event) =>
            waehleKurstyp(Number(event.target.value) || null)
          }
        >
          <option value="" disabled>
            Bitte waehlen
          </option>
          {kurstypen.map((kurstyp) => (
            <option key={kurstyp.id} value={kurstyp.id}>
              {kurstyp.name}
            </option>
          ))}
        </AuswahlFeld>

        <div>
          <AuswahlFeld
            label="Trainer"
            name="trainerId"
            pflicht
            value={trainerId ?? ""}
            disabled={kurstypId === null || moeglicheTrainer.length === 0}
            fehler={felder.trainerId}
            onChange={(event) =>
              setTrainerId(Number(event.target.value) || null)
            }
          >
            <option value="" disabled>
              {kurstypId === null ? "Erst Kurstyp waehlen" : "Bitte waehlen"}
            </option>
            {moeglicheTrainer.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.name}
              </option>
            ))}
          </AuswahlFeld>
          {kurstypId !== null && moeglicheTrainer.length === 0 ? (
            <p className="mt-3 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
              Fuer diesen Kurs ist noch kein Trainer hinterlegt.
            </p>
          ) : null}
          <TrainerInfo trainer={gewaehlterTrainer} />
        </div>

        <div>
          <div className="grid gap-6 sm:grid-cols-2">
            <Feld
              label="Datum"
              name="datum"
              type="date"
              pflicht
              defaultValue={startwerte.datum}
            />
            <Feld
              label="Beginn"
              name="uhrzeit"
              type="time"
              pflicht
              defaultValue={startwerte.uhrzeit}
            />
          </div>
          <FeldFehler text={felder.beginn} />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <AuswahlFeld
            label="Format"
            name="format"
            pflicht
            value={format}
            fehler={felder.format}
            onChange={(event) => setFormat(event.target.value)}
          >
            {KURS_FORMATE.map((eintrag) => (
              <option key={eintrag} value={eintrag}>
                {eintrag}
              </option>
            ))}
          </AuswahlFeld>
          <AuswahlFeld
            label="Dauer"
            name="dauerMinuten"
            pflicht
            defaultValue={
              startwerte.dauerMinuten ?? KURS_DAUER_STANDARD_MINUTEN
            }
            fehler={felder.dauerMinuten}
          >
            {KURS_DAUERN.map((dauer) => (
              <option key={dauer} value={dauer}>
                {dauer} Minuten
              </option>
            ))}
          </AuswahlFeld>
        </div>

        {istLiveStream ? (
          <p className="flex items-center gap-2 rounded-xl bg-stein-100 px-4 py-3 text-sm text-tinte-700">
            <Video className="size-4 shrink-0 text-akzent-600" aria-hidden />
            Online-Kurs: Es wird kein Raum belegt.
          </p>
        ) : (
          <Feld
            label="Raum"
            name="raum"
            pflicht
            placeholder="z. B. Studio 1"
            defaultValue={startwerte.raum}
            fehler={felder.raum}
          />
        )}

        <Feld
          label="Max. Plaetze"
          name="maxPlaetze"
          type="number"
          pflicht
          defaultValue={startwerte.maxPlaetze?.toString() ?? ""}
          fehler={felder.maxPlaetze}
        />

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" disabled={laeuft}>
            {laeuft ? "Wird gespeichert..." : absendenLabel}
          </Button>
          <Link href={abbrechenHref}>
            <Button type="button" variant="ghost">
              Abbrechen
            </Button>
          </Link>
        </div>
      </form>
    </Card>
  );
}

function TrainerInfo({ trainer }: { trainer: TrainerOption | null }) {
  return (
    <div className="mt-3 space-y-1 rounded-xl bg-stein-100 px-4 py-3 text-sm">
      {trainer ? (
        <p className="text-tinte-900">
          {trainer.kurse.length > 0
            ? `Gibt: ${trainer.kurse.join(", ")}`
            : "Noch keine Kurse hinterlegt"}
        </p>
      ) : null}
      <p className="text-tinte-500">
        Der Preis richtet sich nach dem Tarif des Mitglieds.
      </p>
    </div>
  );
}

function Feld({
  label,
  name,
  type = "text",
  pflicht = false,
  placeholder,
  defaultValue,
  fehler,
}: {
  label: string;
  name: string;
  type?: string;
  pflicht?: boolean;
  placeholder?: string;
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
        placeholder={placeholder}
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

function AuswahlFeld({
  label,
  name,
  pflicht = false,
  value,
  defaultValue,
  disabled = false,
  fehler,
  onChange,
  children,
}: {
  label: string;
  name: string;
  pflicht?: boolean;
  value?: string | number;
  defaultValue?: string | number;
  disabled?: boolean;
  fehler?: string;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-tinte-700"
      >
        {label} {pflicht ? <span className="text-akzent-600">*</span> : null}
      </label>
      <select
        id={name}
        name={name}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        onChange={onChange}
        className={cn(
          "w-full rounded-xl border bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25 disabled:cursor-not-allowed disabled:opacity-60",
          fehler ? "border-akzent-500" : "border-stein-300",
        )}
      >
        {children}
      </select>
      <FeldFehler text={fehler} />
    </div>
  );
}

function FeldFehler({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-1.5 text-xs text-akzent-700">{text}</p>;
}
