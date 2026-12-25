# STATE.md – Projektstatus

- **Projekt:** Triadia: Chronicles of Three Tribes
- **Aktuelle Phase:** Phase 0 und Phase 1 umgesetzt. Phase 2 beginnt erst nach Phils „Weiter“.
- **Letzter Build-Check:** `npm run build` fehlerfrei, `npm test` 171 von 171 Tests bestanden (25.12.2026)
- **QA-Bericht:** `docs/qa/phase-1.md`

## Fertig

### Phase 0
- Vite 8, TypeScript 7 (strict), PixiJS 8, Vitest; `SPEC.md` mit den technischen Entscheidungen
- Verträge in `src/core/contracts.ts` (Teile in `src/core/contracts/`)
- Kataloge in `src/data/`: 3 Völker, 25 Gebäude, 30 Technologien, 24 Einheiten

### Phase 1
- Torus-Welt mit 72 × 72 Kacheln: Wiesen, Wälder, Felsen, Seen, Bäche, Beeren (`?seed=123` in der Adresse wählt eine feste Welt)
- HD-Darstellung mit Retina-Auflösung, Schatten, bewegtem Wasser, Bäumen, Rauch, Licht und Fahnen
- Desktop-First-Bedienung für MacBook: Linksklick, Auswahlrahmen, Laufbefehle und Kontextmenü per Rechtsklick, Hover-Tooltips, Trackpad, WASD und Hotkeys (Liste im Spiel unter „?“); Touch als schlanker Ersatz
- Trampelpfade, Nebel des Krieges, 26 Wildtiere, 14 Vorschaubürger mit Laufwegen, die Befehle befolgen
- Vorschaudorf mit 8 Gebäuden, umschaltbar zwischen den drei Baustilen
- Breites HUD: Tempo, Minimap, Auswahl- und Gruppenmenü, Dorfübersicht, Meldungen, Steuerungshilfe
- PNG-Sprites per Drop-in, Anleitung in `public/assets/README.md`

## Module
| Ordner | Inhalt | Zuständig |
|---|---|---|
| `src/core/` | Verträge, Konfiguration, Hauptschleife, Torus- und Iso-Mathematik | ORCHESTRATOR |
| `src/sim/` | Kopflose Simulation, führt die Fachmodule zusammen | ORCHESTRATOR |
| `src/world/`, `src/engine/`, `src/assets/`, `vite/` | Karte, Pfade, Nebel, Renderer, Kamera, Eingabe, Grafiken | ISO_ENGINE |
| `src/economy/`, `src/citizens/` | Wildtiere, Bürgerwege, Laufbefehle, Wegsuche | ECONOMY_CITIZENS |
| `src/data/`, `src/city/` | Kataloge, Vorschaudorf | CITY_FINANCE_TECH |
| `src/ui/`, `src/qa/`, `docs/qa/` | HUD, automatische Tests, Berichte | UI_AUDIO_CAMPAIGN_QA |

`DIPLOMACY_MILITARY_AI` hat in Phase 0 und 1 keine Aufgaben.

## Bewusst noch nicht enthalten
Bauen, echte Berufe, Lager und Warenfluss (Phase 2). Die Bürger laufen nur zur Vorschau und verändern keine Bestände. Ton folgt in Phase 6.

## Offene Punkte
- **Auf echten Geräten prüfen:** Safari auf dem Mac, Trackpad und Maus, danach iPhone.
- **Phase 2:** Vorschaudorf und Vorschaubürger durch echten Spielstart und Bürgerlogik ersetzen.
- **Phase 3:** `foraging` und `restoration` beschreiben Boni ohne eigenes Feld in `TechDef`; Vertrag vor der Umsetzung ergänzen.
- **Phase 4:** `UNIT_REQUIRED_TECH` in `src/data/units.ts` trennt Basis- und Eliteeinheiten; dieses Feld in `UnitDef` übernehmen. Die Sylvaris haben vor `eliteTraining` keine Nahkämpferin.

## Nächster Schritt
Phils Test anhand der Checkliste unten, danach „Weiter“ für Phase 2.

## Test-Checkliste Phase 1
Zuerst in Safari, dann in Chrome:
1. **Karte:** mit zwei Fingern auf dem Trackpad, WASD oder gedrückter rechter Maustaste bewegen, bis das Dorf wieder auftaucht. Keine Kante, kein Sprung.
2. **Zoom:** Pinch auf dem Trackpad und Mausrad.
3. **Auswahl:** Bürger anklicken, mit links einen Rahmen ziehen, mit Umschalt ergänzen, Doppelklick auf einen Beruf.
4. **Befehle:** Gruppe per Rechtsklick auf Wiese, Baum und Gebäude schicken, auch während der Pause.
5. **Kontextmenü:** Escape drücken, dann Rechtsklick auf ein Gebäude.
6. **Tooltips und Hotkeys:** über Gebäude, Tiere und Knöpfe fahren. Leertaste, 1 bis 3, H, F, B und Tab ausprobieren.
7. **Baustile:** Azurier, Sylvaris und Khitari vergleichen.
8. **Trampelpfade:** etwa eine halbe Minute bei 4× warten.
9. **Neue Welt:** Knopf zweimal drücken, eine andere Karte erscheint.
10. **iPhone (Nebensache):** ein Finger schiebt, zwei Finger zoomen, Tippen wählt aus.
