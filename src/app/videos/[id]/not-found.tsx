import Link from "next/link";
import { VideoOff } from "lucide-react";
import { Button, LeererZustand } from "@/components/ui";

export default function VideoNichtGefunden() {
  return (
    <LeererZustand
      icon={<VideoOff className="size-6" aria-hidden />}
      titel="Video nicht gefunden"
      beschreibung="Dieses Video gibt es nicht. Vielleicht wurde es geloescht oder die Adresse ist falsch."
      aktion={
        <Link href="/videos">
          <Button variant="secondary">Zu den Videos</Button>
        </Link>
      }
    />
  );
}