# QA-Abnahme: Nachbesserung zu Phase 4

**Datum:** 29.12.2026. **Anlass:** Phils Test von Phase 4.
**Ergebnis:** Abgenommen. Alle Punkte aus Phils Rückmeldung sind umgesetzt. Typprüfung und Build sind fehlerfrei, alle 1139 Tests bestanden.

Geprüft wurde das echte Spiel in Chrome ohne sichtbares Fenster, dazu die Simulation in vielen Probespielen. Gebäude, Vorräte und Forschung wurden für einzelne Prüfungen direkt gesetzt, im Anfängerspiel nicht.

## Was Phil gemeldet hat

| Rückmeldung | Umsetzung | Wie geprüft |
|---|---|---|
| Figuren sehen aus wie gestapelte einfache Formen | Alle Bürger, Soldaten, Kreaturen, Maschinen und Tiere neu gemalt: Umrisse aus einem Guss, Licht und Schatten, Stoff, Fell und Leder, Werkzeuge und Gepäck. Mehr Bewegungsphasen, sie blinzeln und schauen sich um. Beim Heranzoomen zeichnet das Spiel sie feiner nach. | Nahbilder aller Berufe, Einheiten und Tiere je Volk angesehen |
| Grauer Kasten beim Beruf links unten | Es war ein Hackenblatt. Jetzt tragen Plantagenbauer einen Rechen, Axt und Hammer sind neu. | Nahbilder je Volk |
| Einzelne Bäume lassen sich nicht fällen | „Baum fällen“ und „Felsen abbauen“ im Menü und beim Rechtsklick. Wer im Baumodus auf einen Platz klickt, dem nur Bäume im Weg stehen, merkt sie alle vor. Ein Zeichen zeigt, was vorgemerkt ist. | Im Spiel je vier Bäume bei allen drei Völkern, nach rund 110 Sekunden waren sie weg, mit Tests |
| Vom Labor kommt man nicht zur Forschung, von der Botschaft nicht zu den Nachbarn | Der farbige Knopf oben im Gebäudemenü öffnet die Aufgabe des Gebäudes und nennt die Taste. Daneben steht der aktuelle Stand, zum Beispiel was gerade erforscht wird. Dasselbe beim Rechtsklick ohne Auswahl. Die Tasten stehen jetzt auch an den Knöpfen unten rechts. | 20 Gebäude bei allen drei Völkern angeklickt, Fenster öffnet sich und führt mit Esc zurück |
| Man sieht nicht, was jemand lernt | „Träger, wird Wirt“ unter dem Namen, dazu Restzeit und Aufgabe. Ebenso im Gebäudemenü und beim Zeigen auf die Figur. | Im Spiel und mit Tests |
| Häuser lassen sich nicht direkt nebeneinander bauen | Wand an Wand ist erlaubt. Frei bleiben muss nur die Kachel vor jeder Tür. Einmauern lässt sich niemand. | Reihe aus vier Häusern gebaut, zwei dicht gebaute Städte 60 Minuten gespielt, mit Tests |
| Bauen geht zu schnell, Ausbildungen dauern alle ähnlich lang | Siehe nächster Abschnitt | 24 Vergleichsspiele |

Nicht geändert, weil es nicht zum Plan gehört: zwei Mitarbeiter je Haus und Ausbaustufen des Rathauses.

## Zeiten

| | vorher | jetzt |
|---|---|---|
| Kleines Wohnhaus | 25 s | 40 s |
| Labor | 45 s | 80 s |
| Marktplatz | 50 s | 100 s |
| Kaserne | 80 s | 150 s |
| Bibliothek | 110 s | 220 s |
| Wirt | 18 s | 20 s |
| Baumeister | 18 s | 30 s |
| Diplomat | 26 s | 60 s |
| Gelehrter | 28 s | 80 s |
| Stadtgründer | 45 s | 100 s |

Zwölf Spiele mit den alten und zwölf mit den neuen Zeiten, je Volk vier Welten, gespielt von einem gemütlichen Anfänger als Skript:

| Erreicht nach | vorher | jetzt |
|---|---|---|
| Erste Technologie | 2 bis 3 min | 4 min |
| Wirtshaus | 8 bis 10 min | 10 min |
| Marktplatz | 16 bis 18 min | 17 bis 18 min |
| Erste zwei Einheiten | 33 bis 36 min | 34 bis 36 min |
| Alle Technologien | 76 bis 79 min | 75 bis 80 min |

Der Anfang wird spürbar ruhiger, der Rest der Partie verschiebt sich kaum. Später bestimmt das Gold das Tempo, nicht der Bau.

Wer sehr dicht baut, zwingt die Träger zu Umwegen. In den Probespielen war die Nahrung dann etwas öfter knapp. Das Dorf kommt damit zurecht.

## Anfängerspiel mit den neuen Zeiten

Ein Prüfprogramm klickte im echten Spiel fast nur an, was unter „Das hilft jetzt“ steht, bis die ersten zwei Einheiten fertig waren. Nichts war geschenkt.

| Was geschah | Azurier | Sylvaris | Khitari |
|---|---|---|---|
| Wirt eingeteilt | 10 min | 10 min | 10 min |
| Marktplatz besetzt | 20 min | 18 min | 18 min |
| Diplomat eingeteilt | 27 min | 21 min | 22 min |
| Erste Einheit bestellt | 39 min | 45 min | 38 min |

Kein Dorf blieb stehen. Bei jedem Volk reichte das Gold zwei- bis dreimal nicht sofort für die nächste Ausbildung, kurz darauf ging es weiter. Danach liefen bei allen drei Völkern je 16 Prüfungen der Steuerung ohne Fehler: Pfade, Nebel, Zoom, Minimap, Fenster und neue Welt.

Flüssigkeit: 60 Bilder je Sekunde bei mittlerer und größter Zoomstufe, auch während neue Figuren gemalt werden. Gemessen bei Azuriern und Khitari auf diesem Mac.

Nach dem Anfängerspiel wurden nur noch die Hinterpfoten der Hasen und die Höhe von drei Menüs geändert. Danach liefen Typprüfung, Build, alle Tests und die Menüprüfung noch einmal.


## Mängel

| Mangel | Status |
|---|---|
| Neue Gebäude und Baustellen erschienen nach einem Volkswechsel erst nach einigen Sekunden, weil zuerst alle Figuren gemalt wurden | behoben, sie sind jetzt nach etwa einer Drittelsekunde da |
| In kleineren Fenstern drückte der neue Knopf den Namen des Gebäudes zusammen | behoben bei 1200 Pixeln Breite. Ab etwa 1000 Pixeln abwärts muss man im Menü scrollen. |
| Im Lagerhaus war die letzte Zeile „Waffen“ verdeckt, in der Schule fehlten die letzten Berufe, wenn man nicht scrollte | behoben bei 1512 Pixeln Breite. Bei 1200 Pixeln scrollt man nur noch in der Schule. |
| Hinterpfoten der Hasen lösten sich beim Hoppeln vom Körper | behoben |
| Einheiten, auf denen gebaut wurde, konnten in eine geschlossene Lücke geraten | vorsorglich behoben, sie gehen zur Seite des Rathauses hinaus |
| Ab etwa 45 Bürgern bleibt viel Gold übrig | weiter offen, Abstimmung der Werte in Phase 6 |

## Nicht getestet

- Echtes Safari, echte Maus, echtes Trackpad, echtes iPhone und ein sichtbares Fenster.
- Die Online-Version selbst. Geprüft wurde derselbe Code vor dem Hochladen.
- Ob dir die Figuren gefallen und ob sich das Tempo richtig anfühlt.

## Testliste, etwa 15 Minuten

Lade die Seite neu und beginne ein neues Spiel.

1. Zoome ganz nah an deine Bürger heran und schau ihnen kurz zu. Sie blinzeln, tragen Werkzeug und bewegen sich weicher.
2. Klicke auf einen Baum neben deinem Rathaus und dann auf „Baum fällen“. Über dem Baum erscheint eine kleine Axt. Dein Holzfäller kommt und fällt ihn ganz.
3. Drücke **B**, wähle das kleine Wohnhaus und zeige auf eine Stelle, an der nur Bäume stehen. Klicke. Die Bäume werden vorgemerkt.
4. Baue zwei kleine Wohnhäuser direkt nebeneinander, ohne Lücke. Mit **R** drehst du sie vorher so, dass beide Türen frei bleiben.
5. Baue das Forschungslabor. Klicke es an, dann auf „Zuweisen“ und auf einen Träger. Im Menü steht „wird Gelehrter“ und wie lange es noch dauert.
6. Klicke im selben Menü auf den farbigen Knopf „Forschung öffnen“. Die Forschung geht auf. Mit **Esc** kommst du zurück.
7. Klicke auf den Bürger, der gerade lernt. Unter dem Namen steht, was er wird.
8. Später, wenn die Botschaft steht: Klicke sie an und dann auf „Verhandeln“. Dort bietest du selbst Frieden an, sobald ein Diplomat da ist.
9. Schreib mir, ob sich das Bauen jetzt richtig anfühlt oder noch zu schnell oder schon zu langsam.
