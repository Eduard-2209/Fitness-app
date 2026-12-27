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
  Termine mit Buchungen lassen sich seit F-003 nicht mehr loeschen.

## 2026-12-23 - Kurs online buchen (Feature F-003)

- **Datenmodell:** neue Tabelle `buchung` (SPEC: mitglied, termin, status,
  gebucht_am, storniert_am, benachrichtigt_am, storno_gebuehr). `status` ist wie
  in F-001/F-002 ein String ("gebucht" | "wartend" | "storniert" |
  "nicht_erschienen"), `istBuchungStatus` validiert. Migration
  `20261223135525_f003_buchung`. `storno_gebuehr`/`storniert_am` fuellt F-004.
- **BR2 (Buchungsvoraussetzungen):** `pruefeBuchungsvoraussetzungen` prueft in
  der SPEC-Reihenfolge Mitgliedschaft aktiv (pausiert: nichts buchbar), Tarif
  und Monatslimit. Basic hoechstens 5 im Kalendermonat, Plus/Premium
  unbegrenzt; nur fest gebuchte Plaetze zaehlen, wartende und stornierte nicht
  (Annahme aus der SPEC). Reine Funktion ohne Datenbank, damit jeder Zweig
  testbar ist.
- **BR4 (Warteliste):** `pruefeBuchung` entscheidet festen Platz, Warteliste
  oder Ablehnung; je Kurs hoechstens 5 Wartende. Die Buchung laeuft in einer
  Transaktion und zaehlt die Belegung neu, damit ein Platz nie doppelt vergeben
  wird. Voller Kurs mit freier Warteliste -> Status "wartend".
- **BR4 (Nachruecken und Bestaetigung):** Wird ein Platz frei, benachrichtigt
  `nachruecken` die naechste wartende Person (`benachrichtigt_am`); sie hat 30
  Minuten zur Bestaetigung (`bestatigeWarteliste` macht aus "wartend"
  "gebucht"). Ein benachrichtigter Platz gilt als reserviert und zaehlt als
  belegt; laeuft die Frist ohne Bestaetigung ab, wird die Buchung freigegeben
  und die naechste Person rueckt nach. `nachruecken` laeuft automatisch, wenn
  Lisa die Plaetze eines Termins erhoeht, und per Knopf auf der Terminseite;
  F-004 ruft es nach einer Stornierung auf.
- **Oberflaeche:** Buchungsformular und Buchungs-/Warteliste auf
  `/kursplan/[id]`, Buchungen im Mitgliederprofil, Belegung (gebucht + wartend)
  im Kursplan. Gebucht wird aus dem Kursplan heraus, ein eigener Menuepunkt
  entfaellt. **Warum:** F-003 deckt BR2 und BR4 ab; die Warteliste ist erst
  vollstaendig, wenn Platzvergabe, 30-Minuten-Frist und Nachruecken zusammen
  funktionieren.

## 2026-12-23 - Rollenauswahl und Zugriffsschutz (Teil von Feature F-003)

- **Anlass:** Die App braucht zwei Rollen: Admin (Lisa) und Mitglied. Kein
  Passwort - zum Testen wird die Rolle auf der Startseite angeklickt.
- **Gehoert zu F-003:** Rollen und Rechte bekommen laut AGENTS.md kein eigenes
  Feature, sondern entstehen im ersten Feature, das sie braucht. Deshalb ist
  die Rollenauswahl Teil von F-003 und kein eigener Backlog-Eintrag.
- **Sitzung ohne Passwort:** Zwei Cookies `fitzone_rolle` ("admin" |
  "mitglied") und `fitzone_mitglied` (Mitgliedsnummer). Die Konstanten stehen in
  `src/lib/rollen.ts` (ohne Next-Abhaengigkeiten, damit der Proxy sie nutzen
  kann), gelesen werden sie in `src/lib/sitzung.ts`. Die Startseite `/`
  waehlt die Rolle, `/start/mitglied` laesst das Mitglied sich selbst aus der
  Liste waehlen.
- **Rechte serverseitig:** Admin darf alles. Mitglied darf den Kursplan ansehen
  und nur die eigenen Daten; kein Anlegen/Aendern von Kursen oder Tarifen und
  keine anderen Mitglieder. `darfSehen`/`darfSchreiben` sind reine Funktionen
  (getestet). Zusaetzlich schuetzen `erfordereBereich`/`erfordereAdmin` die
  Seiten und Actions, und `src/proxy.ts` (Next-16-Proxy, frueher "middleware")
  leitet Unbefugte schon vor dem Rendern mit einem echten Redirect um. Buttons
  werden nur zusaetzlich ausgeblendet, nie als einziger Schutz.
- **Kopfzeile:** zeigt "Angemeldet als ..." und einen Knopf "Rolle wechseln"
  (Cookies loeschen, zurueck zur Startseite). Die Navigation zeigt dem Mitglied
  nur den Kursplan; die Anzeige ist zugleich der Link zum eigenen Profil.
- **Kopfzeile in Suspense:** Der Cookie-Zugriff steckt in einer eigenen
  `Kopfzeile`-Komponente innerhalb von `<Suspense>`, damit statische Routen wie
  `/_not-found` weiter vorgerendert werden koennen (Cache Components). **Warum:**
  Sonst bricht der Produktions-Build an `/_not-found` ab.
- **Nachtrag:** Das Mitglied bucht inzwischen selbst - siehe den Eintrag
  "Mitglieder buchen selbst" unten.

## 2026-12-23 - Mitglieder buchen selbst (Feature F-003, Nachtrag)

- **Ablauf:** Ein Mitglied bucht direkt aus dem Kursplan (`/kursplan`) ueber die
  Spalte "Buchen". Freie Plaetze -> "Platz buchen", voller Kurs -> "Auf die
  Warteliste". Was es schon gebucht hat, zeigt die Zeile als Badge
  ("Gebucht"/"Warteliste"); vergangene Kurse haben keinen Knopf.
- **Serverseitig:** `ermittleBuchungsMitglied` erzwingt, dass ein Mitglied nur
  fuer sich selbst bucht - das Formularfeld `mitgliedNr` wird fuer Mitglieder
  ignoriert. Ein Admin bucht weiter fuer die gewaehlte Person. Vergangene Kurse
  lehnt `bucheKurs` mit dem Grund `kurs_vergangen` ab.
- **Warteliste:** Ein Mitglied bestaetigt eine benachrichtigte
  Wartelisten-Buchung direkt im eigenen Profil; `wartelisteBestaetigenAction`
  prueft serverseitig, dass die Buchung zur Sitzung gehoert.
- **Oberflaeche:** neuer Client-Baustein `src/components/buchen-knopf.tsx` mit
  Feedback direkt in der Zeile. **Warum:** F-003 deckt jetzt den ganzen
  Mitglieder-Ablauf ab: Kursplan ansehen, buchen, auf die Warteliste und Platz
  bestaetigen.

## 2026-12-24 - Buchung stornieren mit Stornogebuehr (Feature F-004)

- **Fachliche Regel (BR1):** Eine Absage weniger als 2 Stunden vor Kursbeginn
  kostet einen fixen Betrag (8,00 EUR, `STORNO_GEBUEHR_CENT`); ab 2 Stunden
  vorher und immer im Premium-Tarif (`storno_frei`) ist die Absage kostenfrei.
  Die reine Regel steht in `src/lib/storno.ts` (`ermittleStornoGebuehr`,
  `istKurzfristig`) und ist ohne Datenbank testbar.
- **Datenmodell:** keine Migration noetig - `storno_gebuehr` und `storniert_am`
  existierten bereits aus F-003 und werden jetzt gefuellt.
- **Datenschicht:** `storniereBuchung` setzt den Status auf `storniert`, merkt
  sich Zeitpunkt und Gebuehr und ruft danach `nachruecken` auf. **Warum:** Ein
  frei gewordener Platz soll laut BR4 an die Warteliste gehen; Premium wird
  ueber den zum Stornozeitpunkt gueltigen Tarif erkannt.
- **Rechte:** `darfBuchungStornieren` erlaubt einem Mitglied nur die eigene
  Buchung, einem Admin jede; die Action prueft das serverseitig, nicht nur die
  Oberflaeche.
- **Oberflaeche:** neuer Client-Baustein `src/components/storno-knopf.tsx` mit
  Bestaetigung samt Gebuehrenhinweis und Inline-Ergebnis; Storno-Knoepfe stehen
  im Mitgliederprofil (eigene Buchungen, Admin alle), im Kursplan direkt in der
  eigenen Zeile (Mitglied) und auf der Admin-Terminseite in den Listen
  "Gebucht" und "Warteliste".
- **Tests:** `src/lib/storno.test.ts` deckt BR1 ab (Premium immer frei, ueber
  2 Stunden frei, unter 2 Stunden 8 EUR, Grenze bei genau 2 Stunden, Rechte).

## 2026-12-24 - Nachtrag F-004: Bestaetigungsfenster und Testmitglieder

- **Bestaetigungsfenster:** Der Storno fragt nicht mehr per Browser-Dialog
  (`window.confirm`) nach, sondern ueber ein eigenes Fenster (Modal) im Stil der
  App. Es nennt die anfallende Stornogebuehr und schliesst per Esc, Klick auf
  den Hintergrund oder "Abbrechen". **Warum:** Ruhigeres, konsistentes Bild
  statt Browser-Standarddialog.
- **Testmitglieder:** Der Seed legt zusaetzlich M-03 bis M-20 an (18 Mitglieder
  mit gemischten Tarifen Basic/Plus/Premium), idempotent - nur was fehlt. M-01
  und M-02 bleiben unberuehrt. **Warum:** Lisa will mit insgesamt 20 Mitgliedern
  testen.
- **Hinweis (Tooling):** Eine neu hinzugefuegte Server-Action in einer
  bestehenden `"use server"`-Datei wird von Turbopack im Dev-Modus erst nach
  einem Neustart des Dev-Servers registriert; vorher kommt die Action als
  `undefined` an (`Cannot read ... '$$FORM_ACTION'`). Bei so einem Fehler den
  Dev-Server einmal neu starten.

## 2026-12-24 - Kursplan als Wochenansicht (Feature F-002)

- **Anlass:** Die Tagesliste des Kursplans wurde mit wachsendem Datenbestand
  unuebersichtlich.
- **Entscheidung:** Der Kursplan zeigt jetzt ein Wochenraster: oben die Tage
  Montag bis Sonntag, links die Uhrzeiten. Geoeffnet wird immer die aktuelle
  Woche; zwei Tasten springen eine Woche vor und zurueck, "Heute" fuehrt zur
  aktuellen Woche. Wochen ohne Termine zeigen einen Hinweis statt eines leeren
  Rasters.
- **Regeln ohne Datenbank:** Neue reine Funktionen in `src/lib/kurstermine.ts`
  (`wochenBeginn`, `montagVon`, `wocheTage`, `tagPlusTage`, `isoKalenderwoche`,
  `istTagesschluessel`, `gruppiereUeberschneidungen`, `baueWochenraster`).
  `baueWochenraster` legt Tage als Spalten und die tatsaechlichen Startzeiten
  als Zeilen an; Termine, die sich zeitlich ueberschneiden, landen in derselben
  Zelle (nebeneinander, bei Platzmangel untereinander).
- **Oberflaeche:** Neue Komponente `src/components/wochenplan.tsx` mit
  Terminkarten (Kurs, Zeit, Trainer, Raum/Live-Stream, Belegung) und den
  gewohnten Aktionen (Mitglied: buchen/stornieren/Platz bestaetigen, Admin: Link
  zum Termin).
- **Aufgeraeumt:** Die alte Tagesansicht (`gruppiereNachTag`, `sortiereKursplan`)
  wurde samt Tests entfernt.
- **Tests:** `src/lib/kurstermine.test.ts` deckt Wochenberechnung, Raster und
  Ueberschneidungsgruppen ab.

## 2026-12-24 - Warteliste: Platz bestaetigen und kostenfreies Absagen (F-003/F-004)

- **Anlass:** (a) Ein nachgerueckter Wartelistenplatz liess sich nur im eigenen
  Profil bestaetigen, nicht im Kursplan. (b) Eine Wartelisten-Buchung kostete
  beim Absagen 8 EUR, obwohl nie ein fester Platz bestaetigt war.
- **Entscheidung:** Im Kursplan steht bei einer benachrichtigten
  Wartelisten-Buchung der Knopf "Platz bestaetigen" (dieselbe serverseitig
  abgesicherte Action wie im Profil, `wartelisteBestaetigenAction`).
  `ermittleStornoGebuehr` bekommt den Buchungsstatus und liefert fuer Status
  `wartend` immer 0. **Warum:** Wer nie einen festen Platz hatte, soll nichts
  zahlen; das passt zur Premium-Regel (dort ebenfalls kostenfrei).
- **Hinweis (SPEC):** Das ist eine Praezisierung von BR1 (Wartelisten
  ausgenommen); die SPEC.md wurde bewusst nicht geaendert.
- **Tests:** `src/lib/storno.test.ts` deckt den Wartelisten-Fall ab.

## 2026-12-24 - Mitgliederliste nach Tarif-Kacheln und Tarif in der Kopfzeile (F-001)

- **Anlass:** Die Mitgliederliste als Tabelle war wenig uebersichtlich; gewuenscht
  war eine Aufteilung nach den drei Tarifen, und der eigene Tarif soll oben
  rechts sichtbar sein.
- **Entscheidung:** Die Liste zeigt drei Kacheln (Basic, Plus, Premium). Beim
  Admin stehen oben die aktiven Mitglieder; darunter folgt - nur wenn es welche
  gibt - die Ueberschrift "Nicht aktive Tarife" mit denselben drei Kacheln fuer
  pausierte und geplante Mitgliedschaften. Die Anmeldeseite nutzt dieselben drei
  Kacheln mit allen Mitgliedern (jeder muss sich anmelden koennen). Die Kopfzeile
  zeigt neben dem Namen den aktuellen Tarif als Badge.
- **Regeln ohne Datenbank:** Neue Funktionen in `src/lib/mitgliedschaft.ts`
  (`istMitgliedschaftAktiv`, `gruppiereNachTarif`). Aktiv heisst: gueltige
  Mitgliedschaft mit Status `aktiv`; pausiert und geplant zaehlen als nicht aktiv.
- **Oberflaeche:** Neue Komponente `src/components/tarif-kacheln.tsx` (gemeinsame
  Kachel-Optik, Mitglieder-Darstellung kommt von der jeweiligen Seite).
- **Hinweis (Tooling):** Die Kopfzeile nutzt `new Date()` fuer den aktuellen
  Tarif; in Next 16 (Cache Components) ist dafuer ein `await connection()` noetig,
  sonst bricht das Prerender ab.
- **Tests:** `src/lib/mitgliedschaft.test.ts` deckt Aktiv-Erkennung und
  Tarif-Gruppierung ab.

## 2026-12-25 - No-Show erfassen und Kurs-Sperre verhaengen (Feature F-005)

- **Ablauf:** In der Terminseite eines vergangenen Kurses erfasst Lisa je
  gebuchtem Mitglied "Erschienen" oder "Nicht erschienen". Beim dritten No-Show
  in Folge wird das Mitglied fuer zwei Wochen gesperrt (BR5) und kann in der Zeit
  keinen Kurs buchen - in jedem Tarif.
- **Datenmodell:** `mitglied.no_show_zaehler` (Int, Default 0) kommt hinzu;
  `gesperrt_bis` gab es schon und wird jetzt genutzt. Migration
  `20261225081121_f005_noshow`. Kein neuer Buchungsstatus - das vorhandene
  `nicht_erschienen` wird verwendet.
- **Regeln ohne Datenbank:** `src/lib/noshow.ts` mit `istGesperrt` und
  `berechneNoShowFolge(verlauf)`. Zaehler und Sperre werden bei jeder Aenderung
  komplett aus dem Kursverlauf neu berechnet, nicht schrittweise fortgeschrieben:
  Zaehler = No-Shows am Ende des Verlaufs, ein Besuch setzt ihn auf 0; ab 3 in
  Folge Sperre fuer 14 Tage ab dem dritten No-Show. Faellt der Verlauf wieder
  unter die Grenze (z. B. nach einer Korrektur auf "erschienen"), wird
  `gesperrt_bis` wieder auf null gesetzt - die Sperre wird also mit aufgehoben.
  `pruefeBuchung` lehnt ein gesperrtes Mitglied mit dem Grund `mitglied_gesperrt`
  ab, noch vor den BR2-Pruefungen.
- **Verworfenes Vorgehen:** Der erste Wurf zaehlte schrittweise fort
  (`nachNoShow` +1, `nachBesuch` 0). Nach einer Korrektur blieb der Zaehler
  stehen bzw. eine nicht mehr begruendete Sperre bestehen; deshalb wurde auf das
  Neuberechnen aus dem Verlauf umgestellt.
- **SPEC-Annahmen:** Die Offenen Fragen der SPEC sagen: Studio und Live-Stream
  gesperrt, Videos erlaubt; Zaehler startet nach einem Besuch und nach der Sperre
  bei 0. Da der Kursplan nur reale Kurse kennt (Videos kommen mit F-006), sperrt
  die Regel jede Kursbuchung. Die SPEC.md wurde bewusst nicht geaendert.
- **Datenschicht/Actions:** `erfasseNoShow`/`erfasseBesuch` in
  `src/lib/buchungen.ts` schreiben nur den neuen Buchungsstatus und rufen dann
  `aktualisiereNoShow` auf, das den Verlauf des Mitglieds (vergangene Kurse)
  laedt und Zaehler und Sperre neu setzt (auch `gesperrt_bis = null`).
  `listeBuchungenFuerTermin` liefert die Anwesenheitsliste; die Server-Actions
  `noShowErfassenAction`/`besuchErfassenAction` sind admin-only.
- **Oberflaeche:** Die Terminseite zeigt bei vergangenen Kursen die Anwesenheit
  mit beiden Knoepfen und Badge; das Mitgliederprofil zeigt Sperr-Hinweis und
  No-Show-Zaehler; die Mitgliederliste ein "Gesperrt"-Badge.
- **Tests:** `src/lib/noshow.test.ts` deckt BR5 ab (fehlt/fehlt/erschienen -> 0,
  fehlt/erschienen/fehlt/fehlt -> 2, Korrektur eines No-Shows -> 3 mit Sperre und
  Aufheben); `src/lib/buchung.test.ts` prueft die Sperre bei der Buchung.


## 2026-12-26 - Videos mit Tarifzugang ansehen (Feature F-006)

- **Ablauf:** Ein Mitglied sieht im neuen Menuepunkt "Videos" genau die Videos,
  die sein Tarif freigibt (BR3): Basic keine, Plus die Mehrheit, Premium alle.
  Ein Klick oeffnet das Video; ohne Freigabe gibt es keinen Zugriff. Lisa kann
  Videos anlegen und wieder loeschen.
- **Datenmodell:** neue Tabellen `video` (titel, url, beschreibung) und
  `video_freigabe` (Video n:m Tarif, zusammengesetzter Schluessel) analog zu
  `trainer_qualifikation`. Migration `20261226071409_f006_videos`.
- **Keine echten Videos (Vorgabe):** `video.url` ist eine Annahme - es wird kein
  echtes Video eingebunden, sondern ein Platzhalter-Link (z. B.
  https://example.com/videos/yoga-1), der in der App als "Demo" gekennzeichnet
  ist.
- **Regeln ohne Datenbank:** `src/lib/videoFreigabe.ts` mit
  `istVideoFreigegeben`, `filtereVideosFuerTarif` und `videoZugriff`. Zugriff nur
  mit aktiver, nicht pausierter Mitgliedschaft (SPEC-Annahme analog "pausiert:
  nichts buchbar"); ohne Tarif oder bei Pause keine Videos. Basic (nie) und
  Premium (immer alle) sind im Code fest geregelt, nur die Plus-Freigabe ist
  datengetrieben (siehe die Nachtraege vom 2026-12-26).
- **Datenschicht/Actions:** `src/lib/videos.ts` (listeVideos, ladeVideo,
  legeVideoAn, loescheVideo); die Server-Actions `videoAnlegenAction` und
  `videoLoeschenAction` sind admin-only (`erfordereAdmin`).
- **Oberflaeche:** `/videos` (Karten; Plus sieht nur seine Freigaben, Premium
  alle, Admin alle mit Freigabe-Badges und Loeschen), `/videos/[id]` (Platzhalter-Link bzw.
  freundliche Sperrseite), `/videos/neu` (Admin-Formular mit Freigabe-Auswahl).
  Neuer Menuepunkt "Videos"; Bereiche "videos"/"videosBearbeiten" in
  `sitzung.ts` und Route in `proxy.ts`.
- **Seed:** fuenf Demo-Videos; der Seed setzt nur die Plus-Freigabe als
  Wahrheit neu. Premium sieht per Regel alle Videos, Basic keine.
- **Tests:** `src/lib/videoFreigabe.test.ts` deckt BR3 ab (Basic keine, Plus nur
  die freigegebenen, Premium alle; ein nur fuer Premium freigegebenes Video
  bleibt fuer Plus verborgen) und den Tarif-Zugriff (kein Tarif/pausiert/geplant
  -> keine Videos).

## 2026-12-26 - Nachtrag F-006: Basic erhaelt nie Videos

- **Anlass:** In der Freigabe-Auswahl liess sich "Basic" waehlen, obwohl BR3
  "Basic keine" vorgibt.
- **Entscheidung:** Basic ist jetzt hart gesperrt: `darfTarifVideosSehen`
  liefert fuer Basic immer false, `istVideoFreigegeben` prueft das zuerst. Ein
  Basic-Mitglied sieht damit kein Video, selbst wenn eine Freigabezeile fuer
  Basic existieren sollte. Im Anlege-Formular wird Basic gar nicht erst
  angeboten, die Action verwirft Basic-Freigaben zusaetzlich (auch bei
  manipulierten Requests). Der Menuepunkt "Videos" ist fuer Basic ausgeblendet.
- **Tests:** `src/lib/videoFreigabe.test.ts` prueft, dass Basic auch ein
  ausdruecklich fuer Basic freigegebenes Video nicht sieht.

## 2026-12-26 - Nachtrag F-006: Videos bearbeiten

- **Entscheidung:** Lisa kann ein Video jetzt auch bearbeiten. Neue Route
  `/videos/[id]/bearbeiten` (admin-only) mit demselben Formular wie beim Anlegen:
  `VideoFormular` ist wiederverwendbar (`aktion`, `startwerte`, `absendenLabel`,
  `abbrechenHref`). `videoAktualisierenAction` speichert Titel, Link und
  Beschreibung und setzt die Freigaben komplett neu (`aktualisiereVideo` mit
  `freigaben.deleteMany` + `create`). "Bearbeiten"-Knoepfe auf der Admin-Uebersicht
  und der Detailseite; die Route ist in `proxy.ts` admin-only abgesichert.

## 2026-12-26 - Nachtrag F-006: Premium sieht immer alle Videos

- **Anlass:** Ein nur fuer Plus freigegebenes Video war fuer Premium nicht
  sichtbar. BR3 sagt aber "Premium alle".
- **Entscheidung:** Die Regel in `src/lib/videoFreigabe.ts` behandelt Premium
  jetzt wie Basic als festen Fall: `TARIF_ALLE_VIDEOS`/`siehtAlleVideos` -
  Premium sieht immer alle Videos, unabhaengig von Freigabezeilen. Nur Plus ist
  eine echte Freigabe-Wahl (`istVideoFreigabeTarif`). Formular, Action und Seed
  speichern daher nur noch die Plus-Freigabe; die Admin-Anzeige leitet die
  sichtbaren Tarife ueber `sichtbareTarife` ab (Basic nie, Premium immer).
- **Tests:** `src/lib/videoFreigabe.test.ts` prueft, dass ein nur fuer Plus
  freigegebenes Video fuer Premium sichtbar bleibt und Premium auch Videos ohne
  Freigabezeile sieht.

## 2026-12-27 - Personal Training: Einzeltermin buchen (Feature F-007)

- **Ablauf:** Ein Mitglied bucht selbst einen Einzeltermin 1:1 bei einem Trainer
  (Trainer und Zeit); ein Admin kann fuer jedes Mitglied anlegen. Der Preis wird
  beim Buchen berechnet und am Termin gespeichert. Absagen ist moeglich; das
  Mitglied kann seinen Termin selbst als bezahlt markieren und wieder
  zuruecknehmen.
- **Datenmodell:** neue Tabelle `einzeltermin` (mitglied, trainer, beginn,
  dauerMinuten, preisCent, inklusive, status, bezahlstatus, gebuchtAm,
  storniertAm). `trainer.einzeltermin_preis` (Int, optional) kommt zurueck,
  `tarif.einzeltermine_inklusive_monat` gab es schon. Migration
  `20261227072138_f007_personal_training`.
- **Eigenes Modell statt Buchung:** `Buchung` haengt fest an einem Kurstermin;
  Personal Training ist 1:1 mit eigenem Preis. Deshalb eine eigene Tabelle.
- **PT1 - Preis am Trainer:** Tom 70 EUR, Marie 60 EUR pro Stunde (SPEC).
  Chris hat keinen Preis und bietet kein Personal Training an; das Formular
  zeigt nur Trainer mit Preis, die Action lehnt andere ab. Der Seed setzt die
  Preise.
- **PT2 - Premium inklusive:** Premium hat einen Einzeltermin pro Monat
  inklusive (`einzeltermine_inklusive_monat = 1`), weitere zum Trainerpreis.
  Gezaehlt werden die aktiven Inklusivtermine des Monats; sagt ein Premium-
  Mitglied seinen Inklusivtermin ab, wird der Platz wieder frei (Annahme).
- **PT3 - Bezahlstatus:** pro Termin `offen` oder `bezahlt`; ein Inklusivtermin
  startet bezahlt, ein kostenpflichtiger offen. Das Mitglied markiert den
  eigenen Termin per Knopf als bezahlt und nimmt es wieder zurueck, der Admin
  jeden Termin (serverseitige Rechtepruefung). Die Sammelansicht offener
  Betraege bleibt F-008.
- **Kein Kurslimit, keine No-Show-Sperre:** PT zaehlt nicht auf das Basic-
  Monatslimit (BR2) und nicht auf die No-Show-Sperre (BR5); Voraussetzung ist
  nur eine aktive, nicht pausierte Mitgliedschaft.
- **Trainer nicht doppelt:** Ein Einzeltermin darf sich mit keinem Gruppenkurs
  und keinem anderen Einzeltermin desselben Trainers ueberschneiden - in beide
  Richtungen (auch die Kursplan-Pruefung beruecksichtigt Einzeltermine).
- **Keine Stornogebuehr:** Anders als bei Kursen (BR1) kostet die Absage eines
  Einzeltermins nichts. Die SPEC nennt die Storno nur als Annahme unter "Offene
  Fragen" (gleiche 2-Stunden-Frist und Fixbetrag); diese Annahme wird hier
  bewusst nicht umgesetzt.
- **Regeln ohne Datenbank:** `src/lib/einzeltermin.ts` (Preis, Voraussetzungen,
  Ueberschneidung) ist rein und testbar; Datenzugriff in
  `src/lib/einzeltermine.ts`.
- **Oberflaeche:** Menuepunkt "Personal Training"; `/einzeltermine` (Liste mit
  Preis und Bezahlstatus) und `/einzeltermine/neu` (Formular). Bereiche
  "einzeltermine"/"einzeltermineBearbeiten" in `sitzung.ts`, Route in `proxy.ts`.
- **Tests:** `src/lib/einzeltermin.test.ts` deckt PT1, PT2 (inklusive "eine
  Absage gibt den Inklusivtermin frei"), PT3 und die Voraussetzungen bzw. die
  Trainer-Ueberschneidung ab.

## 2026-12-27 - Nachtrag F-007: Mitglied zahlt selbst, Buchung springt zur Liste

- **Bezahlstatus auch fuer Mitglieder:** Der Knopf "Bezahlen"/"Zuruecknehmen"
  steht jetzt auch dem Mitglied fuer den eigenen Termin zur Verfuegung, der
  Admin darf jeden. `bezahlstatusAendernAction` prueft die Zugehoerigkeit
  serverseitig ueber `darfBuchungStornieren` (Admin oder eigenes Mitglied).
  **Warum:** Offene Betraege soll das Mitglied selbst begleichen und wieder
  zuruecknehmen koennen, nicht nur Lisa.
- **Buchung springt zur Liste:** `redirect("/einzeltermine")` lag im
  `try/catch` von `einzelterminAnlegenAction`; Next wirft dafuer intern einen
  `NEXT_REDIRECT`, der als Fehlermeldung im Formular landete (der Termin wurde
  trotzdem angelegt). Der Redirect steht jetzt ausserhalb des `try/catch`.
  **Warum:** Nach dem Buchen soll die Liste erscheinen statt einer roten
  Fehlermeldung im selben Fenster.
- **Abgeloest durch F-008:** Der Bezahlvorgang gehoert fachlich zu F-008 und
  wurde dort ausgebaut (Uebersicht `/offene-betraege`). Die hier genannte Regel
  "der Admin darf jeden" gilt nicht mehr - bezahlen darf nur das Mitglied
  selbst, der Admin sieht nur zu (siehe F-008-Eintraege).

## 2026-12-27 - Personal Training: offene Betraege bezahlen (Feature F-008)

- **Ablauf:** Eine neue Uebersicht `/offene-betraege` zeigt die offenen
  Personal-Training-Betraege; ein Admin alle, ein Mitglied nur die eigenen. Ein
  Betrag laesst sich einzeln oder mit "Alle begleichen" je Mitglied begleichen.
- **Nur Personal Training:** PT3 nennt ausdruecklich Einzeltermine. Die
  Kurs-Stornogebuehr aus F-004 (BR1) kommt bewusst nicht mit hinein: die SPEC
  fuehrt fuer sie keinen Bezahlstatus, und AGENTS.md verbietet, mehrere Features
  auf einmal zu bauen. (Die Backlog-Entitaet "Buchung" ist ein loser Verweis aus
  der Zeit vor der eigenen Tabelle `Einzeltermin`.)
- **Umbau statt Neubau:** Der Bezahlvorgang war in der F-007-Session schon
  angelegt, gehoert fachlich aber zu F-008. Der Knopf ist aus der Liste
  `/einzeltermine` in die Uebersicht gewandert; die Liste zeigt nur noch den
  Status-Badge plus einen Hinweis mit Summe. Die Action liegt in
  `src/app/offene-betraege/actions.ts`.
- **bezahltAm:** neue Spalte `einzeltermin.bezahlt_am` (Migration
  `f008_offene_betraege`); setzt den Zeitstempel beim Bezahlen und leert ihn beim
  Zuruecknehmen.
- **Regeln ohne Datenbank:** `src/lib/offeneBetraege.ts` (istOffenerBetrag,
  Summe, Gruppierung, darfBezahlen) ist rein und testbar; Datenzugriff in
  `src/lib/einzeltermine.ts` (listeOffeneBetraege, begleicheOffeneBetraege).
- **Rollen/Rechte:** Bezahlen darf nur das Mitglied selbst; der Admin sieht die
  offenen Betraege nur (serverseitige Pruefung in der Action). Neuer Bereich
  "offeneBetraege" in `sitzung.ts`, eigener Menuepunkt und Route in `proxy.ts`.
- **Tests:** `src/lib/offeneBetraege.test.ts` deckt PT3 ab (offen/bezahlt/
  inklusive/storniert, Summe, Gruppierung, Rechtepruefung).

## 2026-12-27 - Nachtrag F-008: Admin sieht offene Betraege nur

- **Anlass:** Zuerst durfte auch der Admin jeden Betrag als bezahlt markieren.
  Lisa soll offene Betraege aber nur sehen, nicht fuer die Mitglieder bezahlen.
- **Entscheidung:** `darfBezahlen` in `src/lib/offeneBetraege.ts` erlaubt nur
  noch dem Mitglied den eigenen Betrag; ein Admin wird immer abgelehnt. In der
  Uebersicht `/offene-betraege` blendet die Seite fuer den Admin die
  Aktions-Spalte und "Alle begleichen" aus (die Rechtepruefung greift
  serverseitig).
- **Warum:** Die Zahlung leistet das Mitglied selbst; so bleibt der Bezahlstatus
  eine Angabe des Mitglieds und Lisa kann fremde Zahlungen nicht versehentlich
  setzen.
- **Tests:** `src/lib/offeneBetraege.test.ts` prueft, dass ein Admin nicht
  bezahlen darf und ein Mitglied nur den eigenen Betrag.
