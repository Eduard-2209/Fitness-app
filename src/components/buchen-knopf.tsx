"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui";
import type { BuchungFormularZustand } from "@/app/buchungen/actions";

type Aktion = (
  zustand: BuchungFormularZustand,
  formData: FormData,
) => Promise<BuchungFormularZustand>;

/** Bucht einen Kurs in einer Kursplan-Zeile und zeigt das Ergebnis direkt an. */
export function BuchenKnopf({
  aktion,
  kursterminId,
  voll,
}: {
  aktion: Aktion;
  kursterminId: number;
  voll: boolean;
}) {
  const [zustand, formAction, laeuft] = useActionState(aktion, {});

  return (
    <form action={formAction} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="kursterminId" value={kursterminId} />
      <Button
        type="submit"
        variant={voll ? "secondary" : "primary"}
        className="px-3 py-1.5 text-xs"
        disabled={laeuft}
      >
        {laeuft ? "..." : voll ? "Auf die Warteliste" : "Platz buchen"}
      </Button>
      {zustand.fehler ? (
        <span className="flex max-w-[18rem] items-start gap-1.5 text-right text-xs text-akzent-700">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {zustand.fehler}
        </span>
      ) : null}
      {zustand.erfolg ? (
        <span className="flex max-w-[18rem] items-start gap-1.5 text-right text-xs text-aktiv-700">
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {zustand.erfolg}
        </span>
      ) : null}
    </form>
  );
}
