const euro = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});

const datum = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Betrag in Cent als Euro-String, z. B. 3900 -> "39,00 EUR". */
export function formatiereCent(cent: number): string {
  return euro.format(cent / 100);
}

export function formatiereDatum(wert: Date | string | null): string {
  if (wert === null) return "-";
  const d = typeof wert === "string" ? new Date(wert) : wert;
  return datum.format(d);
}

/** Fuer input type=date (yyyy-mm-dd). */
export function alsDateInput(wert: Date | string | null): string {
  if (wert === null) return "";
  const d = typeof wert === "string" ? new Date(wert) : wert;
  const jahr = d.getFullYear();
  const monat = String(d.getMonth() + 1).padStart(2, "0");
  const tag = String(d.getDate()).padStart(2, "0");
  return `${jahr}-${monat}-${tag}`;
}

/** Tarif-Limit als Text, null = unbegrenzt. */
export function formatiereLimit(limit: number | null): string {
  return limit === null ? "unbegrenzt" : `${limit} / Monat`;
}

const uhrzeitFormat = new Intl.DateTimeFormat("de-DE", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Berlin",
});

const tagFormat = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Europe/Berlin",
});

/** Uhrzeit in Europe/Berlin, z. B. "18:30". */
export function formatiereUhrzeit(wert: Date | string): string {
  const d = typeof wert === "string" ? new Date(wert) : wert;
  return uhrzeitFormat.format(d);
}

const tagKurzFormat = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  timeZone: "Europe/Berlin",
});

/** Kurzer Wochentag mit Datum, z. B. "Mo, 22.12.". */
export function formatiereTagKurz(wert: Date | string): string {
  const d = typeof wert === "string" ? new Date(wert) : wert;
  return tagKurzFormat.format(d);
}

/** Tag mit Wochentag in Europe/Berlin, z. B. "Mo, 15.06.2026". */
export function formatiereTag(wert: Date | string): string {
  const d = typeof wert === "string" ? new Date(wert) : wert;
  return tagFormat.format(d);
}

/** Fuer input type=time (HH:mm) in Europe/Berlin. */
export function alsTimeInput(wert: Date | string): string {
  const d = typeof wert === "string" ? new Date(wert) : wert;
  return uhrzeitFormat.format(d);
}
