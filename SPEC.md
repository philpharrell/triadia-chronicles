# SPEC.md – Technische Spezifikation

Verbindliche Spielmechanik: `01_GAME_DESIGN_1TO1.md`. Phasen: `02_ARCHITECTURE_PHASES.md`. Dieses Dokument hält die technischen Entscheidungen fest.

## Schichten
1. **Verträge** `src/core/contracts.ts` (Sammelexport aus `src/core/contracts/`). Änderungen nur durch `[ORCHESTRATOR]`.
2. **Simulation, ohne DOM und ohne Pixi:** `src/sim`, `src/world`, `src/economy`, `src/citizens`, `src/city`, `src/tech`, `src/diplomacy`, `src/military`, `src/ai`, `src/data`. `src/sim/Simulation.ts` besitzt den Zustand und ruft die Fachmodule in fester Reihenfolge auf.
3. **Darstellung:** `src/engine`, `src/assets` (PixiJS 8, WebGL2). Liest den Zustand, schreibt ihn nie.
4. **HUD:** `src/ui` (DOM). Steuert das Spiel nur über `GameController`.
5. `src/core/GameEngine.ts` verbindet alles.

## Zeit und Determinismus
Feste Schritte mit 10 Hz, Darstellung interpoliert zwischen zwei Schritten. Zufall nur über den gesetzten Generator (`createRng`), nie `Math.random()` in der Simulation. Gleicher Seed ergibt die gleiche Welt (`?seed=123`).

## Koordinaten
- Kachelkoordinaten als Gleitkommazahl auf dem Torus, `x` in `[0,width)`, `y` in `[0,height)`. Kachelmitte bei `+0.5`.
- Abstände immer über `src/core/torus.ts`, Projektion über `src/core/iso.ts` (Raute 64×32 Weltpixel).
- Der Torus wiederholt sich auf dem Bildschirm entlang `(width·32, width·16)` und `(-height·32, height·16)`.

## Grafik und Sprite-Slots
Jede Grafik hat einen Schlüssel in `src/assets/spriteRegistry.ts`. Liegt ein PNG im passenden Pfad unter `public/assets/`, ersetzt es die prozedurale Grafik ohne Codeänderung. Namensschema und Ankerpunkte: `public/assets/README.md`.

## Bedienung: Desktop zuerst
Maßgeblich ist das MacBook mit Safari und Chrome, breitem HUD und Retina-Auflösung (Vorgabe von Phil, 25.12.2026).
- **Maus:** Linksklick wählt aus, Ziehen mit links zieht den Auswahlrahmen, Umschalt ergänzt, Doppelklick wählt gleiche Berufe. Rechtsklick gibt Laufbefehle oder öffnet das Kontextmenü. Mausrad zoomt, Ziehen mit rechter oder mittlerer Taste verschiebt die Karte.
- **Trackpad:** zwei Finger verschieben, Pinch zoomt.
- **Tastatur:** WASD und Pfeiltasten verschieben, weitere Tasten stehen in den Tooltips und in der Steuerungshilfe.
- **Touch** ist ein schlanker Ersatz (ein Finger schiebt, zwei zoomen, Tippen wählt). Er darf das Desktop-Layout nicht verkleinern oder vereinfachen.

## Regeln
TypeScript `strict`, kein `any`, höchstens 350 Zeilen je Datei, keine Platzhalter. Phase 1 zeigt ein Vorschaudorf mit laufenden Bürgern; echte Berufe, Bau und Warenfluss folgen in Phase 2.
