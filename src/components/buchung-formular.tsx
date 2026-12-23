"use client";

import { useActionState } from "react";
import { AlertCircle, CalendarPlus, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { BuchungFormularZustand } from "@/app/buchungen/actions";

type Aktion = (
  zustand: BuchungFormularZustand,
  formData: FormData,
) => Promise<BuchungFormularZustand>;

export function BuchungFormular({
  aktion,
  kursterminId,
  mitglieder,
  voll,
}: {
  aktion: Aktion;
  kursterminId: number;
  mitglieder: { mitgliedNr: string; name: string }[];
  voll: boolean;
}) {
  const [zustand, formAction, laeuft] = useActionState(aktion, {});

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="kursterminId" value={kursterminId} />

      {zustand.fehler ? (
        <p className="flex items-center gap-2 rounded-xl bg-akzent-50 px-4 py-3 text-sm text-akzent-700">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {zustand.fehler}
        </p>
      ) : null}
      {zustand.erfolg ? (
        <p className="flex items-center gap-2 rounded-xl bg-aktiv-50 px-4 py-3 text-sm text-aktiv-700">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          {zustand.erfolg}
        </p>
      ) : null}

      <div>
        <label
          htmlFor="buchung-mitglied"
          className="mb-2 block text-sm font-medium text-tinte-700"
        >
          Mitglied <span className="text-akzent-600">*</span>
        </label>
        <select
          id="buchung-mitglied"
          name="mitgliedNr"
          required
          defaultValue=""
          className={cn(
            "w-full rounded-xl border border-stein-300 bg-stein-50 px-4 py-2.5 text-sm text-tinte-900 outline-none transition focus:border-akzent-500 focus:ring-2 focus:ring-akzent-500/25",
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
      </div>

      <Button type="submit" disabled={laeuft}>
        <CalendarPlus className="size-4" aria-hidden />
        {laeuft
          ? "Wird gebucht..."
          : voll
            ? "Auf die Warteliste setzen"
            : "Platz buchen"}
      </Button>
    </form>
  );
}
