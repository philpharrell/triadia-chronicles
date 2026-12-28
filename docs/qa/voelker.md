# QA-Abnahme Völker

**Datum:** 28.12.2026. **Geprüft:** Arbeitsstand auf dem Branch `voelker`, der auf Phase 3 aufbaut.
**Ergebnis:** Abgenommen, mit den offenen Punkten unten.

Geprüft wurde in Chrome ohne sichtbares Fenster. Figuren, Gebäude und Leistung prüfte ISO_ENGINE, alles Übrige der ORCHESTRATOR. Eine eigene Abnahme durch UI_AUDIO_CAMPAIGN_QA gab es für diesen Teil nicht.

## Ergebnisse

| Vorgabe | Ergebnis | Wie geprüft |
|---|---|---|
| Neue Figuren je Volk, 15 bis 20 % größer | erfüllt | Alle 17 Berufe und Kriminelle je Volk nebeneinander und im Dorf angesehen. 18 % größer. |
| Khitari: Honig und Met | erfüllt | Namen in Katalog, HUD und Design-Dokument, Wabenfarm, Met-Brauerei, Waren und Symbole im Bild |
| Umwandlung 1:2 in Nahrung | unverändert | Test mit Goldhonig |
| Azurier: Forschung +10 %, Restaurieren 20 % günstiger | erfüllt | Test gegen ein Volk ohne diesen Bonus |
| Sylvaris: Beete +15 %, Wurfweite +15 % | erfüllt | Test. Mehr Schaden bedeutet bei der Jagd schnellere Treffer. Fernkämpferinnen kommen in Phase 4. |
| Khitari: Träger +15 % | erfüllt | Test, Späher bleiben gleich schnell. Händler kommen in Phase 4. |
| Sechs Bilder unter festen Namen | erfüllt | Test. Phils Dateien sind unverändert, je 400 bis 958 KB. |
| Fehlendes Bild | erfüllt | Build ohne die Bilder: Farbverlauf statt Bild, das Spiel startet normal |
| Ladebildschirm und Völkerkarte | erfüllt | Bilder bei 1512×830, 1200×640 und in Handybreite |
| Leistung | erfüllt | 200 Bürger und 60 Gebäude: 55 bis 60 Bilder/s |
| Automatische Tests | alle 772 bestanden, verteilt auf zwei Läufe ohne Zeitlimit | Typprüfung und Build fehlerfrei. Keine Datei über 350 Zeilen, kein `any`-Typ, kein TODO. |

## Offen

- Beim Wechsel des Volks ruckelt das Bild kurz, gemessen bis zu 0,24 Sekunden mit 200 Bürgern.
- In niedrigen Fenstern muss man in der Völkerkarte scrollen, um die Geschichte zu lesen. Die Stärke steht oben.
- Übersichtsbild und Abendbild sind eingebunden, erscheinen aber erst mit Hauptmenü und Kampagne.

## Nicht getestet

- Safari, echtes Trackpad und iPhone
- Ein langes Spiel mit den neuen Boni. Ob sie sich ausgewogen anfühlen, zeigt erst das Spielen.

## Testliste für 5 Minuten

1. Lade die Seite neu. Du siehst kurz dein Landschaftsbild mit dem Namen Triadia.
2. Klicke unten rechts auf das Fähnchen. Die Völkerkarte geht auf und zeigt Bild und Stärke der Azurier.
3. Klicke auf „Sylvaris“, dann auf „Khitari“. Häuser, Bürger, Farben und Bild wechseln.
4. Bleibe bei den Khitari. Oben steht jetzt „Goldhonig“ mit einem Honigglas.
5. Zoome mit zwei Fingern an die Bürger heran. Du solltest Fühler, Flügel und das Werkzeug erkennen.
