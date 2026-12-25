# Triadia: Chronicles of Three Tribes

Modernes, hochauflösendes 2D-isometrisches Aufbau- & Echtzeit-Strategiespiel mit 3 grundverschiedenen Völkern, tiefen Warenketten, Berufsschule, Forschung, Diplomatie, Handel und Echtzeitkämpfen (Vite + TypeScript + HTML5 Canvas/PixiJS + Web Audio API).

## Dokumentation im Repository
- `CLAUDE.md` – Arbeitsregeln, Orchestrator- & Subagenten-Architektur
- `01_GAME_DESIGN_1TO1.md` – Vollständige Spielmechaniken
- `02_ARCHITECTURE_PHASES.md` – HD-Isometrie-Architektur, Asset-Slots & Phasenplan (0–6)
- `SPEC.md` – Technische Entscheidungen
- `STATE.md` – Laufendes Fortschrittsprotokoll
- `docs/qa/` – QA-Berichte je Phase
- `public/assets/README.md` – Eigene PNG-Grafiken einsetzen

## Lokal starten
Benötigt Node.js ab Version 22.12.

```bash
npm install
npm run dev
```

## Build und Tests prüfen
```bash
npm run build
npm test
```

## Auf Vercel veröffentlichen
Repository in Vercel importieren. Vercel erkennt Vite selbst: Build-Befehl `npm run build`, Ausgabeordner `dist`.
