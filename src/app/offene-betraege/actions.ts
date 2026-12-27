"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  begleicheOffeneBetraege,
  ladeEinzeltermin,
  setzeBezahlstatus,
} from "@/lib/einzeltermine";
import { darfBezahlen } from "@/lib/offeneBetraege";
import { leseSitzung } from "@/lib/sitzung";

/** Nach jeder Aenderung alles aktualisieren, was offene Betraege zeigt. */
function revalidiere(mitgliedNr: string) {
  revalidatePath("/offene-betraege");
  revalidatePath("/einzeltermine");
  revalidatePath(`/mitglieder/${encodeURIComponent(mitgliedNr)}`);
}

/**
 * PT3/F-008: markiert einen Einzeltermin als bezahlt oder wieder offen. Nur das
 * Mitglied selbst darf seinen Betrag begleichen; der Admin sieht nur zu
 * (serverseitige Pruefung).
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
  if (!darfBezahlen(sitzung, termin.mitgliedNr)) return;

  const bezahlt = formData.get("bezahlt") === "true";
  await setzeBezahlstatus(id, bezahlt);
  revalidiere(termin.mitgliedNr);
}

/**
 * F-008: begleicht alle offenen Betraege eines Mitglieds auf einmal. Nur das
 * Mitglied selbst (serverseitige Pruefung).
 */
export async function alleBezahlenAction(formData: FormData): Promise<void> {
  const sitzung = await leseSitzung();
  if (!sitzung) redirect("/");

  const mitgliedNr = String(formData.get("mitgliedNr") ?? "").trim();
  if (!mitgliedNr) return;
  if (!darfBezahlen(sitzung, mitgliedNr)) return;

  await begleicheOffeneBetraege(mitgliedNr);
  revalidiere(mitgliedNr);
}
