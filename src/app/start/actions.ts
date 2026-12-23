"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ladeMitglied } from "@/lib/mitglieder";
import { MITGLIED_COOKIE, ROLLE, ROLLE_COOKIE } from "@/lib/sitzung";

const COOKIE_OPTIONEN = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
} as const;

/** Startseite: als Admin (Lisa) anmelden. */
export async function alsAdminAnmeldenAction(): Promise<void> {
  const speicher = await cookies();
  speicher.set(ROLLE_COOKIE, ROLLE.ADMIN, COOKIE_OPTIONEN);
  speicher.delete(MITGLIED_COOKIE);
  redirect("/mitglieder");
}

/** Mitgliederauswahl: als gewaehltes Mitglied anmelden. */
export async function alsMitgliedAnmeldenAction(
  formData: FormData,
): Promise<void> {
  const mitgliedNr = String(formData.get("mitgliedNr") ?? "").trim();
  if (mitgliedNr === "" || !(await ladeMitglied(mitgliedNr))) {
    redirect("/start/mitglied");
  }

  const speicher = await cookies();
  speicher.set(ROLLE_COOKIE, ROLLE.MITGLIED, COOKIE_OPTIONEN);
  speicher.set(MITGLIED_COOKIE, mitgliedNr, COOKIE_OPTIONEN);
  redirect("/kursplan");
}

/** Kopfzeile: Rolle abmelden und zurueck zur Startseite. */
export async function rolleWechselnAction(): Promise<void> {
  const speicher = await cookies();
  speicher.delete(ROLLE_COOKIE);
  speicher.delete(MITGLIED_COOKIE);
  redirect("/");
}
