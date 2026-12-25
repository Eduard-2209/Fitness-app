import { describe, expect, it } from "vitest";
import {
  NO_SHOW_GRENZE,
  SPERRE_TAGE,
  berechneNoShowFolge,
  istGesperrt,
  type AnwesenheitEreignis,
} from "./noshow";

const jetzt = new Date("2026-06-15T12:00:00Z");
const tag = 24 * 60 * 60_000;

/**
 * Kursverlauf aus "f" (fehlt) und "e" (erschienen), je eine Woche Abstand,
 * aeltester Termin zuerst und alle vor dem Stichtag.
 */
function verlauf(muster: string): AnwesenheitEreignis[] {
  return [...muster].map((zeichen, index) => ({
    beginn: new Date(jetzt.getTime() - (muster.length - index) * 7 * tag),
    erschienen: zeichen === "e",
  }));
}

// BR5: Sperre erkennen (Vergangenheit, Zukunft, keine Sperre).
describe("BR5 - istGesperrt", () => {
  it("ohne Sperre ist niemand gesperrt", () => {
    expect(istGesperrt(null, jetzt)).toBe(false);
  });

  it("eine Sperre in der Zukunft gilt", () => {
    expect(istGesperrt(new Date(jetzt.getTime() + tag), jetzt)).toBe(true);
  });

  it("eine abgelaufene Sperre gilt nicht mehr", () => {
    expect(istGesperrt(new Date(jetzt.getTime() - tag), jetzt)).toBe(false);
  });

  it("genau jetzt gilt nicht mehr als gesperrt", () => {
    expect(istGesperrt(new Date(jetzt.getTime()), jetzt)).toBe(false);
  });
});

// BR5: Zaehler und Sperre werden aus dem Kursverlauf neu berechnet.
describe("BR5 - berechneNoShowFolge", () => {
  it("ohne No-Shows bleibt alles bei 0", () => {
    expect(berechneNoShowFolge(verlauf("ee"))).toEqual({
      noShowZaehler: 0,
      gesperrtBis: null,
    });
  });

  it("fehlt, fehlt, erschienen -> 0", () => {
    expect(berechneNoShowFolge(verlauf("ffe"))).toEqual({
      noShowZaehler: 0,
      gesperrtBis: null,
    });
  });

  it("fehlt, erschienen, fehlt, fehlt -> 2, keine Sperre", () => {
    expect(berechneNoShowFolge(verlauf("feff"))).toEqual({
      noShowZaehler: 2,
      gesperrtBis: null,
    });
  });

  it("drei No-Shows in Folge -> 3 und Sperre ab dem dritten No-Show", () => {
    const ereignisse = verlauf("fff");
    const folge = berechneNoShowFolge(ereignisse);
    expect(folge.noShowZaehler).toBe(3);
    expect(folge.gesperrtBis?.getTime()).toBe(
      ereignisse[2].beginn.getTime() + SPERRE_TAGE * tag,
    );
  });

  it("fehlt, fehlt, automatisch erschienen, korrigiert auf fehlt -> 3, Sperre", () => {
    // Vor der Korrektur gilt der dritte Termin als erschienen: kein No-Show.
    expect(berechneNoShowFolge(verlauf("ffe"))).toEqual({
      noShowZaehler: 0,
      gesperrtBis: null,
    });
    // Nach der Korrektur auf "fehlt" zaehlt die Dreierfolge.
    const folge = berechneNoShowFolge(verlauf("fff"));
    expect(folge.noShowZaehler).toBe(3);
    expect(folge.gesperrtBis).not.toBeNull();
  });

  it("hebt die Sperre wieder auf, wenn der No-Show korrigiert wird", () => {
    expect(berechneNoShowFolge(verlauf("fff")).gesperrtBis).not.toBeNull();
    expect(berechneNoShowFolge(verlauf("fffe"))).toEqual({
      noShowZaehler: 0,
      gesperrtBis: null,
    });
  });

  it("ab der Grenze greift die Sperre", () => {
    expect(NO_SHOW_GRENZE).toBe(3);
  });
});
