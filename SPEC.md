# SPEC.md – Technische Spezifikation

Verbindliche Spielmechanik: `01_GAME_DESIGN_1TO1.md`. Phasen: `02_ARCHITECTURE_PHASES.md`. Dieses Dokument hält die technischen Entscheidungen fest.

## Schichten
1. **Verträge** `src/core/contracts.ts` (Sammelexport aus `src/core/contracts/`). Änderungen nur durch `[ORCHESTRATOR]`.
2. **Simulation, ohne DOM und ohne Pixi:** `src/sim`, `src/world`, `src/economy`, `src/citizens`, `src/city`, `src/tech`, `src/diplomacy`, `src/military`, `src/ai`, `src/data`. `src/sim/Simulation.ts` besitzt den Zustand und ruft die Fachmodule in fester Reihenfolge auf.
3. **Darstellung:** `src/engine`, `src/assets` (PixiJS 8, WebGL2). Liest den Zustand, schreibt ihn nie.
4. **HUD:** `src/ui` (DOM). Steuert das Spiel nur über `GameController`.
5. `src/core/GameEngine.ts` verbindet alles.

## Zeit und Determinismus
Feste Schritte mit 10 Hz, Darstellung interpoliert zwischen zwei Schritten. Zufall nur über den gesetzten Generator (`createRng`), nie `Math.random()` in der Simulation. Gleicher Seed ergibt die gleiche Welt (`?seed=123`).

## Koordinaten
- Kachelkoordinaten als Gleitkommazahl auf dem Torus, `x` in `[0,width)`, `y` in `[0,height)`. Kachelmitte bei `+0.5`.
- Abstände immer über `src/core/torus.ts`, Projektion über `src/core/iso.ts` (Raute 64×32 Weltpixel).
- Der Torus wiederholt sich auf dem Bildschirm entlang `(width·32, width·16)` und `(-height·32, height·16)`.

## Grafik und Sprite-Slots
Jede Grafik hat einen Schlüssel in `src/assets/spriteRegistry.ts`. Liegt ein PNG im passenden Pfad unter `public/assets/`, ersetzt es die prozedurale Grafik ohne Codeänderung. Namensschema und Ankerpunkte: `public/assets/README.md`.

## Bedienung: Desktop zuerst
Maßgeblich ist das MacBook mit Safari und Chrome, breitem HUD und Retina-Auflösung (Vorgabe von Phil, 25.12.2026).
- **Maus:** Linksklick wählt aus, Ziehen mit links zieht den Auswahlrahmen, Umschalt ergänzt, Doppelklick wählt gleiche Berufe. Rechtsklick gibt Laufbefehle oder öffnet das Kontextmenü. Mausrad zoomt, Ziehen mit rechter oder mittlerer Taste verschiebt die Karte.
- **Trackpad:** zwei Finger verschieben, Pinch zoomt.
- **Tastatur:** WASD und Pfeiltasten verschieben, weitere Tasten stehen in den Tooltips und in der Steuerungshilfe.
- **Touch** ist ein schlanker Ersatz (ein Finger schiebt, zwei zoomen, Tippen wählt). Er darf das Desktop-Layout nicht verkleinern oder vereinfachen.

## Regeln
TypeScript `strict`, kein `any`, höchstens 350 Zeilen je Datei, keine Platzhalter. Werte, die Simulation und HUD gemeinsam brauchen, stehen in `src/data/`, damit das HUD keine Fachmodule lädt.

## Verbindliche Design-Referenz
Phil hat den Look aus Phase 1 am 25.12.2026 als Referenz für alle weiteren Phasen festgelegt: warmer, handgezeichneter HD-Isometrie-Stil, eigene Architektur und Plantagen je Volk, die Bäume, das Pergament-HUD und die dynamischen Akzentfarben des Volks. Neue Grafiken nutzen dieselben Werkzeuge in `src/assets/kit/`, dasselbe Licht von links oben und dieselben Paletten.

## Prüfregel
Kein laufender Server (`npm run dev`, `vite preview`). Geprüft wird mit `npx tsc --noEmit`, `npm run build` und `npm test`. Sichtprüfungen öffnen den fertigen Build ohne Server in einem Chrome, der sich danach selbst beendet.

## Phase 2: Regeln der Simulation
**Start:** Rathaus, ein kleines Wohnhaus und eine Schule stehen fertig. Bürger: 1 Baumeister, 1 Holzfäller, 4 Träger. Lager: 18 Holz, 18 Stein, 15 Nahrung, 300 Gold.

**Gebäude im Baumenü:** kleines Wohnhaus, Schule, Lagerhaus, Spezial-Plantage, Spähturm. Weitere Gebäude ab Phase 3, siehe unten.

**Bauplatz:** Alle Kacheln liegen im Hoheitsgebiet, sind erkundet, kein Wasser und frei von Gebäuden, Rohstoffen und Bauschutt. Gebäude dürfen Wand an Wand stehen. Die Kachel vor jeder Tür bleibt frei, alle Türen, Bürger und Truppen bleiben zu Fuß erreichbar, auch die neue Tür vom Rathaus aus. Gold wird sofort fällig.

**Wegräumen:** Der Spieler kann einzelne Bäume und Felsen im Stadtgebiet vormerken: über „Baum fällen“ oder „Felsen abbauen“ im Menü, oder indem er im Bau-Modus auf einen Platz klickt, dem nur Bäume oder Felsen im Weg stehen. Holzfäller und Steinmetze erledigen Vorgemerktes zuerst und bis zum letzten Stück. Ist das Lager voll, räumen sie trotzdem weiter, der Rohstoff geht dann verloren.

**Baustelle:** Träger holen Holz und Stein aus dem Lager (bis zu 2 je Gang). Ein Baumeister baut, höchstens bis zum Anteil des gelieferten Materials. Ohne Baumeister geschieht nichts. Mehrere Baumeister bauen schneller.

**Abriss:** Das Gebäude verschwindet sofort. Auf seinen Kacheln bleibt Bauschutt mit zusammen der Hälfte des verbauten Steins (mindestens 1). Steinmetze und freie Träger bringen ihn ins Lager. Unverbautes Holz und Stein einer Baustelle kommt vollständig zurück, soweit Platz ist. Das Rathaus und die letzte fertige Schule lassen sich nicht abreißen, damit eine Stadt nie ohne Ausbildung festsitzt.

**Betrieb:** Plantage braucht einen Plantagenbauer, Spähturm einen Späher. Pausierte Gebäude kosten keinen Unterhalt und wirken nicht (kein Wohnraum, keine Lagerkapazität, keine Ausbildung).

**Betreiber zuweisen:** Der Spieler kann jeden Posten selbst besetzen, ablösen oder leeren. Ein Bürger ohne passenden Beruf geht zuerst in die Schule und übernimmt nach dem Abschluss, so lange arbeitet der bisherige Betreiber weiter. Wer eingeteilt ist, behält seinen Posten: Nach einem Laufbefehl oder einer Pause des Gebäudes kehrt er dorthin zurück. Die Einstellung „Betreiber automatisch zuweisen“ ist anfangs an. Dann übernimmt der nächste freie Bürger mit passendem Beruf leere Posten von selbst, verdrängt aber niemanden. Wen der Spieler abzieht, den setzt die Automatik nicht wieder in dasselbe Gebäude. Ist sie aus, bleiben Posten leer, bis der Spieler jemanden einteilt.

**Bevölkerung:** Limit = Rathaus 3 + 3 je kleinem Wohnhaus. Bei genug Nahrung und freiem Platz entsteht etwa alle 40 Sekunden ein Träger, gegen 2 Nahrung. Über dem Limit wächst nichts, niemand verschwindet.

**Nahrung:** Jeder Bürger isst 1 Nahrung in 90 Sekunden. Unter 5 Nahrung gilt sie als „knapp“, dann wächst die Bevölkerung nicht mehr. Bei 0 herrscht „Hungersnot“, dann sinkt zusätzlich das Arbeitstempo auf die Hälfte. Beeren allein ernähren das Startdorf und einige Bürger mehr. Mit etwa 12 Bürgern wird Nahrung ohne Jäger oder Plantage nach rund 5 Minuten knapp, mit etwa 18 braucht es eine weitere Quelle. Ein hungerndes Dorf erholt sich, sobald ein Jäger oder eine Plantage dazukommt.

**Ausbildung:** Ein Schüler lernt zur Zeit, die übrigen warten. Jede Schule hat eine eigene Warteschlange. Kosten und Dauer stehen in `src/data/professions.ts`. Nach Abbruch einer begonnenen Ausbildung bleibt der alte Beruf, das Gold ist verloren.

**Rohstoffe:** Holzfäller fällen Bäume, Steinmetze brechen Felsen, Träger pflücken Beeren. Abgeerntete Bäume und Felsen verschwinden. Bäume wachsen langsam nach, Beerensträucher bleiben stehen. Rund ums Dorf (30 Kacheln, mindestens die 8 nächsten Sträucher) reifen zusammen alle 20 Sekunden 2 Beeren, auf jeder Karte gleich viele. Zum Start tragen die 2 nächsten Sträucher. Felsen kommen nicht zurück.

**Jagd:** Drei Schläge erlegen ein Tier, der Jäger trägt Fleisch ins Lager (Hase 2, Hirsch 5, Wildschwein 6). Danach ruht der Jäger etwa 30 Sekunden je Fleisch, bei knapper Nahrung jagt er ohne Pause. Der Bestand erholt sich langsam und stirbt nie aus.

**Plantage:** 9 Beete, bepflanzt und gepflegt vom Plantagenbauer. Ein reifes Beet bringt 1 Spezialrohstoff, Träger ernten. Eine Plantage ohne Jäger im Umkreis von 9 Kacheln lockt gelegentlich Wildtiere an, die Beete leer fressen.

**Lager:** Kapazität je Gut = 25 (Rathaus) + 25 je Lagerhaus. Ist ein Gut voll, wird es nicht mehr abgebaut oder abtransportiert.

**Konverter:** Eingehender Spezialrohstoff wird im eingestellten Verhältnis (0 bis 100 %) zu Nahrung, 1 zu 2, soweit Platz ist. Ist das Lager für den Spezialrohstoff voll, wird der Überschuss ganz zu Nahrung, außer der Konverter steht auf 0 %. „Sofort umwandeln“ nimmt den ganzen Bestand.

**Finanzen:** Alle 60 Sekunden 3 Gold Steuer je Bürger minus Unterhalt aus dem Katalog. Das Gold fällt nicht unter 0. Motivation, Bank und Forschung ändern das ab Phase 3.

## Phase 3: Regeln der Simulation
Zahlen stehen in `src/data/` und in den Fachmodulen. Das Spiel ist für Einsteiger gedacht: Probleme kündigen sich an, und jedes Dorf kann sich aus eigener Kraft erholen.

**Reich und Städte:** `SimState.realms` enthält Kasse und Forschung je Volk, das erste Reich gehört dem Spieler. `SimState.cities` enthält alle Städte. Jede Stadt hat ein eigenes Lager, eigene Bürger, eigenen Konverter, eigene Bevölkerung und Stimmung. Bürger arbeiten, essen und lernen nur in ihrer Stadt.

**Freischaltung:** Am Anfang bekannt sind Holzfällerei und Steinmetzkunst (`START_TECHS`). Gebäude und Berufe brauchen ihre Technologie, was schon steht oder gelernt ist, bleibt. Technologien für Phase 4 sind erforschbar, weil andere auf ihnen aufbauen. Ihre Gebäude und Berufe kommen mit Phase 4.

**Forschung:** Ein Labor mit Gelehrtem erforscht die Warteschlange. Der Regler legt das Budget je Abrechnung fest, 1 Gold = 1 Punkt. Gold wird laufend und nur verbraucht, wenn wirklich geforscht wird. Mehrere Labore und eine Bibliothek mit Gelehrtem geben Bonuspunkte. Wer ein Ziel wählt, reiht fehlende Voraussetzungen mit ein. Bei Budget 0 warnt das Spiel „Du investierst nichts in Forschung“.

**Motivation:** 0 bis 100 je Stadt. Sie nähert sich langsam der Summe benannter Ursachen (`MoraleState.causes`): Grundwert, Nahrung, Vergnügungsgebäude, Luxusgüter, Kriminalität, unerfüllte Wünsche, Verfall. Hohe Motivation bringt mehr Steuern und schnellere Arbeit, niedrige weniger Steuern, langsame Arbeit, keinen Nachwuchs und Verfall. Niemand wandert ab.

**Wünsche:** Mit der Einwohnerzahl wünscht sich die Stadt nacheinander Wirtshaus, Zeitungsstand, Polizei, Tempel, Luxusgüter, Theater und Bibliothek. Gewünscht wird nur, was erforscht oder mit dem jetzigen Wissen erforschbar ist. Ein Wunsch drückt die Motivation erst nach einer Schonfrist.

**Luxusgüter:** Die Luxus-Fabrik mit Wirt macht aus 1 Spezialrohstoff 1 Luxusgut. Die Bürger verbrauchen es langsam. Der Konverter und die Fabrik teilen sich den Rohstoff: Die Fabrik nimmt nur, was im Lager liegt.

**Kriminalität:** Ab einer gewissen Stadtgröße steigt sie langsam, bei schlechter Motivation schneller. Kriminelle stehlen Waren oder Gold oder beschädigen Gebäude und fliehen. Eine Polizeiwache mit Polizist senkt sie, Polizisten gehen Streife und fangen Kriminelle. Weitere Polizisten ohne Wache fangen ebenfalls.

**Verfall:** Unter einer Motivationsschwelle sinkt der Zustand der Gebäude langsam. Bei 0 stürzt ein Gebäude ein und hinterlässt Bauschutt. Restaurieren kostet Gold, einzeln oder für die ganze Stadt. Das Rathaus und die letzte Schule verfallen nur bis 20 %, damit eine Stadt nie verloren ist.

**Beeren:** Freie Träger sammeln Beeren nur, bis das Lager zu 60 % mit Nahrung gefüllt ist. Je Stadt hängen höchstens 30 reife Portionen. Mehr bringen Jäger, Plantage und Konverter.

**Bank:** Mit Bankier steigen die Steuern der Stadt spürbar. Mehrere Banken in einer Stadt wirken nur einmal.

**Stadt gründen:** Ein ausgebildeter Stadtgründer wählt einen erkundeten Platz außerhalb der eigenen Gebiete. Vorräte und Gold (`FOUNDING_SUPPLIES`) gehen sofort aus der Heimatstadt ab. Er zieht mit bis zu zwei freien Trägern los, mindestens zwei Träger bleiben zu Hause, vor Ort steht sofort ein Rathaus. Er wird dort Baumeister. Scheitert die Reise, kommen Vorräte und Gold zurück. Bürger ziehen um, wenn sie per Rechtsklick auf das Rathaus der anderen Stadt geschickt werden.

**Stadtgebiet:** Der Radius beträgt anfangs 14 Kacheln und wächst ab 24 Einwohnern um eine Kachel je 8 weitere, höchstens auf 18. Er schrumpft nicht. Zwei Rathäuser brauchen 28 Kacheln Abstand. Was sich später überschneidet, gehört der näheren Stadt.

**Reihenfolge je Schritt:** Stadt, Forschung, Wirtschaft und Bürger, Trampelpfade, Nebel. Die Stadt berechnet `morale.tempo`, Steuern, Unterhalt und Kriminalität. Die Wirtschaft bewegt Kriminelle und Polizisten.

## Völker
Alle Völker teilen sich Grundwaren, Gebäude und Bauablauf. Unterschiede sind Aussehen, Namen, Spezialkette und Boni.

**Boni:** `NationDef.bonus` enthält Faktoren, `bonusText` dieselben Boni in Worten. Ein Test vergleicht die Zahlen.
- **Azurier:** Forschung +10 % (mehr Punkte für dasselbe Gold), Restaurieren 20 % günstiger
- **Sylvaris:** Jägerinnen werfen 15 % weiter und erlegen Wild schneller, der letzte Schlag bleibt aus der Nähe. Beete wachsen 15 % schneller, auch bei Pflege.
- **Khitari:** Träger laufen 15 % schneller, mit und ohne Ware

Forschung und Restaurierung richten sich nach dem Volk des Reichs, Beete nach dem Gebäude, Jagd und Tempo nach dem Bürger.

**Große Bilder:** `src/assets/artRegistry.ts` ist die einzige Stelle mit Dateinamen. `artPicture(id, klasse)` zeigt das Bild über einem Farbverlauf. Fehlt die Datei, bleibt der Verlauf. Eine Datei unter gleichem Namen zu überschreiben genügt. Völkerbilder laden erst, wenn die Karte offen ist.

## Phase 4: Regeln der Simulation
Zahlen stehen in `src/data/` und als Konstanten am Anfang der Fachmodule. Niemand wird ohne eigenes Zutun angegriffen: Krieg gibt es nur, wenn der Spieler ihn erklärt.

**Drehen:** Jedes Gebäude hat eine Eingangsseite (`facing`): `left` ist vorne links (Tür bei y + size), `right` vorne rechts (Tür bei x + size). Ohne Wahl nimmt die Prüfung die Seite zum Rathaus. Dreht der Spieler im Baumodus, gilt seine Wahl auch für die nächsten Gebäude. Ist nur die gewählte Seite versperrt, heißt der Grund `doorBlocked`. Bild, Baustelle, Schatten, Verfall, Umriss und Effekte zeigen dieselbe Seite wie die Tür, das Licht fällt immer gleich.

**Nachbarn:** Im Spiel leben auf einer Karte mit 96 × 96 Kacheln die beiden anderen Völker als Nachbarn (`RealmState.controller = 'neighbor'`), jedes mit einem fertigen Dorf. Tests ohne `neighbors` laufen wie bisher allein auf 72 × 72. Die Dörfer wirtschaften mit denselben Regeln wie der Spieler. `src/ai` sorgt dafür, dass sie nicht verhungern oder verarmen, bildet Ersatz für gefallene Truppen aus, antwortet auf Angebote und stellt Handelsregeln ein. Sie bauen, forschen und gründen nichts. Das kommt mit der Gegner-KI in Phase 5.

**Verhältnisse:** Zwischen je zwei Reichen gilt Krieg, Waffenstillstand oder Frieden, anfangs Waffenstillstand. Krieg gilt sofort nach der Erklärung. Waffenstillstand (aus dem Krieg) und Frieden (aus dem Waffenstillstand) sind Angebote, brauchen eine besetzte eigene Botschaft und die Zustimmung der anderen Seite. Ein Angebot verfällt nach `OFFER_SECONDS`. Angebote der Nachbarn kommen nur, wenn der Spieler sie in einer besetzten Botschaft empfangen kann. Gekämpft wird nur im Krieg.

**Nachbarn im Krieg:** Sie verteidigen ihr Dorf und schicken in größeren Abständen kleine Überfälle, den ersten frühestens nach vier Minuten. Nach einer Weile nehmen sie einen Waffenstillstand an und bieten ihn auch selbst an. Ihre Wache wächst ab Minute 15 langsam um bis zu vier Kämpfer (`GROWTH`). Bei einem Angriff kämpfen alle Wachen zusammen, danach sammeln sie sich am Rathaus. Nach zwei unbeantworteten Friedensangeboten fragen sie nur noch alle 20 Minuten.

**Handel:** Ein Marktplatz mit Händler handelt mit jeder anderen eigenen Stadt und mit jedem Volk, mit dem kein Krieg herrscht, sofern dort ein Marktplatz steht. Regeln gelten je Stadt und Ware (`TradeRule`): Einkauf, Verkauf, Mindestbestand, Höchstbestand, Preis. Zwischen fremden Reichen entsteht ein Geschäft, wenn eine Seite verkauft, die andere kauft und der Preis des Käufers mindestens der des Verkäufers ist. Bezahlt wird die Mitte beider Preise, im Frieden zahlen und verlangen Nachbarn Preise, die für den Spieler besser sind. Zwischen eigenen Städten fließt kein Gold. Der Händler läuft wirklich hin und zurück, trägt höchstens `TRADE_LOAD` Stück und nimmt auf dem Rückweg etwas mit, wenn es passt. Bei Krieg kehrt er um. Sein Marktplatz arbeitet auch, während er unterwegs ist.

**Fremde Waren:** Fremdes Genussmittel landet in `storage.delicacies` je Volk, wird langsam verbraucht und hebt die Motivation stark (Ursache `delicacy`). Fremde Spezialware wird beim Käufer zu Nahrung, 1 zu 2. Weiterverkaufen lässt sich beides nicht.

**Eisen und Waffen:** Die Mine mit Steinmetz macht aus 1 Holz 1 Eisen und lässt einen kleinen Holzvorrat für Baustellen liegen. Den letzten freien Steinmetz oder Jäger setzt die Automatik in kein Gebäude, der Spieler darf es. Die Waffenschmiede mit Waffenschmied macht aus 1 Eisen 1 Waffe.

**Truppen ausbilden:** Kaserne, Tierfarm (Jäger als Betreiber) und Magierturm (Gelehrter als Betreiber) haben eine Warteschlange (`BuildingState.muster`). Beim Einreihen werden Gold und Waffen fällig, Voraussetzung ist `UnitDef.requiresTech`. Ein freier Träger geht hin und wird zur Einheit. Er zählt danach nicht mehr zur Bevölkerung, isst nicht und bekommt Sold (`UnitDef.upkeep`). Reicht das Gold für den Sold nicht, kämpfen die Truppen schwächer, niemand desertiert.

**Kampf:** Einheiten schlagen in festem Abstand zu. Ihr Schaden ist `damage`, gegen Gebäude mal `buildingDamageFactor`, bei `splash` mit Flächenschaden an Feinden. `eliteTraining` beschleunigt die Ausbildung aller Truppen (`TechEffects.drill`). Ohne Befehl greifen sie Feinde in der Nähe an und kehren zurück. Mit Angriffsbefehl auf eine Einheit bleiben sie am Ziel (Fokusfeuer), Belagerer und Saboteure auch bei Gebäuden. Andere Truppen stellen auf dem Weg zu einem Gebäude und auch dort zuerst jeden Feind in der Nähe. Am Rathaus wirken 75 % des Gebäudeschadens, bei Saboteuren 25 %. Flieger fliegen geradeaus über Wasser und Häuser. Der Sprengkäfer zündet sich nicht selbst mit. Der Bonus der Sylvaris (`ranged`) gilt für Reichweite und Schaden der Einheiten mit Rolle `ranged`.

**Erfahrung:** Schaden und Heilung bringen Erfahrung. Bronze, Silber und Gold erhöhen Schaden und Heilung um 25, 50 und 100 % (`STAR_BONUS`). Beim Aufstieg erholt sich die Einheit ein Stück.

**Heilung:** Heiler versorgen verwundete eigene Einheiten in Reichweite von selbst. Ein Tempel mit Priester heilt eigene Einheiten in seiner Nähe. Außerhalb eines Kampfes erholen sich Einheiten im eigenen Stadtgebiet langsam.

**Außenposten:** Nur Fernkämpfer (`ranged`) beziehen ihn, 2 im kleinen, 3 im großen (`OUTPOST_SLOTS`). Drinnen schießen sie weiter und sind unverwundbar, bis er fällt. Dann stehen sie davor. Ein fertiger, nicht pausierter Außenposten erweitert das Stadtgebiet um seinen Umkreis (`SettlementState.outposts`). Fällt er weg, bleiben schon gebaute Häuser stehen.

**Bürger im Krieg:** Jäger und Polizisten verteidigen ihre Stadt gegen Feinde im Stadtgebiet, deutlich schwächer als Soldaten. Bürger sterben nie: Wer verwundet wird, geht heim und fällt eine Weile aus. Feinde greifen nur Truppen, Verteidiger und Gebäude an.

**Fall einer Stadt:** Fällt im Krieg das Rathaus, verschwinden alle Gebäude und Bürger der Stadt (`cityLost`). `CityService` entfernt die Stadt aus `state.cities`, Wirtschaft und Militär räumen im nächsten Schritt auf, was dazugehört. Ein Reich ohne Stadt ist besiegt (`defeated`), seine Truppen verschwinden. Gewonnen ist das Spiel, wenn alle Nachbarn besiegt sind, verloren ohne eigene Stadt.

**Meldungen:** Ereignisse gibt es nur für das Reich des Spielers, außer `cityLost` und `realmDefeated`, die für alle gelten.

**Reihenfolge je Schritt:** Stadt, Forschung, Wirtschaft und Bürger, Militär, Diplomatie, Nachbarn, Trampelpfade, Nebel.
