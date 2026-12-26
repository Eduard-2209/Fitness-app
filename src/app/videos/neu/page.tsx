import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import { listeTarife } from "@/lib/mitglieder";
import { istVideoFreigabeTarif } from "@/lib/videoFreigabe";
import { PageHeader } from "@/components/ui";
import { VideoFormular } from "@/components/video-formular";
import { videoAnlegenAction } from "../actions";

export const instant = false;

export default async function NeuesVideoSeite() {
  await connection();
  await erfordereBereich("videosBearbeiten");
  // Nur echte Freigabe-Tarife zur Auswahl (Basic nie, Premium immer alle).
  const tarife = (await listeTarife()).filter((tarif) =>
    istVideoFreigabeTarif(tarif.name),
  );

  return (
    <>
      <Link
        href="/videos"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Zurueck zu den Videos
      </Link>

      <PageHeader
        titel="Video hinzufuegen"
        beschreibung="Titel, Platzhalter-Link und die Tarife, die das Video sehen duerfen. Nach dem Speichern erscheint es in der Uebersicht."
      />

      <VideoFormular
        aktion={videoAnlegenAction}
        tarife={tarife.map((tarif) => ({ id: tarif.id, name: tarif.name }))}
        startwerte={{ titel: "", url: "", beschreibung: "", tarifIds: [] }}
        absendenLabel="Video hinzufuegen"
        abbrechenHref="/videos"
      />
    </>
  );
}