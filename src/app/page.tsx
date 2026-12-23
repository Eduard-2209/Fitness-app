import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ShieldCheck, UserRound } from "lucide-react";
import { leseSitzung } from "@/lib/sitzung";
import { alsAdminAnmeldenAction } from "@/app/start/actions";

export const instant = false;

const kartenStil =
  "group flex w-full flex-col items-start gap-3 rounded-card border border-stein-200 bg-stein-50 p-8 text-left shadow-card transition hover:border-akzent-500/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-akzent-500";

export default async function StartSeite() {
  await connection();
  const sitzung = await leseSitzung();

  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="mb-10 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-tinte-500">
          FitZone Berlin
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-tinte-900 sm:text-5xl">
          Wer nutzt die App?
        </h1>
        <p className="mx-auto mt-4 max-w-md text-tinte-500">
          Zum Testen ohne Passwort: einfach eine Rolle anklicken.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <form action={alsAdminAnmeldenAction}>
          <button type="submit" className={kartenStil}>
            <span className="flex size-12 items-center justify-center rounded-full bg-akzent-50 text-akzent-600">
              <ShieldCheck className="size-6" aria-hidden />
            </span>
            <span className="text-xl font-semibold text-tinte-900">
              Admin (Lisa)
            </span>
            <span className="text-sm text-tinte-500">
              Kurse planen, Mitglieder und Tarife verwalten.
            </span>
            <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-akzent-600">
              Als Admin starten
              <ArrowRight
                className="size-4 transition group-hover:translate-x-0.5"
                aria-hidden
              />
            </span>
          </button>
        </form>

        <Link href="/start/mitglied" className={kartenStil}>
          <span className="flex size-12 items-center justify-center rounded-full bg-stein-200 text-tinte-700">
            <UserRound className="size-6" aria-hidden />
          </span>
          <span className="text-xl font-semibold text-tinte-900">Mitglied</span>
          <span className="text-sm text-tinte-500">
            Nur den Kursplan und die eigenen Daten ansehen.
          </span>
          <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-akzent-600">
            Als Mitglied anmelden
            <ArrowRight
              className="size-4 transition group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </Link>
      </div>

      {sitzung ? (
        <p className="mt-8 text-center text-sm text-tinte-500">
          {sitzung.rolle === "admin"
            ? "Angemeldet als Admin (Lisa)."
            : `Angemeldet als Mitglied ${sitzung.mitgliedNr}.`}{" "}
          Mit dem Knopf oben rechts die Rolle wechseln.
        </p>
      ) : null}
    </div>
  );
}
