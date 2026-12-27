// Rollenauswahl und Zugriffsschutz - Teil von Feature F-003 (siehe
// docs/decisions.md). Ohne Passwort: die Rolle steht in einem Cookie, die
// Rechtepruefung passiert serverseitig (nicht nur durch Ausblenden von Buttons).

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  MITGLIED_COOKIE,
  ROLLE,
  ROLLE_COOKIE,
  type Rolle,
} from "./rollen";

export { MITGLIED_COOKIE, ROLLE, ROLLE_COOKIE };
export type { Rolle };

export type Sitzung =
  | { rolle: "admin" }
  | { rolle: "mitglied"; mitgliedNr: string };

/** Bereiche, fuer die die App Rechte kennt. */
export type Bereich =
  | "start"
  | "kursplan"
  | "eigenesProfil"
  | "mitglieder"
  | "kursplanBearbeiten"
  | "einzeltermine"
  | "einzeltermineBearbeiten"
  | "offeneBetraege"
  | "videos"
  | "videosBearbeiten";

/**
 * Darf diese Sitzung den Bereich sehen? Reine Funktion ohne Cookie, damit
 * jeder Fall testbar ist. "mitgliedNr" ist nur fuer "eigenesProfil" noetig.
 */
export function darfSehen(
  sitzung: Sitzung | null,
  bereich: Bereich,
  mitgliedNr?: string,
): boolean {
  // Start und Mitgliederauswahl sind ohne Anmeldung erreichbar.
  if (bereich === "start") return true;
  if (!sitzung) return false;
  if (sitzung.rolle === ROLLE.ADMIN) return true;

  // Mitglieder: nur Kursplan, Videos und die eigenen Daten.
  if (bereich === "kursplan") return true;
  if (bereich === "einzeltermine") return true;
  if (bereich === "offeneBetraege") return true;
  if (bereich === "videos") return true;
  if (bereich === "eigenesProfil") {
    return mitgliedNr !== undefined && sitzung.mitgliedNr === mitgliedNr;
  }
  return false;
}

/** Schreiben (anlegen/aendern/loeschen) duerfen nur Admins. */
export function darfSchreiben(sitzung: Sitzung | null): boolean {
  return sitzung?.rolle === ROLLE.ADMIN;
}

export async function leseSitzung(): Promise<Sitzung | null> {
  const speicher = await cookies();
  const rolle = speicher.get(ROLLE_COOKIE)?.value;
  if (rolle === ROLLE.ADMIN) {
    return { rolle: "admin" };
  }
  if (rolle === ROLLE.MITGLIED) {
    const mitgliedNr = speicher.get(MITGLIED_COOKIE)?.value;
    if (mitgliedNr) {
      return { rolle: "mitglied", mitgliedNr };
    }
  }
  return null;
}

/** Seite absichern: ohne Recht gibt es einen Redirect statt Inhalt. */
export async function erfordereBereich(
  bereich: Bereich,
  mitgliedNr?: string,
): Promise<Sitzung> {
  const sitzung = await leseSitzung();
  if (!darfSehen(sitzung, bereich, mitgliedNr)) {
    redirect(sitzung ? "/kursplan" : "/");
  }
  return sitzung as Sitzung;
}

/** Aktion absichern: ohne Admin-Recht wird abgebrochen (serverseitig). */
export async function erfordereAdmin(): Promise<Sitzung> {
  const sitzung = await leseSitzung();
  if (!darfSchreiben(sitzung)) {
    redirect(sitzung ? "/kursplan" : "/");
  }
  return sitzung as Sitzung;
}
