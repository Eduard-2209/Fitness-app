import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ExternalLink, Lock, Pencil, PlayCircle } from "lucide-react";
import { erfordereBereich } from "@/lib/sitzung";
import { ladeVideo } from "@/lib/videos";
import { ladeMitglied, listeTarife } from "@/lib/mitglieder";
import { anzeigeMitgliedschaft } from "@/lib/mitgliedschaft";
import {
  istVideoFreigegeben,
  sichtbareTarife,
  videoZugriff,
} from "@/lib/videoFreigabe";
import { Badge, Button, Card, LeererZustand } from "@/components/ui";

export const instant = false;

export default async function VideoSeite({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const sitzung = await erfordereBereich("videos");
  const { id } = await params;
  const videoId = Number(id);
  if (!Number.isInteger(videoId) || videoId <= 0) notFound();

  const video = await ladeVideo(videoId);
  if (!video) notFound();
  const tarife = await listeTarife();

  const istAdmin = sitzung.rolle === "admin";
  let darfSehen = istAdmin;
  if (!istAdmin) {
    const mitglied = await ladeMitglied(sitzung.mitgliedNr);
    const anzeige = mitglied
      ? anzeigeMitgliedschaft(mitglied.mitgliedschaften, new Date())
      : null;
    const zugriff = anzeige ? videoZugriff(anzeige) : null;
    darfSehen = zugriff
      ? istVideoFreigegeben(video, {
          id: zugriff.tarifId,
          name: zugriff.tarifName,
        })
      : false;
  }

  const zurueck = (
    <Link
      href="/videos"
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-tinte-500 hover:text-akzent-600"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Zurueck zu den Videos
    </Link>
  );

  if (!darfSehen) {
    return (
      <>
        {zurueck}
        <LeererZustand
          icon={<Lock className="size-6" aria-hidden />}
          titel="Kein Zugriff auf dieses Video"
          beschreibung="Dieses Video ist fuer deinen Tarif nicht freigegeben. Mehr Videos findest du in der Uebersicht."
          aktion={
            <Link href="/videos">
              <Button variant="secondary">Zu den Videos</Button>
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      {zurueck}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold text-tinte-900 sm:text-4xl">
            {video.titel}
          </h1>
          <Badge farbe="neutral">Demo</Badge>
        </div>
        {istAdmin ? (
          <Link href={`/videos/${video.id}/bearbeiten`}>
            <Button variant="secondary">
              <Pencil className="size-4" aria-hidden />
              Bearbeiten
            </Button>
          </Link>
        ) : null}
      </div>

      <Card className="max-w-2xl p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4">
          <div className="flex size-14 items-center justify-center rounded-full bg-akzent-50 text-akzent-600">
            <PlayCircle className="size-7" aria-hidden />
          </div>
          {video.beschreibung ? (
            <p className="text-tinte-700">{video.beschreibung}</p>
          ) : null}
          <p className="rounded-xl bg-stein-100 px-4 py-3 text-sm text-tinte-500">
            Demo: Es ist kein echtes Video hinterlegt. Der Link oeffnet einen
            Platzhalter.
          </p>
          <a href={video.url} target="_blank" rel="noopener noreferrer">
            <Button>
              <ExternalLink className="size-4" aria-hidden />
              Video oeffnen (Platzhalter)
            </Button>
          </a>
          <p className="break-all text-xs text-tinte-300 tnum">{video.url}</p>

          {istAdmin ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-stein-200 pt-4">
              <span className="text-xs font-medium uppercase tracking-wide text-tinte-500">
                Freigabe:
              </span>
              {sichtbareTarife(video, tarife).length === 0 ? (
                <span className="text-xs text-tinte-500">niemand</span>
              ) : (
                sichtbareTarife(video, tarife).map((tarif) => (
                  <Badge key={tarif.id} farbe="geplant">
                    {tarif.name}
                  </Badge>
                ))
              )}
            </div>
          ) : null}
        </div>
      </Card>
    </>
  );
}