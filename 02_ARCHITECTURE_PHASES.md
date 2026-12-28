# 02 – MODERNE HD-2D-ISOMETRIE-ARCHITEKTUR & PHASENPLAN

## A. Tech-Stack & Visuelle Richtung
- **Core:** Vite + TypeScript (strict mode) + HTML5 Canvas 2D / PixiJS (WebGL2 mit HiDPI/Retina `devicePixelRatio` für gestochen scharfe Darstellung auf MacBook & iPhone).
- **Grafikstil (Modernes HD-2D-Isometrie-Remaster):**
  - Kein verpixelter 90er-Matsch und keine langweiligen farbigen Rechtecke: Warme, detailreiche, modern illustrierte isometrische Grafik mit weichen Bodenschatten, sanft wogenden Bäumen, Rauch aus Schornsteinen, drehenden Mühlen, blinkenden Fackeln, animierten laufenden Bürgern mit sichtbaren Werkzeugen/Waren auf dem Rücken und klar lesbaren Zustands-Icons über Gebäuden.
  - **Zweistufiges Asset-System:**
    1. *Prozedurale HD-Canvas-Texturen & Vektor-Sprites* direkt ab Phase 1 (sofort schön und komplett ohne externe Downloads lauffähig).
    2. *Saubere Asset-Registry (`src/assets/spriteRegistry.ts`):* Jedes Gebäude, Terrain-Tile und jede Einheit prüft automatisch, ob ein echtes hochauflösendes PNG-Sprite in `public/assets/...` liegt – so können später extern erzeugte HD-Sprites (z. B. via KI-Bildgenerator) per Drop-in ohne eine Zeile Code-Änderung eingebunden werden!
- **Audio:** Web Audio API – fröhliche, unaufdringliche mittelalterlich-verspielte Ambient-Klänge, Bau-Hämmern, Holzhacken, Münzklimpern, Forschungs-Glocke, Horn bei Angriff, lustige Klick-Sounds.

## B. Modulare Ordnerstruktur & Eigentümerschaft
- `src/core/` (`[ORCHESTRATOR]`): `contracts.ts`, `GameEngine.ts`, `EventBus.ts`, `SaveSystem.ts`, `Config.ts`
- `src/engine/`, `src/world/`, `src/assets/` (`[SUBAGENT: ISO_ENGINE]`): IsoRenderer, Camera (Maus + Touch + stufenloser Zoom), TorusMap, PathWearSystem (Trampelpfade), FogOfWar, SpriteRegistry & prozedurale HD-Sprites
- `src/economy/`, `src/citizens/` (`[SUBAGENT: ECONOMY_CITIZENS]`): CitizenFSM, CareerSchool, CarrierLogistics, ResourceNodes, Plantations, Wildlife, WarehouseSystem
- `src/city/`, `src/tech/` (`[SUBAGENT: CITY_FINANCE_TECH]`): BuildingCatalog (alle 25 Gebäude × 3 Völker), Construction & Rubble, TerritorySystem, FinanceEngine, TechTree (30 Techs), Needs & Crime & Decay
- `src/diplomacy/`, `src/military/`, `src/ai/` (`[SUBAGENT: DIPLOMACY_MILITARY_AI]`): EmbassyDiplomacy, MarketTrade, CombatEngine, ExperienceStars, OutpostGarrison, TribeAI
- `src/ui/`, `src/audio/`, `src/campaign/`, `src/qa/` (`[SUBAGENT: UI_AUDIO_CAMPAIGN_QA]`): ModernHUD, ContextInspector, Minimap, WebAudioSynth, CampaignLoader, EndlessGenerator, QASuite

## C. Strikter Phasenplan (Sequenziell)

### Phase 0 – Fundament, Datenmodell & Verträge
- `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `SPEC.md`, `STATE.md`, vollständige TypeScript-Verträge in `src/core/contracts.ts`, Stammes- & Gebäudekatalog-Daten (`src/data/nations.ts`, `src/data/buildings.ts`, `src/data/technologies.ts`).

### Phase 1 – HD-Isometrie-Welt, Torus-Karte, Kamera & Trampelpfade
- Gestochen scharfe HiDPI-isometrische Karte mit Gras, Wald, Felsen, Wasser, Beeren, Wildtieren und nahtlosem Torus-Wrap-Around.
- Stufenloser Zoom & flüssiges Scrollen für **MacBook-Trackpad/Maus UND iPhone-Touch**.
- Dynamisches Trampelpfad-System, klickbare Kacheln, Nebel des Krieges, Minimap, modernes Grund-HUD mit Geschwindigkeitsregler und Völker-Umschalter zum Testen der 3 Baustile.

### Phase 2 – Bürger-Simulation, Berufsschule, Bauwesen & Kernwirtschaft
- Rathaus, Kleines Wohnhaus, Schule/Verpuppungsstätte, Lagerhaus, Spezial-Plantage, Spähturm.
- Kompletter Bürger-Lebenszyklus: freie Träger, Ausbildungs-Warteschlange & Umschulung, Baumeister, Holzfäller, Steinmetz, Jäger (inkl. Wildtierjagd & Plantagenschutz), Plantagenbauer, Späher.
- Betreiber-Pflicht, Waren-Transport auf Trampelpfaden, Bauschutt-Recycling, Lagerkapazität (+25/Lagerhaus) und der **0–100-%-Nahrungs-Konverter** für Pilze/Kakao/Goldhonig.

### Phase 3 – Finanzen, 30-Tech-Forschung, Bedürfnisse, Kriminalität & Verfall
- Forschungslabor mit Gelehrtem, stufenlosem **Forschungsbudget-Regler** und dem kompletten **30-Technologien-Baum**.
- Steuern, laufende Gebäudekosten, Bank, Gebäude pausieren, Großes Wohnhaus, Stadtgründer (mehrere Städte!).
- Vollständiges Motivations-, Wunsch- & Kriminalitätssystem: Wirtshaus/Kriegertafel/Summhalle, Zeitungsstand, Polizeiwache (mit Kriminellen & Polizisten), Luxus-Fabrik, Tempel, Zirkus/Theater, Bibliothek, Gebäudeverfall & Restaurierung (einzeln + Komfort-Button „Stadt restaurieren“).

### Phase 4 – Diplomatie, Marktplatz-Handel & Komplettes Militärsystem
- Botschaft (Krieg/Waffenstillstand/Frieden) & Marktplatz (Einkauf/Verkauf, Min/Max-Grenzen, 5er-Händler zwischen eigenen Städten & anderen Völkern).
- Eisen-Mine, Waffenschmiede, Kaserne, Kleiner & Großer Außenposten (2 bzw. 3 Fernkämpfer + Gebietserweiterung), Tier-/Belagerungsfarm, Magierturm/Alchemiebau/Beschwörerstätte.
- Alle Völker-spezifischen Kampfeinheiten, Saboteure, Priester-Heilung, Kampfsystem inkl. **Bronze/Silber/Gold-Erfahrungssternen** und Rathaus-Zerstörungs-Siegbedingung.

### Phase 5 – Gegner-KI, Einführung, Kampagne & Endlosspiel
- Vollständige KI für alle 3 Völker (Siedlungsbau, Forschung, Bedürfnis-Steuerung, Diplomatie-Antworten, Handel, Patrouillen & gezielte Angriffe auf Außenposten → Kaserne → Schule → Rathaus).
- Hauptmenü mit allen 3 Modi: **Einführung** (5 geführte Tutorial-Missionen), **Kampagne** (je 2 spielbare Archetyp-Missionen pro Volk = 6 sofort spielbare Missionen + erweiterbares JSON-Format) und **Endlosspiel** (frei konfigurierbar).
- Speichern/Laden (`localStorage` + JSON-Datei).

### Phase 6 – HD-Grafik-Polish, Audio, Balancing & Persönlicher Touch
- Animierte Details (Rauch, Wind, Kampf-Effekte, Jubel-Animationen), kompletter Web-Audio-Soundtrack & Soundeffekte, Performance-Tuning (60 FPS bei 200+ Bürgern), Feinschliff der MacBook-/iPhone-Bedienung sowie persönliche Easter Eggs/Widmung auf Wunsch.

## D. QA-Abnahmekriterien je Phase
- `npm run build` ohne TypeScript-Fehler (`strict: true`, kein `any`-Bypass).
- Keine Konsolenfehler, kein Hängenbleiben von Trägern an Baustellen (Anti-Deadlock-Pathfinding), funktionierender Torus-Wrap-Around.
- Alle neu hinzugefügten Mechaniken direkt im Spiel überprüfbar (inkl. kurzer Test-Checkliste).
