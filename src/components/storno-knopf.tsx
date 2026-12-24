"use client";

import { useActionState, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui";
import { formatiereCent } from "@/lib/format";
import type { BuchungFormularZustand } from "@/app/buchungen/actions";

type Aktion = (
  zustand: BuchungFormularZustand,
  formData: FormData,
) => Promise<BuchungFormularZustand>;

/**
 * Storniert eine Buchung. Vor dem Storno oeffnet ein Bestaetigungsfenster, das
 * die anfallende Stornogebuehr nennt; das Ergebnis erscheint in der Zeile (BR1).
 */
export function StornoKnopf({
  aktion,
  buchungId,
  gebuehrCent,
}: {
  aktion: Aktion;
  buchungId: number;
  gebuehrCent: number;
}) {
  const [zustand, formAction, laeuft] = useActionState(aktion, {});
  const [offen, setOffen] = useState(false);
  const gebuehrText = gebuehrCent > 0 ? formatiereCent(gebuehrCent) : null;
  const formId = `storno-${buchungId}`;

  useEffect(() => {
    if (!offen) return;
    const beiTaste = (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Escape") setOffen(false);
    };
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [offen]);

  return (
    <>
      <form
        id={formId}
        action={formAction}
        className="flex flex-col items-end gap-1.5"
        onSubmit={() => setOffen(false)}
      >
        <input type="hidden" name="buchungId" value={buchungId} />
        <Button
          type="button"
          variant="danger"
          className="px-3 py-1.5 text-xs"
          onClick={() => setOffen(true)}
          disabled={laeuft}
        >
          {laeuft ? "..." : "Stornieren"}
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

      {offen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-tinte-900/40 p-4"
          onClick={() => setOffen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${formId}-titel`}
            className="w-full max-w-md rounded-card border border-stein-200 bg-stein-50 p-6 shadow-card"
            onClick={(ereignis) => ereignis.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id={`${formId}-titel`}
                className="text-lg font-semibold text-tinte-900"
              >
                Buchung stornieren?
              </h2>
              <button
                type="button"
                onClick={() => setOffen(false)}
                aria-label="Fenster schliessen"
                className="rounded-full p-1 text-tinte-500 transition-colors hover:bg-stein-200 hover:text-tinte-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tinte-500"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <p className="mt-2 text-sm text-tinte-500">
              {gebuehrText
                ? `Die Absage kommt weniger als 2 Stunden vor Kursbeginn. Es faellt eine Stornogebuehr von ${gebuehrText} an.`
                : "Diese Buchung kann kostenfrei storniert werden."}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOffen(false)}
              >
                Abbrechen
              </Button>
              <Button
                type="submit"
                form={formId}
                variant="danger"
                disabled={laeuft}
              >
                {laeuft ? "Wird storniert..." : "Jetzt stornieren"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
