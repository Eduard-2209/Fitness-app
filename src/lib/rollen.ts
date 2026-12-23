// Rollen-Konstanten ohne Next-Abhaengigkeiten, damit sie auch in der Middleware
// (Edge-Runtime) verwendet werden koennen. Fachliche Rechte stehen in sitzung.ts.

export const ROLLE = {
  ADMIN: "admin",
  MITGLIED: "mitglied",
} as const;

export type Rolle = (typeof ROLLE)[keyof typeof ROLLE];

export const ROLLE_COOKIE = "fitzone_rolle";
export const MITGLIED_COOKIE = "fitzone_mitglied";

export function istRolle(wert: string | undefined): wert is Rolle {
  return wert === ROLLE.ADMIN || wert === ROLLE.MITGLIED;
}
