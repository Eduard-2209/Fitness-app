import { Suspense } from "react";
import Link from "next/link";
import { NavLinks } from "@/components/nav-links";
import { ladeMitglied } from "@/lib/mitglieder";
import { leseSitzung, type Sitzung } from "@/lib/sitzung";
import { rolleWechselnAction } from "@/app/start/actions";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-stein-200/80 bg-stein-100/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-6">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="font-serif text-xl font-semibold tracking-tight text-tinte-900">
              FitZone
            </span>
            <span className="text-xs font-medium uppercase tracking-[0.18em] text-tinte-500">
              Berlin
            </span>
          </Link>

          <Suspense fallback={<div className="h-9 w-40" aria-hidden />}>
            <Kopfzeile />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {children}
      </main>
    </div>
  );
}

async function Kopfzeile() {
  const sitzung = await leseSitzung();
  if (!sitzung) return null;

  return (
    <>
      <Suspense fallback={<div className="h-9 w-32" aria-hidden />}>
        <NavLinks istAdmin={sitzung.rolle === "admin"} />
      </Suspense>
      <div className="ml-auto flex items-center gap-3">
        <Angemeldet sitzung={sitzung} />
        <form action={rolleWechselnAction}>
          <button
            type="submit"
            className="rounded-full px-3 py-1.5 text-sm font-medium text-tinte-700 transition-colors hover:bg-stein-200"
          >
            Rolle wechseln
          </button>
        </form>
      </div>
    </>
  );
}

async function Angemeldet({ sitzung }: { sitzung: Sitzung }) {
  if (sitzung.rolle === "admin") {
    return (
      <span className="text-sm text-tinte-500">
        Angemeldet als{" "}
        <span className="font-medium text-tinte-900">Admin (Lisa)</span>
      </span>
    );
  }

  const mitglied = await ladeMitglied(sitzung.mitgliedNr);
  return (
    <Link
      href={`/mitglieder/${encodeURIComponent(sitzung.mitgliedNr)}`}
      className="text-sm text-tinte-500 hover:text-akzent-600"
    >
      Angemeldet als{" "}
      <span className="font-medium text-tinte-900 underline-offset-4 hover:underline">
        {mitglied?.name ?? sitzung.mitgliedNr}
      </span>
    </Link>
  );
}
