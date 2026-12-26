"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, Info } from "lucide-react";
import { type FormularZustand } from "@/app/videos/actions";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/cn";

type TarifOption = { id: number; name: string };

export type VideoStartwerte = {
  titel: string;
  url: string;
  beschreibung: string;
  tarifIds: number[];
};

type Aktion = (
  zustand: FormularZustand,
  formData: FormData,
) => Promise<FormularZustand>;

export function VideoFormular({
  aktion,
  tarife,
  startwerte,
  absendenLabel,
  abbrechenHref,
}: {
  aktion: Aktion;
  tarife: TarifOption[];
  startwerte: VideoStartwerte;
  absendenLabel: string;
  abbrechenHref: string;
}) {
  const [zustand, formAction, laeuft] = useActionState(aktion, {});
  const felder = zustand.felder ?? {};

  return (
    <Card className="max-w-2xl p-6 sm:p-8">
      <form action={formAction} className="space-y-6">
        {zustand.fehler ? (
          <p className="flex items-center gap-2 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
            <AlertCircle className="size-4 shrink-0" aria-hidden />
            {zustand.fehler}
          </p>
        ) : null}

        <Feld
          label="Titel"
          name="titel"
          pflicht
          placeholder="z. B. Morgen-Yoga"
          defaultValue={startwerte.titel}
          fehler={felder.titel}
        />

        <div>
          <Feld
            label="Link"
            name="url"
            pflicht
            placeholder="https://example.com/videos/..."
            defaultValue={startwerte.url}
            fehler={felder.url}
          />
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-stein-100 px-4 py-3 text-xs text-tinte-500">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Demo: Es wird kein echtes Video hinterlegt. Trage einen
            Platzhalter-Link ein (z. B. https://example.com/videos/yoga-1).
          </p>
        </div>

        <div>
          <label
            htmlFor="beschreibung"
            className="mb-2 block text-sm font-medium text-tinte-700"
          >
            Beschreibung
          </label>
          <textarea
            id="beschreibung"
            name="beschreibung"
            rows={3}
            defaultValue={startwerte.beschreibung}
            placeholder="Kurze Beschreibung des Videos (optional)."
            className={cn(
              "w-full rounded-xl border bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition placeholder:text-tinte-300 focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25",
              felder.beschreibung ? "border-akzent-500" : "border-stein-300",
            )}
          />
          <FeldFehler text={felder.beschreibung} />
        </div>

        <fieldset>
          <legend className="mb-2 block text-sm font-medium text-tinte-700">
            Freigabe fuer Tarife
          </legend>
          <div className="space-y-2 rounded-xl border border-stein-300 bg-stein-50 p-4">
            {tarife.map((tarif) => (
              <label
                key={tarif.id}
                className="flex items-center gap-3 text-sm text-tinte-900"
              >
                <input
                  type="checkbox"
                  name="tarifIds"
                  value={tarif.id}
                  defaultChecked={startwerte.tarifIds.includes(tarif.id)}
                  className="size-4 rounded border-stein-400 text-akzent-500 focus:ring-2 focus:ring-akzent-500/25"
                />
                {tarif.name}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-tinte-500">
            Premium sieht alle Videos automatisch, Basic keine. Hier waehlst du,
            ob auch Plus das Video sieht. Ohne Auswahl sehen nur
            Premium-Mitglieder das Video.
          </p>
        </fieldset>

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

function FeldFehler({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-1.5 text-xs text-akzent-700">{text}</p>;
}