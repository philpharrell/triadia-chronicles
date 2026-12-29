# Eigene Grafiken einsetzen

Triadia malt alle Grafiken selbst. Sobald hier ein PNG mit dem passenden Namen liegt, benutzt das Spiel stattdessen diese Datei. Code muss dafür niemand ändern.

- Mit laufendem `npm run dev` erscheint ein neues Bild sofort, die Seite lädt sich von selbst neu.
- Für die fertige Fassung nach dem Hinzufügen einmal `npm run build` ausführen.
- Fehlt ein Bild oder ist es beschädigt, zeigt das Spiel die gemalte Fassung.

## Pfade

| Grafik | Pfad | Beispiel |
| --- | --- | --- |
| Gebäude | `building/<volk>/<gebäude>.png` | `building/azurier/townHall.png` |
| Dasselbe Gebäude, nach rechts gedreht | `building/<volk>/<gebäude>-right.png` | `building/azurier/townHall-right.png` |
| Bürger eines Berufs | `citizen/<volk>/<beruf>.png` | `citizen/khitari/woodcutter.png` |
| Einzelne Spielart eines häufigen Berufs | `citizen/<volk>/<beruf>-<1 oder 2>.png` | `citizen/khitari/carrier-2.png` |
| Alle übrigen Bürger eines Volks | `citizen/<volk>.png` | `citizen/khitari.png` |
| Polizist auf Verfolgung | `chase/<volk>.png` | `chase/azurier.png` |
| Kriminelle | `criminal/<volk>.png` | `criminal/sylvaris.png` |
| Soldaten, Kreaturen und Maschinen | `unit/<volk>/<einheit>.png` | `unit/sylvaris/sylvarisCatapult.png` |
| Tiere | `animal/<tier>.png` | `animal/deer.png` |
| Bäume, Felsen, Büsche | `node/<art>/<0 bis 3>.png` | `node/broadleaf/2.png` |
| Bodenschmuck | `decor/<art>.png` | `decor/daisies.png` |
| Getragene Waren | `goods/<volk>/<ware>.png` | `goods/sylvaris/wood.png` |
| Gebäude ohne Betrieb, Fenster dunkel | `unlit/<volk>/<gebäude>.png` | `unlit/azurier/school.png` |
| Verfall, von leicht bis fast eingestürzt | `worn/<volk>/<gebäude>-<1 bis 3>.png` | `worn/khitari/tavern-2.png` |
| Baustelle in sechs Bauabschnitten | `site/<volk>/<gebäude>-<0 bis 5>.png` | `site/khitari/smallHouse-3.png` |
| Bauplatz: Boden, hintere und vordere Leine | `plot/<volk>/<1 bis 3>-<ground, back oder front>.png` | `plot/azurier/2-front.png` |
| Gelieferte Baustoffe | `pile/<wood oder stone>/<1 bis 6>.png` | `pile/wood/4.png` |
| Trümmer, von wenig bis viel | `rubble/<volk>/<1 bis 3>.png` | `rubble/sylvaris/2.png` |
| Pflanzung ohne Ernte | `plantation/<volk>/base.png`, `unlit.png`, `front.png` | `plantation/azurier/base.png` |
| Ernte auf den Beeten | `crop/<volk>/<sprout, young oder ripe>-<0 bis 2>.png` | `crop/khitari/ripe-1.png` |
| Hinweise über Gebäuden | `status/<hinweis>.png` | `status/operator.png` |
| Marken beim Bauen | `marker/tile.png`, `marker/door.png` | `marker/door.png` |
| Krümel und Funken | `particle/crumbs.png`, `particle/spark.png` | `particle/spark.png` |
| Bodentexturen | `terrain/<boden>.png` | `terrain/grass.png` |

Groß- und Kleinschreibung zählt.

- **Völker:** `azurier`, `sylvaris`, `khitari`
- **Gebäude mit 1 × 1 Kachel:** `watchtower`, `newsstand`, `smallOutpost`
- **Gebäude mit 2 × 2 Kacheln:** `smallHouse`, `largeHouse`, `school`, `laboratory`, `warehouse`, `tavern`, `embassy`, `police`, `luxuryFactory`, `mine`, `weaponsmith`, `largeOutpost`, `bank`, `mageTower`
- **Gebäude mit 3 × 3 Kacheln:** `townHall`, `plantation`, `market`, `temple`, `barracks`, `theater`, `beastFarm`, `library`
- **Berufe:** `carrier`, `builder`, `woodcutter`, `stonemason`, `hunter`, `scholar`, `planter`, `scout`, `trader`, `diplomat`, `policeman`, `innkeeper`, `newsboy`, `banker`, `priest`, `weaponsmith`, `cityFounder`
- **Einheiten der Azurier:** `azurierArcher`, `azurierSwordsman`, `azurierHammerer`, `azurierSaboteur`, `azurierMage`, `azurierMasterMage`, `azurierBlastBeetle`, `azurierSkyDrake`, `azurierNectarHealer`
- **Einheiten der Sylvaris:** `sylvarisCrossbow`, `sylvarisLongsword`, `sylvarisSaboteur`, `sylvarisAlchemist`, `sylvarisMasterAlchemist`, `sylvarisCatapult`, `sylvarisCannon`
- **Einheiten der Khitari:** `khitariFireSpitter`, `khitariClawWarrior`, `khitariBerserker`, `khitariAcolyte`, `khitariSummoner`, `khitariSaboteurBeetle`, `khitariSpitter`, `khitariBroodGuard`
- **Tiere:** `deer`, `boar`, `rabbit`
- **Rohstoffe:** `broadleaf`, `conifer`, `birch`, `rock`, `berries`
- **Bodenschmuck:** `tuft`, `tallGrass`, `daisies`, `poppies`, `bluebells`, `mushrooms`, `pebbles`, `fern`, `reeds`, `lily`, `stump`, `shrub`
- **Waren:** `wood`, `stone`, `food`, `iron`, `weapons`, `special`, `luxury`, dazu `meat` für die Beute der Jäger, `gold` für den Geldsack der Diebe und `bundle` für das Gepäck beim Umzug
- **Hinweise:** `operator` (Betreiber fehlt), `paused` (angehalten), `materials` (Baustoffe fehlen), `builder` (Baumeister fehlt), `storageFull` (Lager voll), `raided` (Tiere fressen die Ernte), `gold` (Gold fehlt), `decay` (kurz vor dem Einsturz), `theft` (hier wird gestohlen oder zerstört)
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

`unlit` und `site` haben dieselben Maße. Fehlt das Bild unter `unlit`, zeigt ein ruhendes Gebäude dein normales Gebäudebild ohne Rauch und Lichter.

`worn` ist eine durchsichtige Auflage mit denselben Maßen, die über dem Gebäude liegt: nur Risse, Löcher und Moos, nicht das Haus selbst. Stufe 1 gilt unter 80 % Zustand, 2 unter 55 %, 3 unter 30 %. Fehlt sie, malt das Spiel den Verfall selbst, auch passend zum Umriss eines eigenen Gebäudebilds.

Bauabschnitte: 0 abgestecktes Feld, 1 Fundament, 2 bis 4 wachsende Mauern mit Gerüst, 5 Dach. Danach steht das fertige Gebäude.

### Gedrehte Gebäude

Gebäude lassen sich im Spiel drehen. Ein Bild ohne Zusatz zeigt die Tür vorn links, eines mit `-right` am Ende die Tür vorn rechts. Das gilt für alle Bilder, die zu einem Haus gehören:

- `building/azurier/townHall-right.png`
- `unlit/azurier/school-right.png`
- `worn/azurier/tavern-2-right.png`
- `site/azurier/smallHouse-3-right.png`
- `plantation/azurier/base-right.png`, ebenso `unlit-right` und `front-right`

Größe und JSON-Angaben bleiben gleich. Das Licht kommt auch im gedrehten Bild von links oben. Fehlt es, zeigt das Spiel dein normales Bild gespiegelt, samt Rauch, Lichtern und Ernte. Licht und Schrift sind dann seitenverkehrt, deshalb lohnt sich ein eigenes Bild. Ein `-right` braucht `plot` nicht, dessen Boden und Leine passen immer.

### Bauplatz

Die gemalten Baustellen bestehen aus Teilen, damit Holz, Stein und Bürger richtig dazwischen stehen. Die Zahl im Namen ist die Kantenlänge in Kacheln, die Maße sind die eines Gebäudes dieser Größe.

- `ground` liegt flach unter allem, `back` ist die Leine an den beiden hinteren Kanten, `front` die an den beiden vorderen.
- **Ein einziges Bild:** Ein eigenes Bild unter `site` darf wie bisher alles zeigen, auch Boden und Leine. Das Spiel lässt die gemalten Teile dann weg. Holz und Stein liegen vor dem Bild.
- **Mit Tiefe:** Zeigt dein Bild unter `site` nur Rohbau und Gerüst, kommen Boden und Leinen aus eigenen Bildern unter `plot`. Das Material liegt dann hinter der vorderen Leine.
- **Platz für Material:** Holz liegt vorn links, Stein vorn rechts, jeweils knapp innerhalb der Leine. Der Rohbau steht deshalb etwas weiter hinten.

`back` und `front` sollten niedrig sein und nur an ihren Kanten etwas zeigen. Das Spiel schneidet sie in senkrechte Streifen und sortiert jeden an der Stelle ein, an der er auf dem Boden steht. Für `front` und `base` der Pflanzung gilt dasselbe, ihr Haus gehört in die hintere Ecke.

### Pflanzung

- **Ein einziges Bild:** Liegt nur `building/<volk>/plantation.png` vor, gilt es immer, das Wachstum ist dann nicht zu sehen.
- **Mit Wachstum:** `plantation/<volk>/base.png` zeigt Haus, Zaun und leere Beete. `unlit.png` ist dasselbe mit dunklen Fenstern. `front.png` liegt über der Ernte, zum Beispiel ein vorderer Zaun, und darf fehlen. Alle drei haben die Maße eines Gebäudes mit 3 × 3 Kacheln.
- **Ernte:** Die Bilder unter `crop` setzt das Spiel einzeln auf die Beete. Wo sie stehen, legt `crops` in der JSON-Datei von `base` fest.

### Bürger und Tiere

Ein Bogen mit gleich großen Feldern: Bewegungsphasen nebeneinander, Blickrichtungen untereinander.

| | Spalten | Feldgröße | Ganzer Bogen | Füße über dem unteren Feldrand |
| --- | --- | --- | --- | --- |
| Bürger | 20 | 120 × 140 px | 2400 × 700 px | 30 px |
| Soldat | 20 | 180 × 200 px | 3600 × 1000 px | 43 px |
| Kreatur oder Maschine | 20 | 200 × 210 px | 4000 × 1050 px | 60 px |
| Tier | 12 | 144 × 138 px | 1728 × 690 px | 33 px |

- **Zeilen (5):** zum Betrachter, schräg vorn rechts, nach rechts, schräg hinten rechts, vom Betrachter weg. Die linken Richtungen spiegelt das Spiel.
- **Spalten Bürger:** 1 bis 4 stehen (3 blinzelt, 4 schaut zur Seite), 5 bis 14 gehen, 15 bis 20 arbeiten. Der Schlag trifft in Spalte 19.
- **`chase` und `criminal`:** gleicher Bogen wie bei Bürgern. Kriminelle schleichen in den Gehspalten und hebeln in den Arbeitsspalten. Fehlt `chase`, gilt dein Bild des Polizisten.
- **Spalten Einheiten:** wie bei Bürgern, die Spalten 15 bis 20 zeigen den Kampf. In Spalte 19 trifft die Klinge oder verlässt das Geschoss die Waffe.
- **Einheiten ohne Beiwerk:** Bodenmarke, Schatten, Lebensbalken, Stern und Geschosse zeichnet das Spiel. Der Flugdrache steht im Feld mit den Füßen auf der Fußlinie, das Spiel hebt ihn in die Luft. Er schlägt in den Gehspalten mit den Flügeln.
- **Spalten Tier:** 1 bis 4 stehen und Kopf zum Grasen senken, 5 bis 12 laufen.

- **Spielarten:** Träger gibt es in drei, Bauarbeiter, Holzfäller, Steinmetz, Jäger und Plantagenbauer in zwei Fassungen mit anderer Haut und anderem Haar. Ein Bild ohne Nummer gilt für alle Fassungen, eines mit `-1` oder `-2` nur für diese.
- **Größe auf der Karte:** Das Spiel zeigt Bürger 18 % größer als im Bogen. Eigene Bilder brauchen deshalb keine andere Feldgröße.

Ältere Bürgerbogen mit 14 Spalten und 1428 × 660 px funktionieren weiter. Das Spiel erkennt sie am Seitenverhältnis und zeigt sie etwas größer.

Vielfache dieser Größe sind erlaubt. Die gemalten Figuren zeichnet das Spiel beim Heranzoomen feiner nach. Eigene Bilder bleiben, wie sie sind, deshalb lohnt sich für sie die doppelte Größe. Für ein einzelnes Standbild genügt eine JSON-Datei mit `"columns": 1, "rows": 1` und passendem `scale` und `anchor`.

### Rohstoffe, Bodenschmuck, Waren

4 Bildpunkte je Pixel, ein Baum ist etwa 280 × 400 px groß. Der Fußpunkt liegt waagerecht in der Mitte und bei 92 % der Höhe, bei Bodenschmuck und Waren bei 78 %.

### Baustoffe, Trümmer, Hinweise und Marken

| Grafik | Bildgröße | Fußpunkt von oben |
| --- | --- | --- |
| `pile` | 176 × 152 px | 71 % |
| `rubble` | 256 × 208 px | 65 % |
| `crop` | 160 × 184 px | 80 % |
| `status` | 180 × 210 px | 93 %, die Spitze der Sprechblase |
| `marker/tile` | 280 × 152 px | 50 % |
| `marker/door` | 220 × 170 px | 59 % |
| `particle` | 70 × 70 px | 50 % |

Der Fußpunkt liegt waagerecht in der Mitte. Hinweise bleiben auf dem Bildschirm bei jedem Zoom gleich groß. `marker` wird beim Bauen grün oder rot eingefärbt und sollte deshalb weiß sein.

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
| `crops` | Nur bei `plantation/<volk>/base`: Standorte der Ernte |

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

`x` und `y` zählen in Pixeln bei Zoom 1 ab dem Fußpunkt, nach oben ist negativ. Mögliche Arten sind `smoke`, `torch`, `window`, `glow`, `banner`, `bubble` (Blasen), `gear` (drehendes Zahnrad), `glint` (Aufblitzen), `motes` (schwebende Lichtpunkte), `notes` (Musiknoten) und `papers` (fliegende Blätter). `bubble`, `glint` und `motes` nehmen zusätzlich `"color": "#rrggbb"`. Ohne diese Angabe hat ein eigenes Gebäudebild weder Rauch noch Lichter noch Fahne.

`plantation/azurier/base.json` mit zwei Pflanzplätzen:

```json
{
  "crops": [
    { "x": -1, "y": 0, "s": 1.2, "variant": 0 },
    { "x": 0.4, "y": 1, "s": 1, "variant": 2 }
  ]
}
```

`x` und `y` zählen in Kacheln ab der Mitte der Pflanzung, erlaubt sind -1,5 bis 1,5. `s` ist die Größe, `variant` wählt eines der drei Bilder einer Wachstumsstufe. Einträge weiter vorn auf dem Bild gehören ans Ende der Liste. Ohne die Angabe stehen neun Pflanzen gleichmäßig verteilt.

`animal/deer.json` für ein Standbild von 200 × 180 px:

```json
{ "columns": 1, "rows": 1, "scale": 4, "anchor": [0.5, 0.92] }
```

## Große Bilder
Sie liegen in `art/` und lassen sich unter demselben Namen überschreiben, ohne Code zu ändern. Am besten im Format 16:9 und unter 1 MB.

| Datei | Verwendung |
|---|---|
| `bg-main-menu.jpeg` | Ladebildschirm, später Hauptmenü |
| `art-tribes-overview.jpeg` | später Einleitung und Völkerwahl |
| `art-azurier.jpeg`, `art-sylvaris.jpeg`, `art-khitari.jpeg` | Völkerkarte, später Kampagne |
| `bg-evening-victory.jpeg` | später Sieg, Frieden und Endlosspiel |

Fehlt eine Datei, erscheint an ihrer Stelle ein passender Farbverlauf.
