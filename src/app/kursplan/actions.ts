"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatiereUhrzeit } from "@/lib/format";
import {
  findeKonflikte,
  pruefeKurstermin,
  type Konflikt,
  type KursterminEingabe,
} from "@/lib/kurstermine";
import { findeTrainerUeberschneidung } from "@/lib/einzeltermin";
import { ladeTrainerEinzeltermineImFenster } from "@/lib/einzeltermine";
import {
  aktualisiereKurstermin,
  ladeKonfliktKandidaten,
  ladeQualifikationsSchluessel,
  legeKursterminAn,
  loescheKurstermin,
  type KursterminDaten,
} from "@/lib/kursplan";
import { nachruecken, zaehleAktiveBuchungen } from "@/lib/buchungen";
import { erfordereAdmin } from "@/lib/sitzung";

export type FormularZustand = {
  fehler?: string;
  felder?: Record<string, string>;
};

function zahlOderNull(wert: FormDataEntryValue | null): number | null {
  if (typeof wert !== "string" || wert.trim() === "") return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) ? zahl : null;
}

function leseEingabe(formData: FormData) {
  return {
    kurstypId: zahlOderNull(formData.get("kurstypId")),
    trainerId: zahlOderNull(formData.get("trainerId")),
    datum: String(formData.get("datum") ?? "").trim(),
    uhrzeit: String(formData.get("uhrzeit") ?? "").trim(),
    raum: String(formData.get("raum") ?? "").trim(),
    dauerMinuten: zahlOderNull(formData.get("dauerMinuten")),
    maxPlaetze: zahlOderNull(formData.get("maxPlaetze")),
    format: String(formData.get("format") ?? "").trim(),
  };
}

function konfliktFelder(
  konflikte: Konflikt<{
    kurstyp: { name: string };
    trainer: { name: string };
    beginn: Date;
  }>[],
): Record<string, string> | null {
  if (konflikte.length === 0) return null;
  const felder: Record<string, string> = {};
  for (const konflikt of konflikte) {
    const kurs = `${konflikt.termin.kurstyp.name} um ${formatiereUhrzeit(
      konflikt.termin.beginn,
    )}`;
    if (konflikt.art === "raum") {
      felder.raum = `Der Raum ist zu dieser Zeit schon belegt (${kurs}).`;
    } else {
      felder.trainerId = `${konflikt.termin.trainer.name} hat zu dieser Zeit schon einen Kurs (${kurs}).`;
    }
  }
  return felder;
}

type Vorbereitung =
  | { ok: true; daten: KursterminDaten }
  | { ok: false; zustand: FormularZustand };

/** Prueft Felder, Trainer-Qualifikation und Doppelbelegungen. */
async function bereiteVor(
  eingabe: KursterminEingabe,
  ausserId?: number,
): Promise<Vorbereitung> {
  const qualifikationen = await ladeQualifikationsSchluessel();
  const pruefung = pruefeKurstermin(eingabe, { qualifikationen });
  if (!pruefung.ok) {
    return {
      ok: false,
      zustand: { fehler: pruefung.fehler, felder: pruefung.felder },
    };
  }

  const konflikte = findeKonflikte(
    {
      beginn: pruefung.beginn,
      dauerMinuten: pruefung.dauerMinuten,
      raum: pruefung.raum,
      trainerId: eingabe.trainerId as number,
      ausserId,
    },
    await ladeKonfliktKandidaten(pruefung.beginn, ausserId),
  );
  const felder = konfliktFelder(konflikte);
  if (felder) {
    return {
      ok: false,
      zustand: {
        fehler: "Raum oder Trainer ist zu dieser Zeit schon belegt.",
        felder,
      },
    };
  }

  // Der Trainer darf zu dieser Zeit auch keinen Einzeltermin haben (F-007).
  const ptKonflikt = findeTrainerUeberschneidung(
    {
      beginn: pruefung.beginn,
      dauerMinuten: pruefung.dauerMinuten,
      trainerId: eingabe.trainerId as number,
    },
    await ladeTrainerEinzeltermineImFenster(
      eingabe.trainerId as number,
      pruefung.beginn,
    ),
  );
  if (ptKonflikt) {
    return {
      ok: false,
      zustand: {
        fehler: "Der Trainer ist zu dieser Zeit schon verplant.",
        felder: {
          trainerId: `Dieser Trainer hat um ${formatiereUhrzeit(ptKonflikt.beginn)} einen Einzeltermin.`,
        },
      },
    };
  }

  return {
    ok: true,
    daten: {
      kurstypId: eingabe.kurstypId as number,
      trainerId: eingabe.trainerId as number,
      beginn: pruefung.beginn,
      dauerMinuten: pruefung.dauerMinuten,
      raum: pruefung.raum,
      maxPlaetze: eingabe.maxPlaetze as number,
      format: eingabe.format,
    },
  };
}

export async function kursterminAnlegenAction(
  _zustand: FormularZustand,
  formData: FormData,
): Promise<FormularZustand> {
  await erfordereAdmin();
  const vorbereitung = await bereiteVor(leseEingabe(formData));
  if (!vorbereitung.ok) return vorbereitung.zustand;

  const angelegt = await legeKursterminAn(vorbereitung.daten);

  revalidatePath("/kursplan");
  redirect(`/kursplan/${angelegt.id}`);
}

export async function kursterminAktualisierenAction(
  id: number,
  _zustand: FormularZustand,
  formData: FormData,
): Promise<FormularZustand> {
  await erfordereAdmin();
  const vorbereitung = await bereiteVor(leseEingabe(formData), id);
  if (!vorbereitung.ok) return vorbereitung.zustand;

  await aktualisiereKurstermin(id, vorbereitung.daten);

  // Wurden Plaetze erhoeht, rueckt die Warteliste automatisch nach (BR4).
  await nachruecken(id);

  revalidatePath("/kursplan");
  revalidatePath(`/kursplan/${id}`);
  redirect(`/kursplan/${id}`);
}

export async function kursterminLoeschenAction(formData: FormData) {
  await erfordereAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  // Termine mit Buchungen bleiben erhalten (BR4): erst stornieren, dann loeschen.
  if ((await zaehleAktiveBuchungen(id)) > 0) {
    revalidatePath(`/kursplan/${id}`);
    redirect(`/kursplan/${id}`);
  }
  await loescheKurstermin(id);
  revalidatePath("/kursplan");
  redirect("/kursplan");
}
