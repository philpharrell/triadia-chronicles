# QA-Abnahme Phase 4

**Datum:** 28.12.2026. **Geprüft:** Arbeitsstand auf dem Branch `phase-4`, samt der unten genannten Korrekturen.
**Ergebnis:** Abgenommen. Ein Anfänger kommt jetzt allein mit den Ratschlägen bis zum Handel, zur Botschaft und zur ersten Einheit. Vor den Korrekturen blieb jedes Dorf nach etwa 35 Minuten ohne Stein stehen.

Geprüft wurde das echte Spiel in Chrome ohne sichtbares Fenster, mit Maus- und Tastenereignissen des Browsers. Im Anfängerspiel klickte ein Prüfprogramm nur an, was unter „Das hilft jetzt“ stand. Es bekam weder Gold noch Waren noch Forschung geschenkt. Freie Bauplätze ermittelte es aus den Spielregeln. Lange Abläufe wurden vorgespult. Für Handel, Überfall, Angriff, Heilung und Messungen setzte das Prüfprogramm Forschung, Waren und Gebäude direkt. Beim Angriff stellte es die Truppen außerdem gleich vor das fremde Dorf.

## Anfängerspiel

Nur nach den Ratschlägen, 58 Spielminuten je Volk, nach den Korrekturen:

| Was geschah | Azurier | Sylvaris | Khitari |
|---|---|---|---|
| Wirt im Wirtshaus eingeteilt | 9 min | 9 min | 9 min |
| Marktplatz besetzt, erster Verkauf eingestellt | 18 min | 19 min | 19 min |
| Diplomat in der Botschaft eingeteilt | 21 min | 22 min | 26 min |
| Forschung zu Waffen und Truppen eingeplant | 34 min | 33 min | 34 min |
| Erste Einheit bestellt | 40 min | 51 min | 40 min |
| Bürger am Ende | 59 | 45 | 46 |

Bei Tempo 4× sind 40 Spielminuten 10 echte Minuten, dazu kommt die Zeit zum Lesen und Klicken.

## Ergebnisse

| Kriterium | Ergebnis | Wie geprüft |
|---|---|---|
| Neuling weiß, was zu tun ist | erfüllt nach Korrektur | Siehe Anfängerspiel und Mängel |
| Drehen mit R | erfüllt | Wohnhaus, Pilzfarm, Außenposten und Kaserne: Vorschau, Bau und Tür passen, die Kachel vor der Tür ist frei. Eine Kaserne genau über dem Kartenrand gebaut, die Bauleute erreichen sie. |
| Handel mit beiden Nachbarn | erfüllt | Azurier und Khitari: Regeln per Klick eingestellt, Holz verkauft, fremdes Genussmittel gekauft. Bei den Azuriern kamen dafür 24 Punkte Stimmung dazu. |
| Frieden, Krieg, Waffenstillstand | erfüllt | Azurier und Khitari, je beide Nachbarn. Krieg fragt vorher nach. Rund 3 Minuten nach Kriegsbeginn hören die Nachbarn wieder zu, nach spätestens 4½ Minuten galt der Waffenstillstand. |
| Überfall auf das eigene Dorf | erfüllt | Alle drei Völker: Er kam rund 5 Spielminuten nach der Kriegserklärung. Meldung, Sprung per Klick und roter Ring auf der Minimap. Jäger, Polizisten und die Besatzung des Außenpostens wehrten sich. |
| Einsturz bei offenem Menü | erfüllt | Außenposten, Kaserne, Lagerhaus und Polizeiwache: Menü schließt sich, kein Fehler. Die Besatzung steht danach draußen. |
| Niederlage | erfüllt | Schlussfenster erscheint, „Weiter ansehen“ und „Neue Welt“ funktionieren, alle Tasten danach ohne Fehler |
| Angriff per Rechtsklick | erfüllt | Alle drei Völker, Gebäude jeweils zerstört |
| Figur vor dem Ziel | erfüllt nach Korrektur | Eigene gewählte Einheiten und Bürger fangen einen Angriff nicht mehr ab, mit Tests |
| Patrouille, Anhalten, alle wählen | erfüllt | Alle drei Völker, mit P, Q und Knopf |
| Außenposten besetzen und räumen | erfüllt | Alle drei Völker, per Rechtsklick und Knopf |
| Heilung und Sterne | erfüllt | Zu Hause von 30 auf 94 % in 80 Sekunden, mit Priester schneller. Bronze und Silber wurden im Kampf verdient. |
| Phase 1 bis 3 | erfüllt | 54 Prüfungen der Steuerung. Kartennaht in zwei Zoomstufen ohne sichtbaren Sprung. Pfade, Nebel, Minimap, Schule, Forschung, Kriminalität und neue Welt bei allen drei Völkern. |
| Touch | kurz geprüft | 390×844: Fenster ragen nicht hinaus, Schule und Forschung lassen sich antippen |
| Flüssigkeit | erfüllt | 202 Bürger, 50 Gebäude und 25 Einheiten in drei Dörfern: 60 Bilder/s bei drei Zoomstufen, Tempo 1× und 4×, im Kampf 59. Die 150 zusätzlichen Bürger waren künstlich eingesetzt. |
| Speicher | erfüllt | 104 Spielminuten mit rund 45 Bürgern, vorgespult: 23,0 MB nach der ersten Runde, 23,5 MB am Ende |
| Konsole | erfüllt | In keinem Lauf ein Fehler |
| Automatische Tests | alle 1114 bestanden | Nach allen Korrekturen, Typprüfung und Build fehlerfrei |

## Mängel

| Mangel | Status |
|---|---|
| **Dorf blieb stehen:** Die Mine nahm dem Dorf den einzigen Steinmetz. Danach gab es keinen Stein mehr und bis zu acht Baustellen warteten fast eine Stunde. Die Übersicht sagte trotzdem „Alles läuft gut“. In 90 Spielminuten entstand bei keinem Volk eine Einheit. | behoben, mit Tests. Die Übersicht meldet den fehlenden Stein, und beim Einteilen steht „danach bricht niemand mehr Stein“. |
| Zu Marktplatz, Botschaft, Mine, Waffenschmiede, Kaserne und Außenposten gab es keinen Rat | behoben, mit Tests |
| Ein fertiger Marktplatz tat nichts, bis man eine Ware einstellte, und niemand sagte es | behoben, mit Test |
| „Klicke eine Technologie an, die du haben möchtest“ half einem Neuling nicht | behoben, mit Test. Jetzt nennt der Rat eine Technologie und was sie bringt. |
| Tausende Gold sammelten sich ungenutzt, während die Forschung kaum etwas bekam | behoben, mit Test. Der Rat nennt ein höheres Budget. |
| Riss ein Überfall ein Gebäude ein, gab das Spiel der schlechten Stimmung die Schuld | behoben, mit Test |
| Bei der eigenen Niederlage stand da „Die Azurier sind besiegt. Sie haben keine Stadt mehr.“ | behoben, mit Test |
| Rechtsklick auf die eigene, schon gewählte Figur vor einem Ziel wurde zum Laufbefehl | behoben, mit Test |
| Die Nachbarn wiederholten ein unbeantwortetes Friedensangebot etwa alle 5 Minuten | behoben, mit Test. Nach zwei Angeboten warten sie 20 Minuten. |
| Die Automatik schickte den letzten Steinmetz oder Jäger ins Gebäude | behoben, mit Test. Nachträglich geändert, das Anfängerspiel oben lief noch ohne diese Regel. |
| Nachbardörfer fielen zehn Kämpfern in ein bis zwei Minuten: Wachen halfen einander nicht, und ihre Zahl wuchs nie | behoben, mit Tests, siehe Nachprüfung |
| Truppen an einem Gebäude ließen Feinde neben sich gewähren, bis sie selbst getroffen wurden | behoben, mit Test |
| Entdeckte Gebäude ließen sich nicht anklicken, wo ihr Dach über unerforschten Boden ragt. Der Angriff wurde dann zum Laufbefehl. | behoben, mit Test |
| Ab etwa 45 Bürgern bleibt viel Gold übrig, am Ende 2.000 bis 4.000 | offen, Abstimmung der Werte |

## Nachprüfung von Kampf, Nachbarn und Balance

Ein Skript spielte ganze Partien ohne Geschenke und griff nach rund 40 Spielminuten zu Fuß an, je Paarung mit zwei Startwelten:

| Angreifer | 6 einfache Kämpfer | 10 einfache Kämpfer |
|---|---|---|
| Azurier | scheitern | siegen, 7 überleben |
| Khitari | scheitern | siegen, 6 bis 8 überleben |
| Sylvaris | siegen in 3 von 4 Fällen | siegen, 9 überleben |

Die Sylvaris sind am Anfang stärker, ihre Kämpferinnen kosten auch mehr. Bei gleichem Goldeinsatz liegen die drei Völker über alle Ausbaustufen fast gleichauf. Ein Dorf mit höchstens zwei Kämpfern überstand bei jedem Volk 40 Minuten Krieg gegen beide Nachbarn und verlor dabei bis zu sechs Gebäude.

Danach lief das echte Spiel in Chrome für alle drei Völker noch einmal: ausbilden, Krieg erklären, Angriff per Rechtsklick, Sieg. Keine Fehler. Die Truppen standen dabei schon vor dem fremden Dorf.

## Nicht getestet

- Echtes Safari, echte Maus, echtes Trackpad, echtes iPhone und ein sichtbares Fenster.
- Ein Feldzug zu Fuß im sichtbaren Spiel. Er wurde nur in der Simulation gerechnet, siehe Nachprüfung.
- Krieg und Überfall im Anfängerspiel. Beides wurde nur in vorbereiteten Dörfern geprüft.
- Handel und Gespräche der Sylvaris, die Regeln sind für alle Völker gleich.
- Die Online-Version selbst. Geprüft wurde derselbe Code vor dem Hochladen.
- Ob das Spiel Spaß macht und ob ein Mensch die Texte versteht.

## Testliste, etwa 30 Minuten

Lade die Seite neu, damit du die neue Version siehst. Mit **U** öffnest du jederzeit die Übersicht, links steht „Das hilft jetzt“. Mit **3** läuft das Spiel viermal so schnell, die **Leertaste** hält es an.

1. Drücke **3** und dann **U**. Klicke immer auf den obersten Rat und mache, was er sagt. Nach etwa 6 bis 8 Minuten steht der Marktplatz.
2. Drücke beim nächsten Haus vor dem Bauen auf **R**. Das Haus dreht sich, die Tür zeigt zur anderen Seite. Klicke auf eine grüne Stelle.
3. Klicke auf den Marktplatz, dann auf „Holz“ und auf „Verkaufen“. Klicke danach auf dein Genussmittel (bei den Azuriern „Pilzschnaps“), auf „Einkaufen“ und auf „Hoch“. Kommt die Ware an, steigt oben die Stimmung.
4. Folge weiter den Ratschlägen, bis die Botschaft einen Diplomaten hat. Drücke **G**. Bietet ein Nachbar Frieden an, klicke auf „Annehmen“.
5. Folge weiter den Ratschlägen, bis die Kaserne fertig ist. Das dauert noch einmal etwa 8 bis 12 Minuten. Bilde zwei Kämpfer für „Fernkampf“ aus.
6. Folge dem Rat zum Außenposten und baue ihn. Drücke **Q**, damit sind alle Truppen gewählt. Klicke mit rechts auf den Außenposten. Beide gehen hinein.
7. Klicke auf den Außenposten und dann auf „Alle herausschicken“. Drücke **Q**, dann **P**, und klicke auf eine Wiese. Die Truppen laufen hin und her. Schicke sie danach wieder in den Außenposten.
8. Drücke **G** und klicke bei einem Nachbarn auf „Krieg erklären“ und „Ja, Krieg“. Nach etwa anderthalb Minuten bei Tempo **3** kommt „Deine Stadt wird angegriffen“. Klicke auf die Meldung und sieh zu, wie sich dein Dorf wehrt.
9. Drücke **G** und klicke auf „Waffenstillstand anbieten“. Lehnen sie ab, warte eine Minute und versuche es noch einmal.
10. Schreib mir, an welcher Stelle du nicht wusstest, was zu tun ist.
