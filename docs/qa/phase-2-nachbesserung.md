# QA-Abnahme: Nachbesserung zu Phase 2

**Datum:** 26.12.2026. **Anlass:** Phils Rückmeldungen nach seinem Test von Phase 2. **Branch:** `phase-2-feedback`.

Geprüft wurde in Chrome ohne sichtbares Fenster und ohne laufenden Server, dazu mit automatischen Tests.

## Ergebnisse

| Rückmeldung | Ergebnis | Wie geprüft |
|---|---|---|
| Baumaterial lag über der Absperrleine | behoben | Boden, hintere Leine, Rohbau, Material und vordere Leine haben eigene Tiefen. Bilder echter Baustellen in allen drei Völkern angesehen; Tests sichern für jedes Gebäude, dass Stapel weder Leine noch Gerüst berühren und hinter der vorderen Leine liegen. |
| Gleicher Fehler an anderen Stellen | behoben | Zaun der Plantage, Bauvorschau zwischen Bäumen und Häusern, getragene Ware in der Seitenansicht |
| Betreiber selbst zuweisen und ersetzen | neu | 35 Prüfungen je Volk mit echten Klicks, für Einstellungen und Warenkarten mitgezählt; 48 zufällige Partien von je 40 Minuten mit Zuweisen, Abziehen, Umschalten und Pausieren ohne Regelverstoß |
| Automatik in den Einstellungen abschaltbar | neu | Zahnrad oder Taste E, Schalter „Betreiber automatisch zuweisen“, anfangs an. Die Wahl bleibt gespeichert. |
| Woher kommt Nahrung, ist das viel? | neu | Klick auf eine Ware in der oberen Leiste öffnet eine Karte mit Herkunft, Zweck, Menge und Rat |
| Nahrung viel zu schnell voll | neu ausbalanciert | 24 Welten über alle drei Völker, je 30 Spielminuten, siehe unten |

Typprüfung und Build sind fehlerfrei, alle 636 automatischen Tests bestehen. Weil der Mac zwischendurch ruhte, liefen einige lange Tests in Zeitüberschreitungen und wurden wiederholt; inhaltliche Fehler gab es dabei keine.

## Nahrung vorher und nachher

| Dorf | vorher | nachher |
|---|---|---|
| 6 Bürger, nur Beeren: Lager voll | nach etwa 0,2 Minuten | nach 3 bis 15 Minuten, meist etwa 5 (60 Welten) |
| 6 Bürger, nur Beeren: Hunger | nie | nie |
| 12 Bürger, nur Beeren: „knapp“ | nie | nach 4 bis 6 Minuten |
| 12 Bürger, ein Jäger und eine Plantage | satt | satt |
| 18 Bürger, ein Jäger und eine Plantage | satt | in 20 von 24 Welten zeitweise knapp, meist kurz |
| 18 Bürger, zwei Jäger und eine Plantage | satt | satt |

Nach einer Hungersnot endet der Mangel mit einem Jäger in 2 Minuten, mit einer Plantage in 6 Minuten. Dörfer, die nur von einer Plantage leben, können kurz wieder knapp werden.

## Bekannte Kleinigkeit

Unter etwa 1100 Pixel Fensterbreite muss man im Betreibermenü scrollen.

## Nicht getestet

- Echtes Safari, echte Maus, echtes Trackpad und iPhone
- Gespeicherte Einstellung nach echtem Neuladen der Seite und Betreiberwahl am Spähturm per Klick; beides ist nur durch automatische Tests abgedeckt
- Partien über 40 Spielminuten

## Testliste

1. **B** drücken, Lagerhaus bauen und nah heranzoomen: Holz und Stein liegen hinter der vorderen Leine.
2. Zahnrad anklicken und „Betreiber automatisch zuweisen“ ausschalten.
3. Pilzfarm bauen und in der Schule einen Plantagenbauer ausbilden. Die Farm bleibt ohne Betreiber.
4. Farm anklicken, „Zuweisen“ drücken und den Plantagenbauer wählen.
5. Danach „Ersetzen“ drücken und unter „Ausbilden und einsetzen“ einen Träger wählen. Der bisherige Betreiber arbeitet weiter, bis der neue ausgelernt hat.
6. Oben auf „Nahrung“ klicken und die Karte lesen.
