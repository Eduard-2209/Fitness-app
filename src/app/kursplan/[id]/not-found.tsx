import Link from "next/link";
import { CalendarX } from "lucide-react";
import { Button, LeererZustand } from "@/components/ui";

export default function KursterminNichtGefunden() {
  return (
    <LeererZustand
      icon={<CalendarX className="size-6" aria-hidden />}
      titel="Kurstermin nicht gefunden"
      beschreibung="Diesen Kurstermin gibt es nicht. Vielleicht wurde er geloescht oder die Adresse ist falsch."
      aktion={
        <Link href="/kursplan">
          <Button variant="secondary">Zum Kursplan</Button>
        </Link>
      }
    />
  );
}
