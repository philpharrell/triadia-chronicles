# STATE.md – Projektstatus

- **Projekt:** Triadia: Chronicles of Three Tribes
- **Aktuelle Phase:** Phase 0 bis 4 umgesetzt. Phase 5 nach Phils „Weiter“.
- **Letzter Build-Check:** `npx tsc --noEmit` und `npm run build` fehlerfrei, `npm test` alle 1139 Tests bestanden, verteilt auf drei Läufe (29.12.2026)
- **QA-Berichte:** `docs/qa/phase-4-nachbesserung.md`, `docs/qa/phase-4.md`, `docs/qa/voelker.md`, `docs/qa/phase-3.md`, `docs/qa/phase-2-nachbesserung.md`, `docs/qa/phase-2.md`, `docs/qa/phase-1.md`
- **Spielregeln der Simulation:** `SPEC.md`, Abschnitte „Phase 2“, „Phase 3“, „Völker“ und „Phase 4“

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

### Phase 3
- **Reiche und Städte:** Kasse und Forschung je Volk, Lager, Bürger und Stimmung je Stadt. Stadtgründer gründen neue Städte, Bürger können umziehen. Das Stadtgebiet wächst mit den Einwohnern.
- **Forschung:** Labor mit Gelehrtem, Budget-Regler, Baum mit 30 Technologien und Warteschlange. Gebäude und Berufe müssen erforscht sein.
- **Zehn neue Gebäude je Volk:** Großes Wohnhaus, Labor, Wirtshaus, Zeitungsstand, Polizei, Luxus-Fabrik, Tempel, Bank, Theater, Bibliothek
- **Stimmung:** Motivation mit benannten Ursachen, Wünsche der Bevölkerung, Luxusgüter
- **Kriminalität:** Kriminelle stehlen und beschädigen, Polizisten gehen Streife und fangen sie
- **Verfall:** sichtbar in Stufen, Restaurieren einzeln oder für die ganze Stadt
- **HUD:** Übersicht mit „Das hilft jetzt“ (U), Forschung (T), Stadtwechsel (N), gruppiertes Baumenü
- **Nahrung:** Beeren allein reichen für ein kleines Dorf, wachsende Dörfer brauchen Jäger und Plantagen

### Völker (Phils Vorgaben vom 27.12.2026)
- **Figuren:** alle Berufe je Volk neu gezeichnet und 18 % größer. Azurier klein und stämmig, Sylvaris schlanke Waldkriegerinnen, Khitari Insektoide mit Fühlern und Flügeln.
- **Khitari:** Wabenfarm mit Goldhonig, Met-Brauerei mit Honigmet, Summhalle, dazu passende Gebäude, Waren und Symbole
- **Volksboni:** `NationDef.bonus` in `src/data/nations.ts`, im Spiel erklärt in der Völkerkarte (Fähnchen unten rechts)
- **Große Bilder:** sechs Artworks in `public/assets/art/`, eingebunden über `src/assets/artRegistry.ts`. Benutzt werden bisher der Ladebildschirm und die drei Völkerbilder. Übersicht und Abendbild liegen für Völkerwahl, Sieg und Kampagne bereit.

### Phase 4
- **Nachbarn:** zwei Nachbarvölker auf einer Karte mit 96 × 96 Kacheln, einfaches Verhalten in `src/ai/` (Haushalt, Handel, Garnison, Überfälle, Angebote)
- **Handel:** Marktplatz mit Einkauf, Verkauf, Grenzen und Preis je Ware. Händler laufen mit bis zu 5 Stück. Fremde Genussmittel heben die Stimmung.
- **Diplomatie:** Botschaft mit Diplomat, Frieden, Waffenstillstand und Krieg, Angebote in beide Richtungen
- **Militär:** Mine, Waffenschmiede, Kaserne, zwei Außenposten, Farm oder Werkstatt, Magierturm; 24 Einheiten, Sterne, Heilung, Saboteure, Patrouille, Fokusfeuer, Sieg und Niederlage
- **Volksboni vollständig:** `ranged` gilt auch für Fernkämpferinnen, `carrierSpeed` auch für Händler
- **Nach Phils Test zu Phase 3:** Gebäude drehen (R), Gold je Spielminute in Alltagsworten, Gesperrtes zeigt die fehlende Forschung, Zeiten neu abgestimmt, Volk wechseln heißt neues Spiel
- **Nachbesserung vom 29.12.2026:** Figuren, Einheiten und Tiere neu gemalt und aus der Nähe feiner (`src/assets/figures/`, `near.ts`), einzelne Bäume und Felsen wegräumen (`src/core/clearing.ts`, `src/economy/clearing.ts`), jedes Funktionsgebäude öffnet seine Aufgabe (`src/ui/functionContent.ts`), Zielberuf bei Schülern, Bauen Wand an Wand, längere und deutlich verschiedene Bau- und Ausbildungszeiten

## Phils Entscheidungen
- Genau ein Betreiber je Gebäude, keine Ausbaustufen des Rathauses. Nichts über den ursprünglichen Plan hinaus, ohne Phil vorher zu fragen.

## Module
| Ordner | Inhalt | Zuständig |
|---|---|---|
| `src/core/` | Verträge, Konfiguration, Hauptschleife, Auswahl, Torus- und Iso-Mathematik | ORCHESTRATOR |
| `src/sim/` | Kopflose Simulation, führt die Fachmodule zusammen | ORCHESTRATOR |
| `src/world/`, `src/engine/`, `src/assets/`, `vite/` | Karte, Pfade, Nebel, Renderer, Kamera, Eingabe, Grafiken | ISO_ENGINE |
| `src/citizens/` | Bürger, Arbeitsaufträge in `jobs/`, Wegsuche, Laufbefehle | ECONOMY_CITIZENS |
| `src/economy/` | Lager, Schule, Plantagen, Bevölkerung, Rohstoffe, Wildtiere, Kriminalität, Luxusgüter, Handel, Mine und Schmiede | ECONOMY_CITIZENS |
| `src/city/` | Spielstart, Städte, Gründung, Bauplätze, Baustellen, Abriss, Betrieb, Finanzen, Stimmung, Verfall | CITY_FINANCE_TECH |
| `src/tech/` | Forschung und Warteschlange | CITY_FINANCE_TECH |
| `src/data/` | Kataloge für Völker, Gebäude, Berufe, Technologien, Einheiten, gemeinsame Regelwerte | CITY_FINANCE_TECH |
| `src/military/`, `src/diplomacy/`, `src/ai/` | Einheiten, Kampf, Außenposten, Verhältnisse, Verhalten der Nachbarn | DIPLOMACY_MILITARY_AI |
| `src/ui/`, `src/qa/`, `docs/qa/` | HUD, automatische Tests, Berichte | UI_AUDIO_CAMPAIGN_QA |

## Bewusst noch nicht enthalten
Vollständige Gegner-KI, Hauptmenü mit Völkerwahl, Einführung, Kampagne, Endlosspiel und Speichern (Phase 5), Ton und Feinschliff (Phase 6).

## Offene Punkte
- **Auf echten Geräten prüfen:** Safari auf dem Mac, Trackpad und Maus, danach iPhone.
- **Spielbalance:** Kosten, Bauzeiten, Hunger, Überfälle und Nachwachsen sind erste Werte. Die Nahrung ist nach Messungen in 24 Welten eingestellt, siehe QA-Bericht zur Nachbesserung. Sie stehen in `src/data/` und als Konstanten am Anfang der Fachmodule.
- **Mehrere Baustellen:** Material geht zuerst an die älteste Baustelle, neuere können warten.
- **Forschungszeiten:** In der Simulation kommt die erste Technologie nach etwa 4 Minuten, das Wirtshaus nach 10, der Marktplatz nach 17 bis 18, die ersten Truppen nach 34 bis 36, der ganze Baum nach 75 bis 80. Gemessen ohne Handel und Krieg. Phil will die Zeiten später von einem anderen Modell gegenprüfen lassen.
- **Eingänge nach hinten:** erst in Phase 6 und nur, wenn Phil sie noch möchte.

## Nächster Schritt
Phase 5 (Gegner-KI, Hauptmenü mit Völkerwahl, Einführung, Kampagne, Endlosspiel, Speichern), sobald Phil „Weiter“ sagt.

## Test-Checkliste
Die Testlisten stehen am Ende von `docs/qa/phase-4-nachbesserung.md`, `docs/qa/phase-4.md` und `docs/qa/voelker.md`, ältere Listen in den Berichten daneben.
