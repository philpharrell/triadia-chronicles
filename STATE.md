# STATE.md – Projektstatus

- **Projekt:** Triadia: Chronicles of Three Tribes
- **Aktuelle Phase:** Phase 0, 1 und 2 umgesetzt, Phase 2 nach Phils Test nachgebessert. Phase 3 beginnt erst nach Phils „Weiter“.
- **Letzter Build-Check:** `npx tsc --noEmit` und `npm run build` fehlerfrei, `npm test` 636 von 636 Tests bestanden (26.12.2026)
- **QA-Berichte:** `docs/qa/phase-2-nachbesserung.md`, `docs/qa/phase-2.md`, `docs/qa/phase-1.md`
- **Spielregeln der Simulation:** `SPEC.md`, Abschnitt „Phase 2“

## Fertig

### Phase 0
- Vite 8, TypeScript 7 (strict), PixiJS 8, Vitest; `SPEC.md` mit den technischen Entscheidungen
- Verträge in `src/core/contracts.ts` (Teile in `src/core/contracts/`)
- Kataloge in `src/data/`: 3 Völker, 25 Gebäude, 30 Technologien, 24 Einheiten

### Phase 1
- Torus-Welt mit 72 × 72 Kacheln (`?seed=123` in der Adresse wählt eine feste Welt), HD-Darstellung, Trampelpfade, Nebel des Krieges, Minimap
- Desktop-First-Bedienung für MacBook, Touch als schlanker Ersatz
- PNG-Sprites per Drop-in, Anleitung in `public/assets/README.md`
- Der Look aus Phase 1 ist verbindliche Design-Referenz für alle weiteren Phasen

### Phase 2
- **Spielstart:** Rathaus, kleines Wohnhaus und Schule, 6 Bürger, kleines Startlager
- **Bauwesen:** Bau-Modus im erkundeten Hoheitsgebiet mit grüner und roter Vorschau, Baustellen in Stufen, Träger liefern, Baumeister bauen, Abriss hinterlässt Bauschutt zum Einsammeln
- **Gebäude in drei Baustilen:** Rathaus, kleines Wohnhaus, Schule (Khitari: Verpuppungsstätte), Lagerhaus, Spezial-Plantage, Spähturm
- **Bürger:** freie Träger, Baumeister, Holzfäller, Steinmetz, Jäger, Plantagenbauer, Späher; Ausbildung und Umschulung mit Warteschlange je Schule; neue Träger bei genug Wohnraum und Nahrung
- **Wirtschaft:** Betreiber-Pflicht, Plantagen mit 9 Beeten, Wildtiere als Plage und Beute, Lagerkapazität, Konverter von 0 bis 100 % und Sofort-Umwandeln, Steuern und Unterhalt
- **HUD:** Ressourcen-Leiste, Baumenü, Menüs für Schule, Lager und Gebäude, Ereignis-Ticker mit Sprung zum Ort, Chronik; Völker-Umschalter als kleines Symbol neben der Hilfe
- **Nach Phils Test:** Baumaterial liegt räumlich hinter der vorderen Leine; Betreiber lassen sich im Gebäudemenü zuweisen, ersetzen und abziehen; Einstellungen (Zahnrad oder E) mit Schalter für die automatische Zuweisung; ein Klick auf eine Ware oben erklärt Herkunft, Zweck und Menge; Beeren sind knapper, ein wachsendes Dorf braucht Jäger oder Plantage
- **Figuren:** Bürger etwa 15 % größer, mit Berufskleidung, Werkzeug und sichtbar getragener Ware

## Module
| Ordner | Inhalt | Zuständig |
|---|---|---|
| `src/core/` | Verträge, Konfiguration, Hauptschleife, Auswahl, Torus- und Iso-Mathematik | ORCHESTRATOR |
| `src/sim/` | Kopflose Simulation, führt die Fachmodule zusammen | ORCHESTRATOR |
| `src/world/`, `src/engine/`, `src/assets/`, `vite/` | Karte, Pfade, Nebel, Renderer, Kamera, Eingabe, Grafiken | ISO_ENGINE |
| `src/citizens/` | Bürger, Arbeitsaufträge in `jobs/`, Wegsuche, Laufbefehle | ECONOMY_CITIZENS |
| `src/economy/` | Lager, Schule, Plantagen, Bevölkerung, Rohstoffe, Wildtiere | ECONOMY_CITIZENS |
| `src/city/` | Spielstart, Bauplätze, Baustellen, Abriss, Betrieb, Finanzen | CITY_FINANCE_TECH |
| `src/data/` | Kataloge für Völker, Gebäude, Berufe, Technologien, Einheiten, gemeinsame Regelwerte | CITY_FINANCE_TECH |
| `src/ui/`, `src/qa/`, `docs/qa/` | HUD, automatische Tests, Berichte | UI_AUDIO_CAMPAIGN_QA |

`DIPLOMACY_MILITARY_AI` hat bis Phase 4 keine Aufgaben.

## Bewusst noch nicht enthalten
Forschung, Motivation, Bank und weitere Städte (Phase 3), Handel und Militär (Phase 4), Gegner-KI (Phase 5), Ton und Kampagne (Phase 6). `requiresTech` im Katalog wird bis Phase 3 nicht geprüft.

## Offene Punkte
- **Auf echten Geräten prüfen:** Safari auf dem Mac, Trackpad und Maus, danach iPhone.
- **Spielbalance:** Kosten, Bauzeiten, Hunger, Überfälle und Nachwachsen sind erste Werte. Die Nahrung ist nach Messungen in 24 Welten eingestellt, siehe QA-Bericht zur Nachbesserung. Sie stehen in `src/data/` und als Konstanten am Anfang der Fachmodule.
- **Mehrere Baustellen:** Material geht zuerst an die älteste Baustelle, neuere können warten.
- **Phase 3:** `foraging` und `restoration` beschreiben Boni ohne eigenes Feld in `TechDef`; Vertrag vor der Umsetzung ergänzen.
- **Phase 4:** `UNIT_REQUIRED_TECH` in `src/data/units.ts` trennt Basis- und Eliteeinheiten; dieses Feld in `UnitDef` übernehmen. Die Sylvaris haben vor `eliteTraining` keine Nahkämpferin.

## Nächster Schritt
Phils Test anhand der Checkliste unten, danach „Weiter“ für Phase 3.

## Test-Checkliste Phase 2
Für die Nachbesserung gibt es eine eigene Liste mit sechs Schritten in `docs/qa/phase-2-nachbesserung.md`.

Zuerst in Safari, dann in Chrome:
1. **Bauen:** B drücken, Lagerhaus wählen. Über dem Rathaus ist die Vorschau rot, auf freier Wiese grün. Ein Klick beginnt den Bau.
2. **Baustelle:** zusehen, wie Träger Holz und Stein bringen und der Baumeister das Haus hochzieht. Danach steht im Lager 50 statt 25.
3. **Schule:** anklicken und nacheinander Steinmetz, Jäger und Plantagenbauer ausbilden. Die Warteschlange zeigt den Fortschritt in Prozent.
4. **Umschulung:** in der Schule oben „Holzfäller“ wählen und einen anderen Beruf anklicken.
5. **Betreiber:** Plantage bauen, bevor es einen Plantagenbauer gibt. Erst kommt „Dem Gebäude fehlt ein Betreiber“, nach der Ausbildung „Ein Gebäude hat seinen Betrieb aufgenommen“.
6. **Wildtiere:** ohne Jäger warten, bis Tiere die Plantage leer fressen, dann einen Jäger ausbilden.
7. **Konverter:** Rathaus oder Lagerhaus anklicken, Regler verschieben, „Sofort umwandeln“ drücken. Aus 1 Pilz werden 2 Nahrung.
8. **Abriss:** Lagerhaus pausieren, fortsetzen und abreißen. Der Bauschutt wird eingesammelt.
9. **Ticker:** eine Meldung anklicken, die Karte springt zum Ort.
10. **Völker:** mit V durch Azurier, Sylvaris und Khitari wechseln und Berufe, Waren und Baustellen vergleichen.
