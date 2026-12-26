"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aktualisiereVideo, legeVideoAn, loescheVideo } from "@/lib/videos";
import { listeTarife } from "@/lib/mitglieder";
import { istVideoFreigabeTarif } from "@/lib/videoFreigabe";
import { erfordereAdmin } from "@/lib/sitzung";

export type FormularZustand = {
  fehler?: string;
  felder?: Record<string, string>;
};

type VideoEingabe = {
  titel: string;
  url: string;
  beschreibung: string | null;
  tarifIds: number[];
  felder: Record<string, string>;
};

/**
 * Liest und prueft die Formularfelder. Freigaben fuer Tarife, die immer oder
 * nie Videos sehen (Basic/Premium), werden verworfen - auch bei manipulierten
 * Requests (BR3: Basic keine, Premium alle).
 */
async function leseVideEingabe(formData: FormData): Promise<VideoEingabe> {
  const titel = String(formData.get("titel") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const beschreibung = String(formData.get("beschreibung") ?? "").trim();

  const erlaubteTarifIds = new Set(
    (await listeTarife())
      .filter((tarif) => istVideoFreigabeTarif(tarif.name))
      .map((tarif) => tarif.id),
  );
  const tarifIds = formData
    .getAll("tarifIds")
    .map((wert) => Number(wert))
    .filter((id) => erlaubteTarifIds.has(id));

  const felder: Record<string, string> = {};
  if (titel === "") felder.titel = "Bitte einen Titel angeben.";
  if (url === "") {
    felder.url = "Bitte einen Platzhalter-Link angeben (Demo).";
  } else if (!/^https?:\/\//i.test(url)) {
    felder.url = "Der Link muss mit http:// oder https:// beginnen.";
  }

  return {
    titel,
    url,
    beschreibung: beschreibung === "" ? null : beschreibung,
    tarifIds,
    felder,
  };
}

export async function videoAnlegenAction(
  _zustand: FormularZustand,
  formData: FormData,
): Promise<FormularZustand> {
  await erfordereAdmin();
  const eingabe = await leseVideEingabe(formData);
  if (Object.keys(eingabe.felder).length > 0) {
    return { fehler: "Bitte die markierten Felder pruefen.", felder: eingabe.felder };
  }

  const angelegt = await legeVideoAn({
    titel: eingabe.titel,
    url: eingabe.url,
    beschreibung: eingabe.beschreibung,
    tarifIds: eingabe.tarifIds,
  });

  revalidatePath("/videos");
  redirect(`/videos/${angelegt.id}`);
}

export async function videoAktualisierenAction(
  id: number,
  _zustand: FormularZustand,
  formData: FormData,
): Promise<FormularZustand> {
  await erfordereAdmin();
  if (!Number.isInteger(id) || id <= 0) {
    return { fehler: "Dieses Video gibt es nicht." };
  }
  const eingabe = await leseVideEingabe(formData);
  if (Object.keys(eingabe.felder).length > 0) {
    return { fehler: "Bitte die markierten Felder pruefen.", felder: eingabe.felder };
  }

  await aktualisiereVideo(id, {
    titel: eingabe.titel,
    url: eingabe.url,
    beschreibung: eingabe.beschreibung,
    tarifIds: eingabe.tarifIds,
  });

  revalidatePath("/videos");
  revalidatePath(`/videos/${id}`);
  redirect(`/videos/${id}`);
}

export async function videoLoeschenAction(formData: FormData) {
  await erfordereAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await loescheVideo(id);
  revalidatePath("/videos");
  redirect("/videos");
}