import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Users } from "lucide-react";
import { listeMitglieder } from "@/lib/mitglieder";
import { alsMitgliedAnmeldenAction } from "@/app/start/actions";
import { Card, LeererZustand, PageHeader } from "@/components/ui";

export const instant = false;

export default async function MitgliedAuswahlSeite() {
  await connection();
  const mitglieder = await listeMitglieder(new Date());

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Zurueck zur Rollenauswahl
      </Link>

      <PageHeader
        titel="Als Mitglied anmelden"
        beschreibung="Waehle dich aus der Liste. Danach siehst du den Kursplan und deine eigenen Daten."
      />

      {mitglieder.length === 0 ? (
        <LeererZustand
          icon={<Users className="size-6" aria-hidden />}
          titel="Noch keine Mitglieder"
          beschreibung="Es gibt noch keine Mitglieder, mit denen du dich anmelden koenntest."
        />
      ) : (
        <Card className="divide-y divide-stein-200/70 overflow-hidden">
          {mitglieder.map((mitglied) => (
            <form key={mitglied.mitgliedNr} action={alsMitgliedAnmeldenAction}>
              <input
                type="hidden"
                name="mitgliedNr"
                value={mitglied.mitgliedNr}
              />
              <button
                type="submit"
                className="group flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition hover:bg-stein-100/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-akzent-500"
              >
                <span className="flex flex-col">
                  <span className="font-medium text-tinte-900">
                    {mitglied.name}
                  </span>
                  <span className="text-sm text-tinte-500 tnum">
                    {mitglied.mitgliedNr}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 text-sm font-medium text-akzent-600">
                  Anmelden
                  <ArrowRight
                    className="size-4 transition group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </button>
            </form>
          ))}
        </Card>
      )}
    </div>
  );
}
