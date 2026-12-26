// BR3 (SPEC.md): Videos sehen nur Tarife, fuer die das Video freigegeben ist.
// Basic keine, Plus die Mehrheit, Premium alle. Reine Funktionen ohne
// Datenbank, damit jeder Fall testbar ist (siehe videoFreigabe.test.ts).
//
// Wichtig: "Basic keine" und "Premium alle" sind feste Regeln. Basic ist immer
// gesperrt, Premium sieht immer alle Videos - unabhaengig von Freigabezeilen.
// Nur fuer Plus ist die Freigabe eine echte Wahl.

import {
  MITGLIEDSCHAFT_STATUS,
  type MitgliedschaftsAnzeige,
  type MitgliedschaftsZeile,
} from "./mitgliedschaft";

/** Ein Video in der Form, die die Regeln brauchen (Freigaben je Tarif). */
export type VideoMitFreigaben = {
  freigaben: { tarifId: number }[];
};

/** Der Tarif, in dessen Namen die Freigabe geprueft wird. */
export type TarifKennung = { id: number; name: string };

/** Tarif ohne jeden Video-Zugang (BR3: Basic keine). Gilt fest. */
export const TARIF_OHNE_VIDEOS = "Basic";

/** Tarif, der immer alle Videos sieht (BR3: Premium alle). Gilt fest. */
export const TARIF_ALLE_VIDEOS = "Premium";

/** Darf dieser Tarif grundsaetzlich Videos sehen? Basic nie. */
export function darfTarifVideosSehen(tarifName: string): boolean {
  return tarifName !== TARIF_OHNE_VIDEOS;
}

/** Sieht dieser Tarif automatisch alle Videos? Premium ja. */
export function siehtAlleVideos(tarifName: string): boolean {
  return tarifName === TARIF_ALLE_VIDEOS;
}

/**
 * Ist die Freigabe fuer diesen Tarif eine echte Wahl? Nicht bei Basic (nie) und
 * Premium (immer alle) - nur z. B. bei Plus.
 */
export function istVideoFreigabeTarif(tarifName: string): boolean {
  return darfTarifVideosSehen(tarifName) && !siehtAlleVideos(tarifName);
}

/**
 * Ist das Video fuer diesen Tarif freigegeben?
 * - Basic: immer gesperrt, selbst wenn eine Freigabezeile existieren sollte.
 * - Premium: immer sichtbar (BR3: Premium alle).
 * - alle anderen (z. B. Plus): nur mit passender Freigabezeile.
 */
export function istVideoFreigegeben(
  video: VideoMitFreigaben,
  tarif: TarifKennung,
): boolean {
  if (!darfTarifVideosSehen(tarif.name)) return false;
  if (siehtAlleVideos(tarif.name)) return true;
  return video.freigaben.some((freigabe) => freigabe.tarifId === tarif.id);
}

/** Nur die Videos, die dieser Tarif sehen darf (Reihenfolge bleibt erhalten). */
export function filtereVideosFuerTarif<T extends VideoMitFreigaben>(
  videos: T[],
  tarif: TarifKennung,
): T[] {
  return videos.filter((video) => istVideoFreigegeben(video, tarif));
}

/**
 * Namen der Tarife, die das Video sehen (fuer die Admin-Anzeige). Basic nie,
 * Premium immer, andere per Freigabe.
 */
export function sichtbareTarife<T extends TarifKennung>(
  video: VideoMitFreigaben,
  tarife: T[],
): T[] {
  return tarife.filter((tarif) => istVideoFreigegeben(video, tarif));
}

/**
 * Welchen Tarif darf dieses Mitglied fuer Videos nutzen? Nur mit aktiver, nicht
 * pausierter Mitgliedschaft (SPEC-Annahme, analog zu "pausiert: nichts
 * buchbar"). Ohne aktiven Tarif gibt es keine Videos.
 */
export function videoZugriff<
  T extends MitgliedschaftsZeile & { tarif: { name: string } },
>(
  anzeige: MitgliedschaftsAnzeige<T>,
): { tarifId: number; tarifName: string } | null {
  if (anzeige.art !== "aktiv") return null;
  if (anzeige.zeile.status !== MITGLIEDSCHAFT_STATUS.AKTIV) return null;
  return { tarifId: anzeige.zeile.tarifId, tarifName: anzeige.zeile.tarif.name };
}