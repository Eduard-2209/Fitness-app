// Zugriffsschutz vor dem Rendern (ergaenzt die Guards in den Seiten/Actions).
// Ohne Admin- oder Mitglieds-Cookie gibt es keinen Zugriff auf die App-Bereiche.

import { NextResponse, type NextRequest } from "next/server";
import { MITGLIED_COOKIE, ROLLE, ROLLE_COOKIE } from "@/lib/rollen";

export function proxy(request: NextRequest) {
  const pfad = request.nextUrl.pathname;
  const p = pfad.length > 1 ? pfad.replace(/\/+$/, "") : pfad;

  const rolle = request.cookies.get(ROLLE_COOKIE)?.value;
  const mitgliedNr = request.cookies.get(MITGLIED_COOKIE)?.value;
  const istAdmin = rolle === ROLLE.ADMIN;
  const istMitglied = rolle === ROLLE.MITGLIED && Boolean(mitgliedNr);

  const weiter = (ziel: string) =>
    NextResponse.redirect(new URL(ziel, request.url));
  // Ohne Recht: Mitglieder zurueck zum Kursplan, alle anderen zur Startseite.
  const abweisen = () => weiter(istMitglied ? "/kursplan" : "/");

  // Mitgliederverwaltung: nur Admin (das eigene Profil ausgenommen).
  if (p === "/mitglieder" || p === "/mitglieder/neu") {
    if (!istAdmin) return abweisen();
  } else if (p.startsWith("/mitglieder/")) {
    const nummer = decodeURIComponent(p.slice("/mitglieder/".length));
    if (!istAdmin && !(istMitglied && nummer === mitgliedNr)) {
      return abweisen();
    }
  }

  // Kurstermine anlegen/bearbeiten: nur Admin.
  if (p.startsWith("/kursplan/")) {
    if (!istAdmin) return abweisen();
  } else if (p === "/kursplan") {
    // Kursplan ansehen: nur mit Sitzung.
    if (!istAdmin && !istMitglied) return weiter("/");
  }

  // Videos: anlegen/loeschen nur Admin, ansehen mit Sitzung.
  if (p === "/videos/neu" || p.endsWith("/bearbeiten")) {
    if (!istAdmin) return abweisen();
  } else if (p.startsWith("/videos/")) {
    if (!istAdmin && !istMitglied) return weiter("/");
  } else if (p === "/videos") {
    if (!istAdmin && !istMitglied) return weiter("/");
  }

  // Personal Training: ansehen und buchen nur mit Sitzung.
  if (p.startsWith("/einzeltermine")) {
    if (!istAdmin && !istMitglied) return weiter("/");
  }

  // Offene Betraege: ansehen und begleichen nur mit Sitzung.
  if (p === "/offene-betraege") {
    if (!istAdmin && !istMitglied) return weiter("/");
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/mitglieder/:path*",
    "/kursplan/:path*",
    "/videos/:path*",
    "/einzeltermine/:path*",
    "/offene-betraege",
  ],
};
