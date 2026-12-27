"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ermittleBuchungsMitglied } from "@/lib/buchung";
import { alsZeitpunkt } from "@/lib/kurstermine";
import { darfBuchungStornieren } from "@/lib/storno";
import {
  bucheEinzeltermin,
  ladeEinzeltermin,
  setzeBezahlstatus,
  storniereEinzeltermin,
  type BucheEinzelterminErgebnis,
} from "@/lib/einzeltermine";
import { leseSitzung } from "@/lib/sitzung";

export type EinzelterminFormularZustand = {
  fehler?: string;
  felder?: Record<string, string>;
  erfolg?: string;
};

function zahlOderNull(wert: FormDataEntryValue | null): number | null {
  if (typeof wert !== "string" || wert.trim() === "") return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) ? zahl : null;
}

/**
 * Bucht einen Einzeltermin. Ein Mitglied bucht nur fuer sich selbst, ein Admin
 * fuer die im Formular gewaehlte Person (serverseitige Rechtepruefung).
 */
export async function einzelterminAnlegenAction(
  _zustand: EinzelterminFormularZustand,
  formData: FormData,
): Promise<EinzelterminFormularZustand> {
  const sitzung = await leseSitzung();
  if (!sitzung) redirect("/");

  const trainerId = zahlOderNull(formData.get("trainerId"));
  const datum = String(formData.get("datum") ?? "").trim();
  const uhrzeit = String(formData.get("uhrzeit") ?? "").trim();

  const felder: Record<string, string> = {};
  if (trainerId === null || !Number.isInteger(trainerId) || trainerId <= 0) {
    felder.trainerId = "Bitte einen Trainer waehlen.";
  }
  const beginn = alsZeitpunkt(datum, uhrzeit);
  if (!beginn) {
    felder.beginn = "Bitte Datum und Uhrzeit angeben.";
  } else if (beginn.getTime() < Date.now()) {
    felder.beginn = "Der Termin liegt in der Vergangenheit.";
  }
  if (Object.keys(felder).length > 0) {
    return { fehler: "Bitte die markierten Felder pruefen.", felder };
  }

  const mitgliedNr = ermittleBuchungsMitglied(
    sitzung,
    String(formData.get("mitgliedNr") ?? ""),
  );
  if (!mitgliedNr) {
    return {
      fehler: "Bitte ein Mitglied waehlen.",
      felder: { mitgliedNr: "Bitte ein Mitglied waehlen." },
    };
  }

  let ergebnis: BucheEinzelterminErgebnis;
  try {
    ergebnis = await bucheEinzeltermin({
      mitgliedNr,
      trainerId: trainerId as number,
      beginn: beginn as Date,
    });
  } catch (fehler) {
    return {
      fehler:
        fehler instanceof Error
          ? fehler.message
          : "Die Buchung hat nicht geklappt.",
    };
  }
  if (ergebnis.art === "abgelehnt") {
    return { fehler: ergebnis.meldung };
  }

  revalidatePath("/einzeltermine");
  revalidatePath(`/mitglieder/${encodeURIComponent(mitgliedNr)}`);
  redirect("/einzeltermine");
}

/** Sagt einen Einzeltermin ab. Mitglieder nur eigene, Admins jede (PT, ohne Gebuehr). */
export async function einzelterminStornierenAction(
  _zustand: EinzelterminFormularZustand,
  formData: FormData,
): Promise<EinzelterminFormularZustand> {
  const sitzung = await leseSitzung();
  if (!sitzung) redirect("/");

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return { fehler: "Kein gueltiger Einzeltermin." };
  }

  const termin = await ladeEinzeltermin(id);
  if (!termin) {
    return { fehler: "Einzeltermin nicht gefunden." };
  }
  if (!darfBuchungStornieren(sitzung, termin.mitgliedNr)) {
    return { fehler: "Dieser Einzeltermin gehoert nicht zu dir." };
  }

  try {
    const ergebnis = await storniereEinzeltermin(id);
    if (ergebnis.art === "abgelehnt") {
      return { fehler: ergebnis.meldung };
    }
    revalidatePath("/einzeltermine");
    revalidatePath(`/mitglieder/${encodeURIComponent(termin.mitgliedNr)}`);
    return { erfolg: "Einzeltermin abgesagt." };
  } catch (fehler) {
    return {
      fehler:
        fehler instanceof Error
          ? fehler.message
          : "Die Absage hat nicht geklappt.",
    };
  }
}

/**
 * PT3: markiert einen Einzeltermin als bezahlt oder wieder offen. Der Admin
 * darf jeden Termin, ein Mitglied nur den eigenen (serverseitige Pruefung).
 */
export async function bezahlstatusAendernAction(
  formData: FormData,
): Promise<void> {
  const sitzung = await leseSitzung();
  if (!sitzung) redirect("/");

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;

  const termin = await ladeEinzeltermin(id);
  if (!termin) return;
  if (!darfBuchungStornieren(sitzung, termin.mitgliedNr)) return;

  const bezahlt = formData.get("bezahlt") === "true";
  await setzeBezahlstatus(id, bezahlt);
  revalidatePath("/einzeltermine");
}
