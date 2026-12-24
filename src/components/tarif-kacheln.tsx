import { Card } from "@/components/ui";
import type { TarifGruppe } from "@/lib/mitgliedschaft";

/**
 * Drei Kacheln je Tarif fuer die Mitgliederliste (Admin und Anmeldeseite).
 * Die Darstellung eines Mitglieds kommt von aussen (renderMitglied), damit
 * beide Seiten dieselbe Kachel-Optik teilen.
 */
export function TarifKacheln<T extends { mitgliedNr: string }>({
  gruppen,
  renderMitglied,
  leerText,
}: {
  gruppen: TarifGruppe<T>[];
  renderMitglied: (mitglied: T) => React.ReactNode;
  leerText: string;
}) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {gruppen.map((gruppe) => (
        <Card key={gruppe.tarifId} className="flex flex-col overflow-hidden">
          <div className="flex items-baseline justify-between gap-2 border-b border-stein-200/70 px-5 py-4">
            <h2 className="text-lg font-semibold text-tinte-900">
              {gruppe.name}
            </h2>
            <span className="text-sm text-tinte-500 tnum">
              {gruppe.mitglieder.length}
            </span>
          </div>
          {gruppe.mitglieder.length === 0 ? (
            <p className="px-5 py-8 text-sm text-tinte-500">{leerText}</p>
          ) : (
            <ul className="divide-y divide-stein-200/70">
              {gruppe.mitglieder.map((mitglied) => (
                <li key={mitglied.mitgliedNr}>{renderMitglied(mitglied)}</li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}
