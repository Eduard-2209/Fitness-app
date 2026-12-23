import { describe, expect, it } from "vitest";
import { darfSchreiben, darfSehen, type Bereich, type Sitzung } from "./sitzung";

const admin: Sitzung = { rolle: "admin" };
const mitglied: Sitzung = { rolle: "mitglied", mitgliedNr: "M-01" };

const alleBereiche: Bereich[] = [
  "start",
  "kursplan",
  "eigenesProfil",
  "mitglieder",
  "kursplanBearbeiten",
];

describe("Zugriffsschutz - Admin (Lisa)", () => {
  it("darf jeden Bereich sehen", () => {
    for (const bereich of alleBereiche) {
      expect(darfSehen(admin, bereich, "M-99")).toBe(true);
    }
  });

  it("darf schreiben", () => {
    expect(darfSchreiben(admin)).toBe(true);
  });
});

describe("Zugriffsschutz - Mitglied", () => {
  it("sieht den Kursplan", () => {
    expect(darfSehen(mitglied, "kursplan")).toBe(true);
  });

  it("sieht nur die eigenen Daten", () => {
    expect(darfSehen(mitglied, "eigenesProfil", "M-01")).toBe(true);
    expect(darfSehen(mitglied, "eigenesProfil", "M-02")).toBe(false);
    expect(darfSehen(mitglied, "eigenesProfil")).toBe(false);
  });

  it("sieht keine Mitgliederliste und keine Bearbeitung", () => {
    expect(darfSehen(mitglied, "mitglieder")).toBe(false);
    expect(darfSehen(mitglied, "kursplanBearbeiten")).toBe(false);
  });

  it("darf nicht schreiben", () => {
    expect(darfSchreiben(mitglied)).toBe(false);
  });
});

describe("Zugriffsschutz - ohne Sitzung", () => {
  it("kommt nur auf die Startseite", () => {
    expect(darfSehen(null, "start")).toBe(true);
    expect(darfSehen(null, "kursplan")).toBe(false);
    expect(darfSehen(null, "mitglieder")).toBe(false);
    expect(darfSehen(null, "eigenesProfil", "M-01")).toBe(false);
  });

  it("darf nicht schreiben", () => {
    expect(darfSchreiben(null)).toBe(false);
  });
});
