import { describe, expect, it } from "vitest";
import {
  darfTarifVideosSehen,
  filtereVideosFuerTarif,
  istVideoFreigegeben,
  istVideoFreigabeTarif,
  siehtAlleVideos,
  sichtbareTarife,
  videoZugriff,
  TARIF_ALLE_VIDEOS,
  TARIF_OHNE_VIDEOS,
  type TarifKennung,
} from "./videoFreigabe";
import {
  MITGLIEDSCHAFT_STATUS,
  type MitgliedschaftsAnzeige,
} from "./mitgliedschaft";

const BASIC: TarifKennung = { id: 1, name: "Basic" };
const PLUS: TarifKennung = { id: 2, name: "Plus" };
const PREMIUM: TarifKennung = { id: 3, name: "Premium" };
const ALLE_TARIFE = [BASIC, PLUS, PREMIUM];

// Plus die Mehrheit, Premium alle (BR3). Basic ohne Videos.
const videos = [
  { titel: "Yoga", freigaben: [{ tarifId: PLUS.id }] },
  { titel: "HIIT", freigaben: [{ tarifId: PLUS.id }] },
  { titel: "Meditation", freigaben: [] },
];

describe("BR3 - Freigabe je Tarif", () => {
  it("ein Video ohne Freigabe fuer Plus ist fuer Plus gesperrt", () => {
    expect(istVideoFreigegeben(videos[2], PLUS)).toBe(false);
  });

  it("Plus sieht nur die freigegebenen Videos", () => {
    expect(filtereVideosFuerTarif(videos, PLUS).map((v) => v.titel)).toEqual([
      "Yoga",
      "HIIT",
    ]);
  });

  it("nur Plus ist eine echte Freigabe-Wahl", () => {
    expect(istVideoFreigabeTarif("Plus")).toBe(true);
    expect(istVideoFreigabeTarif("Basic")).toBe(false);
    expect(istVideoFreigabeTarif("Premium")).toBe(false);
  });
});

describe("BR3 - Basic ist immer gesperrt", () => {
  it("Basic darf grundsaetzlich keine Videos sehen", () => {
    expect(darfTarifVideosSehen(BASIC.name)).toBe(false);
    expect(TARIF_OHNE_VIDEOS).toBe("Basic");
  });

  it("Basic sieht nichts, auch wenn ein Video fuer Basic freigegeben waere", () => {
    const fuerBasic = { titel: "Nur Basic", freigaben: [{ tarifId: BASIC.id }] };
    expect(istVideoFreigegeben(fuerBasic, BASIC)).toBe(false);
    expect(filtereVideosFuerTarif([fuerBasic], BASIC)).toEqual([]);
  });
});

describe("BR3 - Premium sieht immer alle Videos", () => {
  it("Premium sieht alle Videos, auch ohne Freigabezeile", () => {
    expect(siehtAlleVideos(PREMIUM.name)).toBe(true);
    expect(TARIF_ALLE_VIDEOS).toBe("Premium");
    expect(filtereVideosFuerTarif(videos, PREMIUM).map((v) => v.titel)).toEqual([
      "Yoga",
      "HIIT",
      "Meditation",
    ]);
  });

  it("ein nur fuer Plus freigegebenes Video bleibt fuer Premium sichtbar", () => {
    const nurPlus = { titel: "Nur Plus", freigaben: [{ tarifId: PLUS.id }] };
    expect(istVideoFreigegeben(nurPlus, PLUS)).toBe(true);
    expect(istVideoFreigegeben(nurPlus, PREMIUM)).toBe(true);
  });

  it("sichtbareTarife nennt Plus (falls freigegeben) und immer Premium", () => {
    expect(sichtbareTarife(videos[0], ALLE_TARIFE).map((t) => t.name)).toEqual([
      "Plus",
      "Premium",
    ]);
    expect(sichtbareTarife(videos[2], ALLE_TARIFE).map((t) => t.name)).toEqual([
      "Premium",
    ]);
  });
});

function zeile(tarifId: number, tarifName: string, status: string) {
  return {
    id: 1,
    tarifId,
    gueltigAb: new Date("2026-01-01T00:00:00Z"),
    gueltigBis: null,
    status,
    tarif: { name: tarifName },
  };
}

describe("Video-Zugriff ueber den Tarif", () => {
  it("ohne aktive Mitgliedschaft gibt es keine Videos", () => {
    const keine: MitgliedschaftsAnzeige<ReturnType<typeof zeile>> = {
      art: "keine",
      zeile: null,
    };
    expect(videoZugriff(keine)).toBeNull();
  });

  it("eine pausierte Mitgliedschaft sperrt Videos", () => {
    const pausiert: MitgliedschaftsAnzeige<ReturnType<typeof zeile>> = {
      art: "aktiv",
      zeile: zeile(PLUS.id, PLUS.name, MITGLIEDSCHAFT_STATUS.PAUSIERT),
    };
    expect(videoZugriff(pausiert)).toBeNull();
  });

  it("eine geplante Mitgliedschaft liefert noch keinen Zugriff", () => {
    const geplant: MitgliedschaftsAnzeige<ReturnType<typeof zeile>> = {
      art: "geplant",
      zeile: zeile(PREMIUM.id, PREMIUM.name, MITGLIEDSCHAFT_STATUS.AKTIV),
    };
    expect(videoZugriff(geplant)).toBeNull();
  });

  it("eine aktive Mitgliedschaft liefert Tarif-Id und -Name", () => {
    const aktiv: MitgliedschaftsAnzeige<ReturnType<typeof zeile>> = {
      art: "aktiv",
      zeile: zeile(PLUS.id, PLUS.name, MITGLIEDSCHAFT_STATUS.AKTIV),
    };
    expect(videoZugriff(aktiv)).toEqual({
      tarifId: PLUS.id,
      tarifName: PLUS.name,
    });
  });
});