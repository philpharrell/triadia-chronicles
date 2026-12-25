# QA-Abnahme Phase 0 und Phase 1

**Datum:** 25.12.2026. **Geprüft:** Produktions-Build auf Port 5190, bytegleich mit dem Quellstand.
**Ergebnis:** Alle Kriterien am Rechner erfüllt, keine offenen Mängel. Die Prüfung auf echten Geräten steht noch aus.

Gemessen wurde in Chrome ohne sichtbares Fenster, mit echten Maus-, Tasten- und Touch-Ereignissen des Browsers. Rad- und Trackpad-Ereignisse waren nachgebildet. Mit „Zwischenprüfung“ markierte Werte stammen vom Build von 09:57 Uhr, vor der Umstellung der Steuerung.

## Ergebnisse

| Kriterium | Ergebnis | Wie geprüft |
|---|---|---|
| **Phase 0:** Projektdateien, Verträge, Kataloge | erfüllt | Dateien vorhanden, Tests bestätigen 3 Völker, 25 Gebäude, 30 Technologien |
| Build ohne Typfehler, `strict`, kein `any` | erfüllt | `tsc` und `vite build` fehlerfrei, Suche im Quelltext, 171 von 171 Tests |
| **Phase 1:** HiDPI-Karte mit allen Landschaften | erfüllt | Auflösung 2 bei 60 Bildern/s, Sichtprüfung |
| Nahtloser Torus | erfüllt | Karte in vier Richtungen einmal ganz umrundet, zwei Zoomstufen: höchstens 0,004 von 255 Farbstufen Abweichung (Mittel je Bild), Kamera kehrt genau zurück |
| Flüssiges Bild | erfüllt | je 55 s bei Tempo 4×: 60 Bilder/s, längstes Bild 25 ms (1440×760) und 28 ms (1728×970) |
| Zoom und Scrollen, Maus und Trackpad | erfüllt | 20 Rad- und Pinch-Muster für Chrome, Firefox, Safari und Windows, Zoom 0,45 bis 3 |
| Touch bei 390×844 | erfüllt | Schieben, Zoomen, Tippen, langes Drücken; sechsmal gedreht |
| Trampelpfade | erfüllt | 72 Pfadkacheln nach 3,7 Spielminuten, Lauftempo bis 1,5-fach |
| Klickbare Kacheln, Nebel, Minimap | erfüllt | Klicks auf alle Zielarten; unerforschte Kacheln verraten nichts; 176 von 176 Minimap-Punkten richtig |
| HUD, Tempo, drei Baustile | erfüllt | vier Desktopgrößen ohne Abschneiden, 77 bis 94 % der Welt frei (Hilfe geschlossen) |
| Keine Konsolenfehler | erfüllt | in keinem Lauf ein Fehler des Spiels |
| Niemand bleibt hängen | erfüllt | 91 Zufallsbefehle: nach 35 Spielsekunden alle erledigt, danach liefen alle 14 Bürger wieder, niemand im Wasser |
| PNG-Grafiken per Drop-in | erfüllt | Zwischenprüfung; Registry und Texturlader seitdem unverändert |
| Mechaniken im Spiel prüfbar, Checkliste | erfüllt | Checkliste in `STATE.md` mit der geprüften Steuerung abgeglichen |

## Steuerung

Je 55 Prüfungen bei 1440×760 und 1728×970 in doppelter Pixeldichte, alle bestanden:

- **Auswahl:** Linksklick auf Gebäude, Bürger, Rohstoff, Tier und Boden; Rahmen in beide Richtungen, Abbruch mit Escape; Umschalt ergänzt und entfernt; Doppelklick wählt gleiche Berufe.
- **Befehle:** Rechtsklick auf Boden, Baum, Gebäude und Tier, jeweils in der Pause gegeben. Bei Boden, Baum und Gebäude wurde die Ankunft verfolgt, beim Tier nur der erteilte Befehl. Offener See: Meldung statt Befehl.
- **Übrige Bedienung:** Kontextmenü auch per Ctrl-Klick, Tooltips für Gebäude, Bürger, Rohstoff und Wasser, alle Tasten aus der Hilfe, WASD und Pfeile, Ziehen mit rechter und mittlerer Taste.
- **Rahmen auf Kartenkopien:** 1306 Rahmen bei kleinstem Zoom, alle genau wie unabhängig berechnet, auch eine Kartenhöhe (265) und diagonal (37) entfernt. Diagonale Kopien wurden nur bei 2560×1440 erreicht.

## Mängel

| Mangel | Status |
|---|---|
| Bäume sprangen beim Überqueren der Naht | behoben, Ausschlag dort jetzt wie überall |
| Jede neue Welt ließ drei Grafikpuffer zurück | behoben, nach 24 Welten unverändert 5 Puffer |
| Vordere Bürger verdeckten Klicks auf Nachbarn | behoben, alle 55 sichtbaren Proben wählbar |
| Safari-Trackpad zoomte, wenn die Geste mit genau 40 Pixeln begann | behoben (nachgebildete Ereignisse) |

## Nicht getestet

- **Echtes Safari**, echte Maus, echtes Trackpad und echtes iPhone. Safari wurde nur über nachgebildete Ereignisse geprüft, nicht über seine Darstellung.
- Firefox und Windows als Browser und System, Wechsel zwischen Bildschirmen, Vorlesehilfen.
- Bildrate in einem sichtbaren Fenster, auf anderen Rechnern, im Akkubetrieb und bei Spielzeiten über wenige Minuten.
- Beschädigte PNG-Dateien und die JSON-Optionen der Drop-in-Grafiken.
- **Ungeklärt:** Eine Seite des Entwicklungsservers verlor in einem früheren Testlauf einmal ihren Zustand. Das trat danach nicht wieder auf, im Produktions-Build nie.
