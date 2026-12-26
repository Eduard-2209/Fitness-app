import Link from "next/link";
import { connection } from "next/server";
import { Film, Lock, Pencil, PlayCircle, Plus } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import { listeVideos, type VideoMitDetails } from "@/lib/videos";
import { ladeMitglied, listeTarife } from "@/lib/mitglieder";
import { anzeigeMitgliedschaft } from "@/lib/mitgliedschaft";
import {
  darfTarifVideosSehen,
  filtereVideosFuerTarif,
  sichtbareTarife,
  videoZugriff,
} from "@/lib/videoFreigabe";
import {
  Badge,
  Button,
  Card,
  LeererZustand,
  PageHeader,
} from "@/components/ui";
import { VideoLoeschen } from "@/components/video-loeschen";
import { videoLoeschenAction } from "./actions";

export const instant = false;

export default async function VideosSeite() {
  await connection();
  const sitzung = await erfordereBereich("videos");
  const stichtag = new Date();
  const videos = await listeVideos();

  if (sitzung.rolle === "admin") {
    const tarife = await listeTarife();
    return <AdminAnsicht videos={videos} tarife={tarife} />;
  }

  const mitglied = await ladeMitglied(sitzung.mitgliedNr);
  const anzeige = mitglied
    ? anzeigeMitgliedschaft(mitglied.mitgliedschaften, stichtag)
    : null;
  const zugriff = anzeige ? videoZugriff(anzeige) : null;

  if (zugriff === null || !darfTarifVideosSehen(zugriff.tarifName)) {
    // Basic-Tarif oder keine aktive Mitgliedschaft: kein Video-Zugang (BR3).
    const istBasic = zugriff !== null;
    return (
      <>
        <PageHeader
          titel="Videos"
          beschreibung="Uebungen und Workouts zum Ansehen - je nach Tarif."
        />
        <LeererZustand
          icon={<Lock className="size-6" aria-hidden />}
          titel={
            istBasic
              ? "Dein Tarif enthaelt keine Videos"
              : "Keine Videos freigeschaltet"
          }
          beschreibung={
            istBasic
              ? "Videos sind in Plus und Premium enthalten, im Basic-Tarif nicht. Mehr dazu findest du in der Mitgliederverwaltung."
              : "Videos sind nur mit einer aktiven Mitgliedschaft sichtbar. Ist deine Mitgliedschaft pausiert, geht es nach der Pause weiter."
          }
          aktion={
            istBasic ? undefined : (
              <Link href="/kursplan">
                <Button variant="secondary">Zum Kursplan</Button>
              </Link>
            )
          }
        />
      </>
    );
  }

  const sichtbar = filtereVideosFuerTarif(videos, {
    id: zugriff.tarifId,
    name: zugriff.tarifName,
  });

  return (
    <>
      <PageHeader
        titel="Videos"
        beschreibung="Uebungen und Workouts fuer deinen Tarif. Klicke ein Video an, um es zu oeffnen."
      />
      {sichtbar.length === 0 ? (
        <LeererZustand
          icon={<Film className="size-6" aria-hidden />}
          titel="Noch keine Videos fuer deinen Tarif"
          beschreibung="Fuer deinen Tarif sind gerade keine Videos freigegeben. Schau spaeter wieder vorbei."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {sichtbar.map((video) => (
            <VideoKarte key={video.id} video={video} />
          ))}
        </div>
      )}
    </>
  );
}

function VideoKarte({ video }: { video: VideoMitDetails }) {
  return (
    <Card className="flex flex-col gap-3 p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-tinte-900">{video.titel}</h2>
        <Badge farbe="neutral">Demo</Badge>
      </div>
      {video.beschreibung ? (
        <p className="text-sm text-tinte-500">{video.beschreibung}</p>
      ) : null}
      <Link href={`/videos/${video.id}`} className="mt-auto pt-2">
        <Button>
          <PlayCircle className="size-4" aria-hidden />
          Ansehen
        </Button>
      </Link>
    </Card>
  );
}

type TarifZeile = { id: number; name: string };

function AdminAnsicht({
  videos,
  tarife,
}: {
  videos: VideoMitDetails[];
  tarife: TarifZeile[];
}) {
  return (
    <>
      <PageHeader
        titel="Videos"
        beschreibung="Alle Videos mit ihren Freigaben. Fuege neue Videos hinzu oder loesche sie."
        aktion={
          <Link href="/videos/neu">
            <Button>
              <Plus className="size-4" aria-hidden />
              Video hinzufuegen
            </Button>
          </Link>
        }
      />

      {videos.length === 0 ? (
        <LeererZustand
          icon={<Film className="size-6" aria-hidden />}
          titel="Noch keine Videos"
          beschreibung="Sobald du das erste Video hinzufuegst, erscheint es hier mit seinen Freigaben."
          aktion={
            <Link href="/videos/neu">
              <Button>
                <Plus className="size-4" aria-hidden />
                Erstes Video hinzufuegen
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {videos.map((video) => (
            <AdminKarte key={video.id} video={video} tarife={tarife} />
          ))}
        </div>
      )}
    </>
  );
}

function AdminKarte({
  video,
  tarife,
}: {
  video: VideoMitDetails;
  tarife: TarifZeile[];
}) {
  const sichtbar = sichtbareTarife(video, tarife);
  return (
    <Card className="flex flex-col gap-3 p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-tinte-900">{video.titel}</h2>
        <Badge farbe="neutral">Demo</Badge>
      </div>
      {video.beschreibung ? (
        <p className="text-sm text-tinte-500">{video.beschreibung}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-tinte-500">
          Freigabe:
        </span>
        {sichtbar.length === 0 ? (
          <span className="text-xs text-tinte-500">niemand</span>
        ) : (
          sichtbar.map((tarif) => (
            <Badge key={tarif.id} farbe="geplant">
              {tarif.name}
            </Badge>
          ))
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
        <Link href={`/videos/${video.id}`}>
          <Button variant="secondary">
            <PlayCircle className="size-4" aria-hidden />
            Ansehen
          </Button>
        </Link>
        <Link href={`/videos/${video.id}/bearbeiten`}>
          <Button variant="secondary">
            <Pencil className="size-4" aria-hidden />
            Bearbeiten
          </Button>
        </Link>
        <VideoLoeschen
          aktion={videoLoeschenAction}
          videoId={video.id}
          titel={video.titel}
        />
      </div>
    </Card>
  );
}