import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import { ladeVideo } from "@/lib/videos";
import { listeTarife } from "@/lib/mitglieder";
import { istVideoFreigabeTarif } from "@/lib/videoFreigabe";
import { PageHeader } from "@/components/ui";
import { VideoFormular } from "@/components/video-formular";
import { videoAktualisierenAction } from "../../actions";

export const instant = false;

export default async function VideoBearbeitenSeite({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  await erfordereBereich("videosBearbeiten");
  const { id } = await params;
  const videoId = Number(id);
  if (!Number.isInteger(videoId) || videoId <= 0) notFound();

  const [video, tarife] = await Promise.all([ladeVideo(videoId), listeTarife()]);
  if (!video) notFound();

  const auswahl = tarife.filter((tarif) => istVideoFreigabeTarif(tarif.name));
  const aktualisieren = videoAktualisierenAction.bind(null, video.id);

  return (
    <>
      <Link
        href={`/videos/${video.id}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Zurueck zum Video
      </Link>

      <PageHeader
        titel="Video bearbeiten"
        beschreibung="Titel, Link, Beschreibung und Freigaben anpassen. Nach dem Speichern gilt die neue Fassung."
      />

      <VideoFormular
        aktion={aktualisieren}
        tarife={auswahl.map((tarif) => ({ id: tarif.id, name: tarif.name }))}
        startwerte={{
          titel: video.titel,
          url: video.url,
          beschreibung: video.beschreibung ?? "",
          tarifIds: video.freigaben.map((freigabe) => freigabe.tarifId),
        }}
        absendenLabel="Aenderungen speichern"
        abbrechenHref={`/videos/${video.id}`}
      />
    </>
  );
}