# Entscheidungen

Kurzprotokoll der wichtigen Entscheidungen (Datum, was, warum). Fachliche Regeln
stehen in `SPEC.md`, der Feature-Zuschnitt in `docs/backlog.md`, die technische
Grundlage in `docs/architecture.md`.

## 2026-11-24 - Design-Richtung festgelegt (Feature F-001)

- **Richtung:** ruhig und editorial. Getoente Grundflaeche statt reinem Weiss,
  eine kraeftige Akzentfarbe nur fuer Hauptaktionen und den aktiven Menuepunkt,
  sonst zurueckhaltend. Kein Standard-Indigo, keine Lila-Blau-Verlaeufe.
- **Farben:** Grundflaeche warmes Stein (`#f5f1ea`), Karten heller (`#fffdf9`),
  Text tiefes Tintenbraun (`#241f1a`), Akzent Terrakotta (`#c2410c`) mit
  dunklerem Hover (`#9a3412`). Status: aktiv gruen, pausiert gedaempft.
- **Schrift:** Ueberschriften *Fraunces* (Serif mit Charakter), Fliesstext
  *Inter*; beide ueber `next/font`. Zahlen und Datumswerte mit `tabular-nums`.
- **Warum:** Die App soll wie ein gutes Produkt wirken, nicht wie ein
  Tailwind-Beispiel (Vorgabe aus `AGENTS.md`). Die Richtung wird ueber alle
  Features durchgehalten.

## 2026-11-24 - Technische Entscheidungen F-001

- **Prisma 7 + SQLite-Adapter:** Prisma 7 verlangt fuer jede Datenbank einen
  Driver-Adapter; fuer SQLite ist das `@prisma/adapter-better-sqlite3`. Der
  Client wird in `src/lib/prisma.ts` mit dem Adapter erzeugt.
- **Status als String:** SQLite/Prisma kann hier keine Enums; `status` wird als
  String gefuehrt und ueber `istMitgliedschaftStatus` validiert.
- **Betraege in Cent:** `monatsbeitrag` als Ganzzahl in Cent, damit keine
  Rundungsfehler entstehen; Anzeige ueber `formatiereCent`.
- **Regeln ohne Datenbank:** `mitgliedschaft.ts` und `buchungsregeln.ts` sind
  reine Funktionen (BR2), damit sie ohne DB testbar sind.
- **Tests:** Vitest (`npm test`); fuer jede Business Rule aus der SPEC.md
  mindestens ein Test.
- **Datenbankdatei:** `DATABASE_URL="file:./prisma/dev.db"`, damit die Datei
  neben dem Schema liegt (wie in `docs/architecture.md` beschrieben).

## 2026-11-24 - Kuenftiger Tarif sichtbar machen (Feature F-001, Nachtrag)

- **Anlass:** Wird ein Tarif erst spaeter gueltig, zeigte die Mitgliederliste
  bisher nur "Minus" (kein Tarif, kein Status, kein Datum).
- **Entscheidung:** `anzeigeMitgliedschaft` in `src/lib/mitgliedschaft.ts`
  liefert drei Faelle: `aktiv` (gueltig am Stichtag), `geplant` (startet
  spaeter) und `keine`. Bei `geplant` zeigt die Liste den kuenftigen Tarif mit
  "ab TT.MM.JJJJ" und den Status **Nicht aktiv**; das Profil nennt die Karte
  "Geplanter Tarif" und sperrt Tarifwechsel/Pause, bis der Tarif aktiv ist.
- **Warum:** Lisa soll auf einen Blick sehen, dass das Mitglied einen Tarif hat,
  der aber noch nicht laeuft - statt eines leeren Eintrags.
- **Nicht betroffen:** Die Buchungspruefung (BR2) bleibt unveraendert; ein
  geplanter Tarif ist nicht buchbar, weil noch keine gueltige Zeile existiert.

## 2026-12-23 - Kurstermine mit Trainer planen (Feature F-002)

- **Datenmodell:** neue Tabellen `kurstyp`, `trainer`, `kurstermin` und
  `trainer_qualifikation` (Trainer n:m Kurstyp). `kurstermin.format` ist wie
  `status` in F-001 ein String ("Studio" | "Live-Stream"), weil SQLite keine
  Enums kann; `istKursFormat` validiert. Migrationen:
  `20261223095416_f002_kursplan`, `20261223102732_f002_trainer_ohne_preis`,
  `20261223104410_f002_kursdauer`.
- **Kurstypen als Seed:** Yoga, Pilates, Spinning, HIIT, Bodyworkout aus der
  SPEC, idempotent per `upsert`. **Warum:** Die Liste steht in der SPEC fest,
  Lisa soll sie nicht pflegen muessen.
- **Trainer und Kurse (Annahme):** Der Seed legt Marie (Yoga, Pilates), Tom
  (Spinning, HIIT) und Chris (Bodyworkout) an; er ist die Wahrheit und entfernt
  Zuordnungen, die nicht mehr genannt sind. **Warum:** Lisa hat die Zuordnung
  nur grob genannt, sie laesst sich jederzeit aendern.
- **Trainer-Qualifikation wird erzwungen:** Pro Kurstyp sind nur die Trainer
  waehlbar, die diesen Kurs geben; die Pruefung steckt in `pruefeKurstermin` und
  laeuft damit auch serverseitig. **Warum:** Ein Termin mit einem Trainer, der
  den Kurs gar nicht gibt, waere nicht durchfuehrbar.
- **Trainer ohne Preis:** Der Stundenpreis fuer Einzeltermine (SPEC:
  `einzeltermin_preis`) gehoert zum Personal Training und wurde wieder aus dem
  Trainer-Modell entfernt. Im Formular steht stattdessen, dass der Preis sich
  nach dem Tarif des Mitglieds richtet. **Warum:** Kursbeitraege haengen am
  Tarif, nicht am Trainer; den Einzeltermin-Preis braucht erst F-007.
- **Dauer pro Termin:** Kurse dauern standardmaessig 60 Minuten
  (`KURS_DAUER_STANDARD_MINUTEN`), waehlbar sind 30, 45, 60, 75, 90 und 120
  Minuten. **Warum:** Die SPEC kennt nur einen Beginn, im Studio sind die Kurse
  aber unterschiedlich lang.
- **Keine Doppelbelegung:** Weder ein Raum noch ein Trainer darf sich zeitlich
  ueberschneiden, gerechnet mit der jeweiligen Dauer des Termins. Die Pruefung
  steckt in `ueberschneidenSich` und `findeKonflikte` (reine Funktionen) und
  vergleicht Raumnamen ohne Gross-/Kleinschreibung. **Warum:** Zwei Kurse im
  selben Raum oder mit demselben Trainer zur gleichen Zeit gehen nicht.
- **Online ohne Raum:** Beim Format "Live-Stream" ist kein Raum noetig; `raum`
  ist im Modell optional und bleibt leer, die Liste zeigt dort "-". **Warum:**
  Ein Online-Kurs belegt keinen Raum, und "-" ist ehrlicher als ein Platzhalter.
- **Zeitzone:** Datum und Uhrzeit werden in der Serverzeitzone (Europe/Berlin)
  eingegeben und als UTC gespeichert; die Anzeige laeuft ueber `formatiereTag`
  und `formatiereUhrzeit` fest in Europe/Berlin. **Warum:** Gespeichert wird ein
  eindeutiger Zeitpunkt, angezeigt wird die Zeit, die Lisa im Studio sieht.
- **Eigene Regeln:** `pruefeKurstermin` verlangt Kurstyp, Trainer, Raum (nur bei
  Studio), 1 bis 40 Plaetze, eine gueltige Dauer, ein gueltiges Format und einen
  Beginn nicht in der Vergangenheit (Annahmen, weil F-002 keine BR aus der SPEC
  abdeckt). `sortiereKursplan` zeigt kommende Termine zuerst, vergangene danach.
- **Oberflaeche:** `/kursplan` (Liste, nach Tag gruppiert, mit Zeitspanne,
  vergangene Termine gedaempft), `/kursplan/neu` (Formular) und
  `/kursplan/[id]` (bearbeiten und loeschen). Neuer Menuepunkt "Kursplan".
  **Offen:** Sobald es Buchungen gibt (F-003), braucht das Loeschen eine Sperre.
