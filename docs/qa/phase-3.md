# QA-Abnahme Phase 3

**Datum:** 27. und 28.12.2026. **Geprüft:** Arbeitsstand auf dem Branch `phase-3`.
**Ergebnis:** Abgenommen. Ein Anfänger kommt allein mit den Ratschlägen vom Start bis zur zweiten Stadt.

Geprüft wurde das echte Spiel in Chrome ohne sichtbares Fenster, mit Maus- und Tastenereignissen des Browsers. Für das Anfängerspiel klickte ein Prüfprogramm nur an, was unter „Das hilft jetzt“ stand. Es bekam kein Gold und keine Waren geschenkt. Freie Bauplätze ermittelte es aus den Spielregeln und klickte sie dann an. Lange Abläufe wurden vorgespult. Für die große Stadt, die Verbrechen, den Verfall und die Speichermessung setzte das Prüfprogramm Gebäude, Bürger und Werte direkt.

## Anfängerspiel der Azurier

| Spielzeit | Was geschah |
|---|---|
| 1 min | Labor fertig, kurz danach forscht der erste Gelehrte |
| 19 min | Wirtshaus gebaut |
| 23 min | Erster Diebstahl, bis zur Wache drei |
| 32 min | Polizeiwache fertig, danach wurden bis zum Ende acht Kriminelle gefasst |
| 44 min | Brennerei und Zeitungsstand |
| 60 min | Bank |
| 68 min | Zweite Stadt gegründet |

Bei Tempo 4× sind 68 Spielminuten etwa 17 echte Minuten. Sylvaris und Khitari wurden 30 Spielminuten gespielt, dort war das Wirtshaus nach 18 Minuten fertig.

## Ergebnisse

| Kriterium | Ergebnis | Wie geprüft |
|---|---|---|
| Umziehen per Rechtsklick | erfüllt | Bürger gewählt, Rechtsklick auf das zweite Rathaus: Er zieht um, der Tooltip kündigt es an |
| Polizist auf Kriminellen | erfüllt | Sechs Rechtsklicks, alle angenommen, dreimal gefasst, dreimal entkommen |
| Diebstahl und Vandalismus | erfüllt | 40 Spielminuten ohne Polizei bei Kriminalität um 60: 16 Diebstähle, dazu mehrere Beschädigungen |
| Verfall und Restaurieren | erfüllt | 24 Minuten Hunger: Stimmung von 44 auf 0, Zustand der Gebäude auf 64 %. „Alles restaurieren“ hob ihn auf 100 % und kostete 102 Gold. Im Anfängerspiel kam Verfall nicht vor. |
| Große Stadt | erfüllt | 200 Bürger und 67 Gebäude in zwei Städten: 60 Bilder/s bei drei Zoomstufen, Tempo 1× und 4×. Rechenzeit 1,3 ms je Bild. |
| Speicher | erfüllt | 125 Spielminuten mit rund 100 Bürgern, vorgespult: 16,4 MB nach 21 Minuten, 16,7 MB am Ende |
| Fenster | erfüllt | Alle Fenster, sieben Gebäudemenüs und fünf Vorratskarten bei 1440×900 und 1280×720, nichts ragt hinaus. Forschung und Übersicht scrollen bei 1280×720. |
| Steuerung | erfüllt | Je 54 Prüfungen in beiden Größen. Sechs erwarteten zuerst alte Menüs und wurden angepasst. |
| Betreiber und Einstellungen | erfüllt | Je 35 Prüfungen bei Azuriern und Khitari |
| Bauen, Lager, Abriss, Tierüberfall | erfüllt | Phils Testliste aus Phase 2, 13 Prüfungen |
| Kartennaht, Nebel, Minimap, Zoom, Pfade | erfüllt | Naht in zwei Zoomstufen ohne sichtbaren Sprung |
| Volk wechseln und neue Welt | erfüllt | Wechsel mit zwei Städten behält Städte, Gebäude und Bürger |
| Automatische Tests | alle 766 bestanden, verteilt auf zwei Läufe | Der Mac schlief zwischendurch, deshalb überschritten in jedem Lauf einige Tests ihr Zeitlimit (1 und 7). Jeder davon bestand im jeweils anderen Lauf. Ein Gesamtlauf am wachen Mac steht noch aus. Typprüfung und Build fehlerfrei. Keine Datei über 350 Zeilen, kein `any`, kein TODO, kein Browserzugriff in der Simulation. |

## Mängel

| Mangel | Status |
|---|---|
| **Volles Stadtgebiet:** Nach etwa 48 Minuten gab es in einem Lauf keinen einzigen freien Bauplatz mehr. Die Übersicht riet trotzdem weiter zu Pilzfarm, Tempel und Wohnhaus. | behoben nach der Abnahme durch den Orchestrator: Das Gebiet wächst ab 24 Bürgern, und ohne Platz sagt die Übersicht das. Mit Tests, nicht noch einmal durchgespielt. |
| Vandalismus löst keine Meldung aus. Der Spieler sieht nur beschädigte Gebäude. | behoben nach der Abnahme durch den Orchestrator, mit Test |
| Beim Einteilen standen Leute mit eigenem Posten vorn. Zwei Farmen nahmen sich so endlos den Plantagenbauer weg. | behoben |
| „Nahrung wird knapp“ erschien auch bei vollem Lager | behoben |
| Der Rat bei Hunger führte zur Schule, obwohl erst Forschung nötig war | behoben |
| Zum Lagerhaus, zur Bank und zur zweiten Stadt gab es keinen Rat | behoben |
| „Kannst du jetzt bauen“, obwohl Gold fehlte | behoben, nennt jetzt den fehlenden Betrag |
| In einer Stadt ohne Schule riet das Spiel zum Ausbilden | behoben, rät zuerst zur Schule |
| In einer großen Stadt mit 72 Bürgern ging die Nahrung aus, geraten wurde nur zu Farmen ohne Platz | behoben, rät im Wechsel zu Jägern und Farmen |
| Kleine Forschungsbeträge waren mit dem Regler kaum zu treffen | behoben, mit Plus und Minus |
| Kriminelle hinter Bäumen ließen sich nicht anklicken (`src/engine/pick.ts`) | behoben, mit Test |
| Rohstoffleiste überlappte bei dreistelligem Lager | behoben |
| In der zweiten Stadt war die Goldänderung am Rand abgeschnitten | behoben, im Bild geprüft |

## Nicht getestet

- Der Weg bis zur zweiten Stadt wurde nach den letzten Korrekturen nicht noch einmal ganz gespielt. Der Kontrolllauf wurde bei Spielminute 48 beendet, weil der Mac immer wieder schlief. Bis dahin griff der Wechsel zwischen Jägern und Farmen: 50 Bürger, Nahrung 32 von 50. Den Ausbau der zweiten Stadt hat niemand durchgespielt.
- Die Fenstergrößen wurden nach der letzten Änderung an der Rohstoffleiste nicht noch einmal durchgemessen, nur zwei Bilder bei 1440×900 erzeugt.
- Echtes Safari, echte Maus, echtes Trackpad, echtes iPhone und ein sichtbares Fenster.
- Ob das Spiel Spaß macht und ob ein Mensch die Texte versteht.

## Testliste für 15 Minuten

Lade die Seite neu. Mit **U** öffnest du jederzeit die Übersicht. Links steht dort „Das hilft jetzt“.

1. Drücke **U** und klicke auf den Rat zum Steinmetz. Die Schule geht auf. Klicke auf „Steinmetz“. Ein Balken zeigt, wie er lernt.
2. Drücke **U** und klicke auf den Rat zum Forschungslabor. Klicke auf die Karte und dann auf eine grüne Stelle am Dorf. Drücke **3** für vierfaches Tempo.
3. Kommt „Dem Gebäude fehlt ein Betreiber“, klicke darauf, dann auf „Zuweisen“ und „Träger“. Bald forscht ein Gelehrter.
4. Drücke **T**, klicke auf „Gastlichkeit“ und stelle das Budget mit **+** auf etwa 15. Alles Nötige davor wird mit eingeplant.
5. Folge etwa vier Minuten den Ratschlägen mit **U**. Dein Dorf wächst, und die Bürger wünschen sich ein Wirtshaus.
6. Baue das Wirtshaus und teile einen Wirt ein. Danach steigt oben die Stimmung.
7. Spiele weiter, bis über 18 Bürger da sind. Irgendwann kommt eine Meldung über einen Diebstahl. Plane mit **T** „Recht und Ordnung“ ein und baue danach die Polizeiwache.
8. Teile dort einen Polizisten ein. Später meldet das Spiel „Ein Krimineller wurde gefasst“.
