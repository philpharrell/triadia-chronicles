# STATE.md – Projektstatus

- **Projekt:** Triadia: Chronicles of Three Tribes
- **Aktuelle Phase:** Phase 0 bis 3 umgesetzt. Als Nächstes Phils Vorgaben für die drei Völker, dann Phase 4 nach Phils „Weiter“.
- **Letzter Build-Check:** `npx tsc --noEmit` und `npm run build` fehlerfrei, `npm test` alle 766 Tests bestanden, verteilt auf zwei Läufe, weil der schlafende Mac Zeitlimits auslöste (28.12.2026)
- **QA-Berichte:** `docs/qa/phase-3.md`, `docs/qa/phase-2-nachbesserung.md`, `docs/qa/phase-2.md`, `docs/qa/phase-1.md`
- **Spielregeln der Simulation:** `SPEC.md`, Abschnitte „Phase 2“ und „Phase 3“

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

## Module
| Ordner | Inhalt | Zuständig |
|---|---|---|
| `src/core/` | Verträge, Konfiguration, Hauptschleife, Auswahl, Torus- und Iso-Mathematik | ORCHESTRATOR |
| `src/sim/` | Kopflose Simulation, führt die Fachmodule zusammen | ORCHESTRATOR |
| `src/world/`, `src/engine/`, `src/assets/`, `vite/` | Karte, Pfade, Nebel, Renderer, Kamera, Eingabe, Grafiken | ISO_ENGINE |
| `src/citizens/` | Bürger, Arbeitsaufträge in `jobs/`, Wegsuche, Laufbefehle | ECONOMY_CITIZENS |
| `src/economy/` | Lager, Schule, Plantagen, Bevölkerung, Rohstoffe, Wildtiere, Kriminalität, Luxusgüter | ECONOMY_CITIZENS |
| `src/city/` | Spielstart, Städte, Gründung, Bauplätze, Baustellen, Abriss, Betrieb, Finanzen, Stimmung, Verfall | CITY_FINANCE_TECH |
| `src/tech/` | Forschung und Warteschlange | CITY_FINANCE_TECH |
| `src/data/` | Kataloge für Völker, Gebäude, Berufe, Technologien, Einheiten, gemeinsame Regelwerte | CITY_FINANCE_TECH |
| `src/ui/`, `src/qa/`, `docs/qa/` | HUD, automatische Tests, Berichte | UI_AUDIO_CAMPAIGN_QA |

`DIPLOMACY_MILITARY_AI` hat bis Phase 4 keine Aufgaben.

## Bewusst noch nicht enthalten
Handel und Militär (Phase 4), Gegner-KI (Phase 5), Ton und Kampagne (Phase 6).

## Offene Punkte
- **Auf echten Geräten prüfen:** Safari auf dem Mac, Trackpad und Maus, danach iPhone.
- **Spielbalance:** Kosten, Bauzeiten, Hunger, Überfälle und Nachwachsen sind erste Werte. Die Nahrung ist nach Messungen in 24 Welten eingestellt, siehe QA-Bericht zur Nachbesserung. Sie stehen in `src/data/` und als Konstanten am Anfang der Fachmodule.
- **Mehrere Baustellen:** Material geht zuerst an die älteste Baustelle, neuere können warten.
- **Forschungszeiten:** Der ganze Baum dauert in der Simulation etwa zwei Stunden Spielzeit. Ob sich das gut anfühlt, zeigt erst das Spielen.
- **Phase 4:** `UNIT_REQUIRED_TECH` in `src/data/units.ts` trennt Basis- und Eliteeinheiten; dieses Feld in `UnitDef` übernehmen. Die Sylvaris haben vor `eliteTraining` keine Nahkämpferin.

- **Fremde Reiche:** `CityService.place` prüft nicht, wem die Stadt gehört. Vor der Gegner-KI ergänzen.

## Nächster Schritt
Phils Vorgaben vom 27.12.2026 als eigener Pull Request: neue Figuren je Volk, Goldhonig und Honigmet für die Khitari, drei Volksboni, sechs Bilder in `public/assets/art/`.

## Test-Checkliste
Die Testliste für Phase 3 steht am Ende von `docs/qa/phase-3.md`, ältere Listen in den Berichten daneben.
