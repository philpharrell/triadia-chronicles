# QA-Abnahme Phase 2

**Datum:** 25.12.2026. **Geprüft:** Quellstand von 11:57 Uhr auf dem Branch `phase-2`.
**Ergebnis:** Abgenommen. Alle geforderten Funktionen arbeiten in allen drei Völkern. Die zwei kleinen Mängel aus der Abnahme sind danach behoben und einzeln nachgeprüft worden. Die Prüfung auf echten Geräten steht noch aus.

Geprüft wurde in Chrome ohne sichtbares Fenster, mit Maus-, Tasten- und Touch-Ereignissen des Browsers. Lange Abläufe wurden vorgespult. Wo es nur um die Spielregeln ging, setzte das Prüfprogramm Gebäude und Befehle direkt.

## Ergebnisse

| Kriterium | Ergebnis | Wie geprüft |
|---|---|---|
| Baumodus | erfüllt | Je Volk per Maus: Grün baut; Rot baut nicht und nennt den Grund (Grenze, Wasser, Bäume, Nachbar, Gebäude). Der Bau war nie weiter als das gelieferte Material. |
| Gebäude in drei Baustilen | erfüllt | Rathaus, Wohnhaus, Schule, Lagerhaus, Plantage und Spähturm auf Bildern verglichen; ein Lagerhaus bringt 25 Plätze je Ware |
| Bauen über die Kartennaht | erfüllt | Lagerhaus quer über der Naht gesetzt, gebaut, angeklickt und abgerissen; der Schutt wurde ganz weggeräumt |
| Schule und Umschulung | erfüllt | Sechs Berufe per Klick eingereiht und gelernt, Späher zurück zum Träger geschult, Anzeige in Prozent |
| Betreiber | erfüllt | Plantage und Spähturm: erst „Dem Gebäude fehlt ein Betreiber“, nach der Ausbildung genau einmal „Ein Gebäude hat seinen Betrieb aufgenommen“ |
| Tiere und Jäger | erfüllt | Neun Welten, je 15 Spielminuten: ohne Jäger im Schnitt 98 leer gefressene Beete, mit einem Jäger 6. Jäger tragen das Fleisch sichtbar heim. |
| Lager und Umwandler | erfüllt | 1 Spezialrohstoff wird zu 2 Nahrung, auch bei fast vollem Lager geht nichts verloren; Regler bei 0, 50 und 100 % |
| Hungersnot und Erholung | erfüllt | Meldungen erscheinen, der Nachwuchs stoppt, die Arbeit wird langsamer. Danach wächst das Dorf wieder. |
| Meldungen springen zum Ort | erfüllt | Vom anderen Ende der Karte genau zum Gebäude, auch aus der Chronik |
| Volk wechseln und neue Welt | erfüllt | Mitten im Baumodus und mitten in der Ausbildung, ohne Reste der alten Welt |
| Große Stadt | erfüllt | 25 Gebäude, 60 Bürger: 60 Bilder/s, auch bei Tempo 4× und ganz herausgezoomt. Das Spiel rechnet im Schnitt höchstens 7 ms je Bild. |
| 30 Spielminuten | erfüllt | Sechs Läufe, drei davon mit wahllosen Befehlen, Abrissen und Pausen: kein Konsolenfehler, niemand hing fest |
| Oberfläche | erfüllt | Neun Fenstergrößen ohne Abschneiden, kompakte Rohstoffleiste, Volk-Symbol neben der Hilfe; Bürger werden 15 % größer gezeichnet |
| Touch bei 390×844 | erfüllt | Schieben, Zoomen, Bauen mit zwei Tipps, Ausbilden, Bürger wählen; auch quer bei 844×390 |
| Phase 1 unverändert | erfüllt | 54 Prüfungen der Steuerung in zwei Fenstergrößen. Drei erwarteten noch alte Menütexte oder Berufe, dort ist das neue Verhalten richtig. Naht ohne sichtbaren Sprung (höchstens 0,005 von 255 Farbstufen), Pfade, Nebel und Minimap in Ordnung. |
| Automatische Tests | erfüllt | 426 von 426 bestanden, Typprüfung und Build fehlerfrei (Stand nach den Korrekturen) |

## Mängel

| Mangel | Status |
|---|---|
| Die Bauvorschau wird auch im unerforschten Nebel grün und verrät dort das Gelände (`src/city/PlacementRules.ts`) | behoben: Dort bleibt die Vorschau rot mit „Dieses Gebiet ist noch unerforscht.“ Nachgeprüft mit 1080 Zeigerpositionen in der Welt 12, keine grüne im Nebel |
| Ab dem 19. Bürger wiederholen sich Namen mit angehängter Zahl: „Selma Laternchen 2. gehört jetzt zum Dorf“ (`src/citizens/names.ts`) | behoben: Der nächste heißt „Selma Laternchen II“ |
| Die Schule verwies am Handy auf Berufe „rechts“, die dort darunter stehen | behoben |

**Zur Spielbalance:** Nahrung wurde in den drei ruhigen Läufen nie knapp, weil freie Träger nebenbei Beeren sammeln. Der Spezialrohstoff wird deshalb kaum gebraucht. Fehlt dauernd Nahrung, ist ein einzelner Jäger viel unterwegs und die Tiere fressen im Schnitt 28 Beete leer, bei zwei Jägern 6.

## Nicht getestet

- **Echtes Safari**, echte Maus, echtes Trackpad und echtes iPhone. Rad und Trackpad waren nachgebildet.
- Bildrate in einem sichtbaren Fenster und auf anderen Rechnern. Zwei der drei Messungen liefen nur mit 30 Bildern/s, auch im kleinen Dorf. Der Akku stand da bei 20 %, vermutlich griff der Energiesparmodus von Chrome.
- Mehr als 30 Spielminuten am Stück und eine Stadt mit 60 Bürgern über mehr als etwa 10 Minuten.
- Firefox, Windows und Vorlesehilfen.

## Testliste für fünf Minuten

Lade die Seite neu und schließe das Ladegerät an. Die Schritte wurden in der Startwelt einmal durchgespielt, Schritt 9 in einem eigenen Lauf.

1. Drücke **B**, wähle „Pilzfarm“ und bewege den Zeiger. Grün heißt baubar, bei Rot steht der Grund unten. Klicke auf eine grüne Stelle nahe am Dorf.
2. Drücke **3** für vierfaches Tempo. Träger bringen Material, der Baumeister baut. Nach etwa 15 Sekunden kommt „Dem Gebäude fehlt ein Betreiber“.
3. Klicke auf diese Meldung. Die Kamera fährt zur Farm.
4. Klicke auf die Schule und dann auf „Plantagenbauer“. Der Balken läuft bis 100 %, danach kommt „Ein Gebäude hat seinen Betrieb aufgenommen“.
5. Warte auf „Tiere fressen deine Plantagen auf!“. Bilde dann in der Schule einen Jäger aus. Die Überfälle werden selten.
6. Baue mit **B** ein Lagerhaus. Oben steht danach 50 statt 25.
7. Klicke auf das Lagerhaus, ziehe den Regler und klicke auf „Sofort umwandeln“. Aus jedem Pilz werden zwei Nahrung.
8. Klicke auf „Abreißen“ und bestätige. Es bleibt Bauschutt, den die Träger nach und nach wegräumen.
9. Ziehe mit links einen Rahmen um einige Bürger und klicke mit rechts auf eine Wiese. Die Gruppe geht hin.
10. Drücke dreimal **V**. Das Dorf wechselt durch alle drei Baustile.
