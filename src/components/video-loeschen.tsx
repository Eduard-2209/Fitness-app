"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";

export function VideoLoeschen({
  aktion,
  videoId,
  titel,
  className,
}: {
  aktion: (formData: FormData) => Promise<void>;
  videoId: number;
  titel: string;
  className?: string;
}) {
  return (
    <form
      action={aktion}
      onSubmit={(event) => {
        if (!window.confirm(`"${titel}" wirklich loeschen?`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={videoId} />
      <Button type="submit" variant="danger" className={className}>
        <Trash2 className="size-4" aria-hidden />
        Loeschen
      </Button>
    </form>
  );
}
