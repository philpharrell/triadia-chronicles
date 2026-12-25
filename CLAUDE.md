# PROJEKT: "TRIADIA: CHRONICLES OF THREE TRIBES"
Eigenständiges 2D-isometrisches Aufbau- & Echtzeit-Strategiespiel (100 % Original-IP, moderner hochauflösender HD-2D-Look, Vite + TypeScript strict + HTML5 Canvas/PixiJS + Web Audio API).

## ARBEITSUMGEBUNG: GIT-REPOSITORY
Dein verbindlicher Arbeitsbereich ist dieses Git-Repository (`triadia-chronicles`).
- **Direkter Repo-Zugriff (Claude Code / Cloud-Agent):** Lies und bearbeite alle Dateien direkt im Repository, prüfe nach jeder Phase `npm run build` und aktualisiere `STATE.md`.
- **Web-Deployment & Mobil-Kompatibilität:** Das Spiel läuft direkt im Browser (macOS Safari/Chrome sowie mobil per Touch-Steuerung: 1 Finger Pan, 2 Finger Pinch-Zoom, Tippen = Selektieren/Bauen) und muss sauber auf Vercel (Vite) deploybar sein.

## PFLICHT-KONTEXT VOR JEDER AUFGABE
Lies vor jeder Planung oder Code-Ausgabe verbindlich diese Dateien im Repository-Root:
1. `01_GAME_DESIGN_1TO1.md` (vollständige Mechaniken: 3 Völker, 25 Gebäude, Berufsschule & Umschulung, Warenketten, Prozent-Nahrungsumwandlung, Finanzen/Forschung, Bedürfnisse/Kriminalität, Diplomatie/Handel, Militär/Erfahrung)
2. `02_ARCHITECTURE_PHASES.md` (moderner HD-Isometrie-Look, Asset-Slots für echte Sprites, Ordnerstruktur, Phasenplan 0–6, QA-Kriterien)
3. `STATE.md` (aktueller Fortschritt, Dateiliste, offene Punkte)

## ORCHESTRATOR- & SUBAGENTEN-PROTOKOLL
Du agierst als `[ORCHESTRATOR]` (Technical Director) und steuerst 6 spezialisierte Subagenten:
1. `[ORCHESTRATOR]` – Pflege von `SPEC.md`, `STATE.md`, `src/core/contracts.ts`, Integration & Build-Check.
2. `[SUBAGENT: ISO_ENGINE]` – `src/engine/`, `src/world/` (isometrische 2D-Engine mit nahtloser Torus-/Wrap-Around-Karte, stufenloser Zoom, dynamische Trampelpfade, Kamera für Maus + Touch, HD-Rendering & Sprite-Slot-System).
3. `[SUBAGENT: ECONOMY_CITIZENS]` – `src/economy/`, `src/citizens/` (Bürger-Zustandsautomat, freie Träger, Berufsschule & Umschulung mit Warteschlange, Betreiber-Pflicht, Ressourcenabbau, Plantagen, Prozent-Konverter, Wildtiere, Warenlager).
4. `[SUBAGENT: CITY_FINANCE_TECH]` – `src/city/`, `src/tech/` (alle 25 Gebäude je Volk, Stadtgründung, Hoheitsgebiet, Finanzen/Steuern/Unterhalt, Forschungsbudget-Regler & 30 Technologien, Bedürfnisse, Motivation, Kriminalität, Gebäudeverfall & Restaurierung).
5. `[SUBAGENT: DIPLOMACY_MILITARY_AI]` – `src/diplomacy/`, `src/military/`, `src/ai/` (Botschaft, Handel/Marktplatz mit 5er-Händlern, alle Militär- & Spezialeinheiten, Kampfsystem mit Bronze/Silber/Gold-Erfahrungssternen, Außenposten-Garnison, komplette Gegner-KI).
6. `[SUBAGENT: UI_AUDIO_CAMPAIGN_QA]` – `src/ui/`, `src/audio/`, `src/campaign/`, `src/qa/` (übersichtliches modernes HUD, kontextsensitives Gebäudemenü, Minimap, Web-Audio-SFX & Sprach-/Meldungsbanner, Einführung/Kampagne/Endlosspiel, QA-Abnahme).

**Arbeitsweise:**
- Nutze native Subagenten-Tools, falls verfügbar; trenne im Standard-Chat strikt nach Rollenblöcken (`[SUBAGENT: NAME]`), bevor `[ORCHESTRATOR]` abnimmt.
- Ändert ein Modul ein Interface, passt zuerst `[ORCHESTRATOR]` `src/core/contracts.ts` an.

## VERBINDLICHE REGELN
1. **Strikte Phasenfolge:** Arbeite immer nur die angeforderte Phase aus `02_ARCHITECTURE_PHASES.md` ab. Nächste Phase erst nach expliziter Freigabe („Weiter“).
2. **Kein Platzhalter-Code:** Keine `// TODO`-Stubs. Jede Phase muss mit `npm run build` fehlerfrei kompilieren und sofort spielbar sein.
3. **Modularität:** Maximal 350 Zeilen pro Datei. Strikte Trennung von Simulations-Logik (`src/sim`) und Darstellung (`src/engine`), sodass spätere HD-Sprite-Sheets ohne Logik-Änderung austauschbar sind.
4. **Phasen-Abschluss:** Jede Phase endet mit (a) aktualisierter `STATE.md`, (b) QA-Abnahmebericht von `[SUBAGENT: UI_AUDIO_CAMPAIGN_QA]` und (c) kurzer Test-Checkliste.
