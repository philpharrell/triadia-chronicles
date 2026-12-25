# Eigene Grafiken einsetzen

Triadia malt alle Grafiken selbst. Sobald hier ein PNG mit dem passenden Namen liegt, benutzt das Spiel stattdessen diese Datei. Code muss dafür niemand ändern.

- Mit laufendem `npm run dev` erscheint ein neues Bild sofort, die Seite lädt sich von selbst neu.
- Für die fertige Fassung nach dem Hinzufügen einmal `npm run build` ausführen.
- Fehlt ein Bild oder ist es beschädigt, zeigt das Spiel die gemalte Fassung.

## Pfade

| Grafik | Pfad | Beispiel |
| --- | --- | --- |
| Gebäude | `building/<volk>/<gebäude>.png` | `building/azurier/townHall.png` |
| Bürger eines Berufs | `citizen/<volk>/<beruf>.png` | `citizen/khitari/woodcutter.png` |
| Alle übrigen Bürger eines Volks | `citizen/<volk>.png` | `citizen/khitari.png` |
| Tiere | `animal/<tier>.png` | `animal/deer.png` |
| Bäume, Felsen, Büsche | `node/<art>/<0 bis 3>.png` | `node/broadleaf/2.png` |
| Bodenschmuck | `decor/<art>.png` | `decor/daisies.png` |
| Getragene Waren | `goods/<volk>/<ware>.png` | `goods/sylvaris/wood.png` |
| Bodentexturen | `terrain/<boden>.png` | `terrain/grass.png` |

Groß- und Kleinschreibung zählt.

- **Völker:** `azurier`, `sylvaris`, `khitari`
- **Gebäude mit 1 × 1 Kachel:** `watchtower`, `newsstand`, `smallOutpost`
- **Gebäude mit 2 × 2 Kacheln:** `smallHouse`, `largeHouse`, `school`, `laboratory`, `warehouse`, `tavern`, `embassy`, `police`, `luxuryFactory`, `mine`, `weaponsmith`, `largeOutpost`, `bank`, `mageTower`
- **Gebäude mit 3 × 3 Kacheln:** `townHall`, `plantation`, `market`, `temple`, `barracks`, `theater`, `beastFarm`, `library`
- **Berufe:** `carrier`, `builder`, `woodcutter`, `stonemason`, `hunter`, `scholar`, `planter`, `scout`, `trader`, `diplomat`, `policeman`, `innkeeper`, `newsboy`, `banker`, `priest`, `weaponsmith`, `cityFounder`
- **Tiere:** `deer`, `boar`, `rabbit`
- **Rohstoffe:** `broadleaf`, `conifer`, `birch`, `rock`, `berries`
- **Bodenschmuck:** `tuft`, `tallGrass`, `daisies`, `poppies`, `bluebells`, `mushrooms`, `pebbles`, `fern`, `reeds`, `lily`, `stump`, `shrub`
- **Waren:** `wood`, `stone`, `food`, `iron`, `weapons`, `special`, `luxury`
- **Böden:** `grass`, `meadow`, `forest`, `sand`, `rock`, `path`

## Größen

Eine Kachel ist bei Zoom 1 eine Raute von 64 × 32 Pixeln. Für scharfe Bilder auf Retina-Displays sind 4 Bildpunkte je Pixel ideal.

### Gebäude

PNG mit durchsichtigem Hintergrund, von schräg oben gesehen, Licht von links oben. Der Schatten kommt vom Spiel und gehört nicht ins Bild.

| Grundfläche | Bildbreite | Raute der Grundfläche |
| --- | --- | --- |
| 1 × 1 | 256 px | 256 × 128 px |
| 2 × 2 | 512 px | 512 × 256 px |
| 3 × 3 | 768 px | 768 × 384 px |

Die Raute füllt die ganze Breite, ihre vordere Ecke berührt den unteren Bildrand. Die Höhe ist frei. Andere Auflösungen funktionieren auch, das Bild wird auf die Breite der Grundfläche gebracht. Ragt etwas seitlich über die Grundfläche hinaus, hilft eine JSON-Datei mit `scale` und `anchor`.

### Bürger und Tiere

Ein Bogen mit gleich großen Feldern: Bewegungsphasen nebeneinander, Blickrichtungen untereinander.

| | Spalten | Feldgröße | Ganzer Bogen | Füße über dem unteren Feldrand |
| --- | --- | --- | --- | --- |
| Bürger | 14 | 102 × 132 px | 1428 × 660 px | 21 px |
| Tier | 12 | 144 × 138 px | 1728 × 690 px | 33 px |

- **Zeilen (5):** zum Betrachter, schräg vorn rechts, nach rechts, schräg hinten rechts, vom Betrachter weg. Die linken Richtungen spiegelt das Spiel.
- **Spalten Bürger:** 1 bis 2 stehen, 3 bis 10 gehen, 11 bis 14 arbeiten.
- **Spalten Tier:** 1 bis 4 stehen und Kopf zum Grasen senken, 5 bis 12 laufen.

Vielfache dieser Größe sind erlaubt. Für ein einzelnes Standbild genügt eine JSON-Datei mit `"columns": 1, "rows": 1` und passendem `scale` und `anchor`.

### Rohstoffe, Bodenschmuck, Waren

4 Bildpunkte je Pixel, ein Baum ist etwa 280 × 400 px groß. Der Fußpunkt liegt waagerecht in der Mitte und bei 92 % der Höhe, bei Bodenschmuck und Waren bei 78 %.

### Böden

Quadratisch, 1024 × 1024 px, an allen Rändern nahtlos wiederholbar. Das Bild deckt 8 × 8 Kacheln ab und wird vom Spiel in die Schräge gekippt. Es zeigt den Boden also senkrecht von oben.

## Feineinstellung mit JSON

Neben jedem PNG darf eine Datei mit demselben Namen und der Endung `.json` liegen. Alle Angaben sind freiwillig.

| Angabe | Bedeutung |
| --- | --- |
| `anchor` | Fußpunkt als Anteil des Bilds oder Felds, `[0.5, 0.9]` heißt Mitte und 90 % von oben. Bei Gebäuden die Mitte der Grundfläche. |
| `scale` | Bildpunkte je Pixel bei Zoom 1. Größere Werte verkleinern die Grafik. |
| `columns`, `rows` | Anzahl der Felder eines Bogens |
| `emitters` | Rauch, Feuer, Licht und Fahnen an festen Stellen |

`building/azurier/smallHouse.json`:

```json
{
  "anchor": [0.5, 0.8],
  "scale": 4,
  "emitters": [
    { "kind": "smoke", "x": 14, "y": -92, "size": 9 },
    { "kind": "window", "x": -12, "y": -14, "size": 6 }
  ]
}
```

`x` und `y` zählen in Pixeln bei Zoom 1 ab dem Fußpunkt, nach oben ist negativ. Mögliche Arten sind `smoke`, `torch`, `window`, `glow` und `banner`. Ohne diese Angabe hat ein eigenes Gebäudebild weder Rauch noch Lichter noch Fahne.

`animal/deer.json` für ein Standbild von 200 × 180 px:

```json
{ "columns": 1, "rows": 1, "scale": 4, "anchor": [0.5, 0.92] }
```
