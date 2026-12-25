"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ermittleBuchungsMitglied } from "@/lib/buchung";
import {
  bestatigeWarteliste,
  bucheKurs,
  erfasseBesuch,
  erfasseNoShow,
  ladeBuchung,
  nachruecken,
  storniereBuchung,
} from "@/lib/buchungen";
import { formatiereCent } from "@/lib/format";
import { darfBuchungStornieren } from "@/lib/storno";
import { erfordereAdmin, leseSitzung } from "@/lib/sitzung";

export type BuchungFormularZustand = {
  fehler?: string;
  erfolg?: string;
};

export async function buchungAnlegenAction(
  _zustand: BuchungFormularZustand,
  formData: FormData,
): Promise<BuchungFormularZustand> {
  const kursterminId = Number(formData.get("kursterminId"));
  if (!Number.isInteger(kursterminId) || kursterminId <= 0) {
    return { fehler: "Kein gueltiger Kurstermin." };
  }

  const sitzung = await leseSitzung();
  if (!sitzung) {
    redirect("/");
  }
  // Mitglieder buchen immer nur fuer sich selbst (Formularfeld wird ignoriert).
  const mitgliedNr = ermittleBuchungsMitglied(
    sitzung,
    String(formData.get("mitgliedNr") ?? ""),
  );
  if (!mitgliedNr) {
    return { fehler: "Bitte ein Mitglied waehlen." };
  }

  try {
    const ergebnis = await bucheKurs({ mitgliedNr, kursterminId });
    if (ergebnis.art === "abgelehnt") {
      return { fehler: ergebnis.meldung };
    }

    revalidatePath(`/kursplan/${kursterminId}`);
    revalidatePath("/kursplan");
    revalidatePath(`/mitglieder/${encodeURIComponent(mitgliedNr)}`);

    return {
      erfolg:
        ergebnis.art === "gebucht"
          ? "Platz gebucht."
          : `Kurs ist voll. Auf Warteliste Platz ${ergebnis.position}.`,
    };
  } catch (fehler) {
    return {
      fehler:
        fehler instanceof Error
          ? fehler.message
          : "Die Buchung hat nicht geklappt.",
    };
  }
}

/**
 * BR4: Ein benachrichtigter Wartender bestaetigt seinen Platz. Ein Mitglied darf
 * nur die eigene Buchung bestaetigen, ein Admin jede. Danach wird die Warteliste
 * nachgerueckt, falls die Frist inzwischen abgelaufen war.
 */
export async function wartelisteBestaetigenAction(
  formData: FormData,
): Promise<void> {
  const sitzung = await leseSitzung();
  if (!sitzung) {
    redirect("/");
  }

  const buchungId = Number(formData.get("buchungId"));
  if (!Number.isInteger(buchungId) || buchungId <= 0) return;

  const buchung = await ladeBuchung(buchungId);
  if (!buchung) return;

  if (
    sitzung.rolle === "mitglied" &&
    buchung.mitgliedNr !== sitzung.mitgliedNr
  ) {
    redirect("/kursplan");
  }

  await bestatigeWarteliste(buchungId);
  await nachruecken(buchung.kursterminId);

  revalidatePath(`/kursplan/${buchung.kursterminId}`);
  revalidatePath("/kursplan");
  revalidatePath(`/mitglieder/${encodeURIComponent(buchung.mitgliedNr)}`);
}

/** BR4: Warteliste manuell nachruecken (abgelaufene Fristen, freie Plaetze). */
export async function wartelisteNachrueckenAction(
  formData: FormData,
): Promise<void> {
  await erfordereAdmin();
  const kursterminId = Number(formData.get("kursterminId"));
  if (!Number.isInteger(kursterminId) || kursterminId <= 0) return;

  await nachruecken(kursterminId);
  revalidatePath(`/kursplan/${kursterminId}`);
  revalidatePath("/kursplan");
}

/**
 * BR1: Storniert eine Buchung. Ein Mitglied darf nur die eigene Buchung
 * stornieren, ein Admin jede. Die Stornogebuehr wird serverseitig berechnet.
 */
export async function buchungStornierenAction(
  _zustand: BuchungFormularZustand,
  formData: FormData,
): Promise<BuchungFormularZustand> {
  const sitzung = await leseSitzung();
  if (!sitzung) {
    redirect("/");
  }

  const buchungId = Number(formData.get("buchungId"));
  if (!Number.isInteger(buchungId) || buchungId <= 0) {
    return { fehler: "Keine gueltige Buchung." };
  }

  const buchung = await ladeBuchung(buchungId);
  if (!buchung) {
    return { fehler: "Buchung nicht gefunden." };
  }
  if (!darfBuchungStornieren(sitzung, buchung.mitgliedNr)) {
    return { fehler: "Diese Buchung gehoert nicht zu dir." };
  }

  try {
    const ergebnis = await storniereBuchung(buchungId);
    if (ergebnis.art === "abgelehnt") {
      return { fehler: ergebnis.meldung };
    }

    revalidatePath(`/kursplan/${buchung.kursterminId}`);
    revalidatePath("/kursplan");
    revalidatePath(`/mitglieder/${encodeURIComponent(buchung.mitgliedNr)}`);

    return {
      erfolg:
        ergebnis.gebuehr > 0
          ? `Storniert. Stornogebuehr ${formatiereCent(ergebnis.gebuehr)}.`
          : "Storniert, kostenfrei.",
    };
  } catch (fehler) {
    return {
      fehler:
        fehler instanceof Error
          ? fehler.message
          : "Die Stornierung hat nicht geklappt.",
    };
  }
}

/**
 * BR5: Erfasst, dass ein Mitglied nicht erschienen ist. Nur Admins; bei drei
 * No-Shows in Folge sperrt der Datensatz das Mitglied fuer zwei Wochen.
 */
export async function noShowErfassenAction(formData: FormData): Promise<void> {
  await erfordereAdmin();
  const buchungId = Number(formData.get("buchungId"));
  if (!Number.isInteger(buchungId) || buchungId <= 0) return;

  const buchung = await ladeBuchung(buchungId);
  if (!buchung) return;

  await erfasseNoShow(buchungId);
  revalidatePath(`/kursplan/${buchung.kursterminId}`);
  revalidatePath(`/mitglieder/${encodeURIComponent(buchung.mitgliedNr)}`);
  revalidatePath("/mitglieder");
}

/** BR5: Erfasst einen Besuch (setzt den No-Show-Zaehler zurueck). Nur Admins. */
export async function besuchErfassenAction(formData: FormData): Promise<void> {
  await erfordereAdmin();
  const buchungId = Number(formData.get("buchungId"));
  if (!Number.isInteger(buchungId) || buchungId <= 0) return;

  const buchung = await ladeBuchung(buchungId);
  if (!buchung) return;

  await erfasseBesuch(buchungId);
  revalidatePath(`/kursplan/${buchung.kursterminId}`);
  revalidatePath(`/mitglieder/${encodeURIComponent(buchung.mitgliedNr)}`);
  revalidatePath("/mitglieder");
}
