# 01 – VOLLSTÄNDIGE SPIELMECHANIK-SPEZIFIKATION (TRIADIA)

## A. Welt, Karte & Kernregeln
- **Nahtlose Torus-Welt (Wrap-Around):** Isometrische 2D-Kachelwelt ohne harte Ränder – wer über den linken/oberen Kartenrand läuft, erscheint nahtlos auf der gegenüberliegenden Seite.
- **Dynamische Trampelpfade:** Bürger bewegen sich frei über das Terrain; häufig genutzte Laufwege trampeln automatisch sichtbare Pfade in den Boden, auf denen Bürger spürbar schneller laufen.
- **Hoheitsgebiet & Städte:** Jede Stadt gehört zu einem **Rathaus** mit kreisförmigem Stadtgebiet. Wird ein **Rathaus zerstört**, verschwinden sofort alle Gebäude und Bürger dieser Stadt. Neue Städte werden durch einen ausgebildeten **Stadtgründer** auf freiem Land errichtet. **Außenposten** erweitern die Stadtgrenzen.
- **Wildtiere:** Streifen über die Karte, dienen Jägern als Nahrungsquelle – **fressen aber ungeschützte Plantagen auf** („Tiere fressen deine Plantagen auf!“), weshalb Jäger in der Nähe wichtig sind.
- **Spielmodi:** (1) **Einführung** (5 geführte Lern-Missionen), (2) **Kampagne** (3 Völker mit eigenständigen Missionen, datengetrieben per JSON, startend mit 6 spielbaren Archetyp-Missionen + erweiterbar auf je 10), (3) **Endlosspiel** (frei wählbare Kartengröße, Volk, Gegnerzahl und Startressourcen).

## B. Die 3 völlig unterschiedlichen Völker (Original-IP)
Alle 3 Völker teilen sich die strategische Tiefe, haben aber eigene Architektur, eigene Namen, eigene Spezial-Warenketten, eigene Unterhaltungsgebäude und eigene Militäreinheiten:

| Merkmal | 1. **Azurier** (Gemütliche Tüftler) | 2. **Sylvaris** (Stolze Waldkriegerinnen) | 3. **Khitari** (Clevere Insektoide) |
|---|---|---|---|
| **Optik & Architektur** | Warm-gemütliche Rundhäuser, blaue Haut, humorvoll | Elegante Holz-/Steintempel, grüne/goldene Banner | Organische Chitin-/Waben-Kuppeln, bernsteingelb |
| **Ausbildungsgebäude** | Schule | Schule | Verpuppungsstätte |
| **Spezial-Plantage** | Pilzfarm (Pilze) | Kakaoplantage (Kakao) | Wabenfarm / Nektar-Imkerei (Goldhonig) |
| **Luxus-Genussmittel** | Pilzschnaps (Brennerei) | Schokotörtchen (Konditorei) | Honigmet / Nektar-Elixier (Met-Brauerei) |
| **Haupt-Vergnügen** | Wirtshaus & Zirkus | Kriegertafel & Theater | Fest-/Summhalle & Arena |
| **Kaserne-Einheiten** | Bogenschütze, Schwertkämpfer, Hammerträger, Saboteur | Armbrustschützin, Langschwertkämpferin, Saboteurin | Feuerspucker (Pyro), Klauenkrieger, Berserker |
| **Tier-/Belagerungsfarm** | Reit-Kreaturen (Sprengkäfer, Flugdrache, Nektar-Heiler) | Katapult & Kanone | Saboteur-Käfer, Spuck-Kreatur, Brutwächter |
| **Volksbonus** | +10 % Forschungsgeschwindigkeit, Restaurierung 20 % günstiger | +15 % Reichweite und Schaden für Jägerinnen und Fernkämpferinnen, Plantagen wachsen 15 % schneller | Träger und Händler laufen und tragen 15 % schneller |
| **Erscheinung** | Klein, stämmig, blaue Haut, runde Gesichter, Latzhosen und Schürzen, Schiebermützen oder Tüftlerbrillen | Schlank, hochgewachsen, geflochtene Haare, Blätterschmuck, grün-braune Lederrüstung | Aufrecht gehende, bernsteingelbe Insektoide mit Fühlern, hellen Flügeln, Werkzeuggürteln und Honiggefäßen |
| **Magie-Gebäude** | Magierturm (Magier & Meistermagier) | Alchemiebau (Alchemistin & Meisterin) | Beschwörerstätte (Anbeter & Beschwörer) |

Wirtschaft und Bauablauf sind für alle Völker gleich, auch die Umwandlung 1:2 der Spezialware in Nahrung. Unterschiede entstehen nur durch die Zeilen dieser Tabelle.

## C. Bürger-, Berufs- & Betreiber-System (Kern-Besonderheit)
- **Bevölkerungswachstum:** Wohnhäuser erhöhen das Bevölkerungslimit (Kleines Wohnhaus = 3 Bürger, Großes Wohnhaus = 6–8 Bürger, wirtschaftlicher pro Unterhalt; Rathaus allein trägt 3 Bürger). Bei guter Motivation und genug Nahrung entstehen im Rathaus/Wohnhaus neue **freie Träger**.
- **Berufsschule / Verpuppungsstätte (Warteschlange + Umschulung):**
  - Jeder Beruf wird ausgebildet, indem ein freier Träger in die Schule geschickt wird (kostet Geld + Ausbildungszeit 0–100 %, Warteschlange möglich).
  - **Umschulung:** Bestehende Fachkräfte können jederzeit wieder in die Schule geschickt und zu Trägern oder anderen Berufen umgeschult werden.
  - **Zivile Berufe:** Träger, Baumeister, Holzfäller, Steinmetz/Bergarbeiter, Jäger, Gelehrter, Plantagenbauer, Späher, Händler, Diplomat, Polizist, Wirt, Zeitungsjunge, Bankier, Priester/Heiler, Waffenschmied, Stadtgründer.
- **Betreiber-Pflicht:** Fast alle Funktions- und Produktionsgebäude benötigen einen passenden ausgebildeten **Betreiber**, um zu arbeiten (Statusmeldungen: *„Dem Gebäude fehlt ein Betreiber“* → *„Ein Gebäude hat seinen Betrieb aufgenommen“*). Ohne Baumeister können keine Gebäude errichtet werden!
- **Bau- & Abriss-Logik:** Träger liefern benötigtes Holz/Stein zur Baustelle; der Baumeister baut das Gebäude. Beim **Abriss** oder der Zerstörung eines Gebäudes bleibt **Bauschutt** liegen, aus dem Träger/Steinmetze einen Teil der Steine zurückgewinnen können.

## D. Ressourcen, Lager & Warenketten
- **Grundrohstoffe:**
  - **Holz:** Holzfäller fällt Bäume (Wälder wachsen langsam nach).
  - **Stein:** Steinmetz baut Felsen ab oder sammelt Bauschutt ein.
  - **Nahrung:** Jäger erlegen Wildtiere (3 Schläge → direkt Nahrung), Sammler pflücken Beeren/Früchte, ODER Umwandlung aus Spezial-Plantagen.
  - **Eisen:** Mine (betrieben durch Bergarbeiter/Steinmetz) verbraucht **Holz** und fördert **Eisen**.
  - **Waffen:** Waffenschmiede wandelt **Eisen** in **Waffen** um (Voraussetzung für fortgeschrittene Militäreinheiten).
- **Spezial-Rohstoff & Prozent-Umwandlung (wichtigste Wirtschaftsmechanik!):**
  - Plantagenbauer pflanzt Pilze / Kakao / Honigwaben an; sobald sie reif sind, tragen Träger sie ins Lager.
  - Im Lager-/Rathausmenü gibt es einen **Schieberegler (0–100 %)** für die automatische Umwandlung in Nahrung (**1 Spezialrohstoff = 2 Nahrung**) sowie einen Sofort-Umwandeln-Button. Der Rest geht an die Luxus-Fabrik (Pilzschnaps / Schokotörtchen / Honigmet) oder in den Handel.
- **Lagerkapazität:** Rathaus lagert 25 Einheiten pro Gut; jedes **Lagerhaus** erhöht die Kapazität um **+25**. Volle Lager melden *„Deine Lager sind voll“* und stoppen den Abtransport.

## E. Finanzen, Steuern, Forschung, Bedürfnisse & Kriminalität
- **Finanzsystem:**
  - **Einnahmen:** Steuern der Bürger (höher bei guter Motivation + verstärkt durch die **Bank**), Verkauf von Waren über den Marktplatz.
  - **Ausgaben:** Jedes aktive Gebäude hat **laufende Fixkosten (Unterhalt)** pro Zyklus; zusätzlich Ausbildungs-, Forschungs- und Restaurierungskosten. Gebäude lassen sich pausieren, um Betriebskosten zu sparen.
- **Forschungs-System (~30 Technologien):**
  - Läuft im **Forschungslabor** (erfordert Gelehrten).
  - **Forschungsbudget-Regler:** Der Spieler stellt stufenlos ein, wie viel Gold pro Zyklus in die Forschung fließt (bei 0 pausiert sie mit Warnung *„Du investierst nichts in Forschung“*).
  - Technologien schalten schrittweise Berufe, Gebäude und Truppen frei (z. B. Holzfäller → Jäger → Ackerbau/Plantage → Wirtshaus → Lagerhaus → Spähturm → Marktplatz → Botschaft → Recht/Polizei → Zeitung → Metallurgie/Mine/Schmiede → Kaserne → Tempel → Bank → Großes Wohnhaus → Außenposten → Zirkus/Theater → Magie/Belagerung → Bibliothek).
- **Bedürfnisse, Motivation & Verfall:**
  - Mit wachsender Einwohnerzahl fordert die Bevölkerung automatisch neue Einrichtungen und Waren (*„Deine Bevölkerung wünscht sich ein Wirtshaus / einen Zeitungsstand / eine Polizei / einen Tempel / ein Theater / mehr Luxusgüter“*).
  - **Nahrungsmangel:** Führt zu *„In einer Stadt wird die Nahrung knapp“* → *„Hungersnot“* → massiver Motivationsabfall.
  - **Kriminalität:** Ab gewisser Stadtgröße entstehen Kriminelle, wenn keine **Polizeiwache** mit Polizist existiert. Polizisten bekämpfen Kriminelle (und helfen im Notfall auch bei Stadtverteidigung!).
  - **Gebäudeverfall & Restaurierung:** Bei niedriger Motivation verfallen Gebäude sichtbar (Zustandsbalken sinkt) und stürzen ein, wenn sie nicht per Klick gegen **Gold restauriert** werden (optionaler Komfort-Button „Alle Gebäude in Stadt restaurieren“).

## F. Diplomatie & Handel
- **Botschaft (max. 1 pro Stadt, mit Diplomat):**
  - Verwaltet Beziehungen zu jedem anderen Volk: **Krieg**, **Waffenstillstand**, **Frieden**.
  - Spieler und KI können Angebote senden, annehmen oder ablehnen; Standard zu Missionsbeginn oft Krieg oder neutral.
  - **Stand Phase 4:** Zwei Nachbarvölker leben auf derselben Karte, das Spiel beginnt im Waffenstillstand. Sie erklären nie von sich aus Krieg. Erklärt ihn der Spieler, folgen kleine Überfälle, frühestens nach vier Minuten.
- **Marktplatz (mit Händler):**
  - Ermöglicht Handel zwischen eigenen Städten und befreundeten Völkern.
  - Pro Ware einstellbar: Einkauf an/aus, Verkauf an/aus, **Minimalbestand** (nicht unter X verkaufen), **Maximalbestand** und Preis.
  - Händler laufen physisch zwischen den Marktplätzen und transportieren bis zu **5 Waren** pro Tour. Fremde Luxusgüter (z. B. Schokotörtchen für Azurier) geben enormen Motivationsbonus!
  - Gehandelt wird im Waffenstillstand und im Frieden, im Frieden zu besseren Preisen.

## G. Alle 25 Gebäudetypen (kompletter Katalog)

- **Drehen:** Jedes Gebäude hat seinen Eingang vorn links oder vorn rechts. Beim Bauen wechselt Taste R die Seite.
1. **Rathaus** (Zentrum, Lager 25, 3 Bürger, Umbenennen, Überlebensbedingung)
2. **Kleines Wohnhaus** (3 Bürger)
3. **Großes Wohnhaus** (7 Bürger, geringere Kosten pro Kopf)
4. **Schule / Verpuppungsstätte** (Zivilberufe & Umschulung)
5. **Forschungslabor** (30 Technologien, Gelehrter)
6. **Lagerhaus** (+25 Lagerkapazität pro Gut)
7. **Spähturm / Ausguck** (deckt großen Nebelbereich auf, Späher)
8. **Spezial-Plantage** (Pilze / Kakao / Goldhonig)
9. **Wirtshaus / Kriegertafel / Summhalle** (Basis-Unterhaltung)
10. **Marktplatz** (Handel, Händler)
11. **Botschaft** (Diplomatie, Diplomat, max. 1/Stadt)
12. **Polizeiwache** (senkt Kriminalität, Polizist)
13. **Zeitungsstand / Infostätte** (Information & Motivation)
14. **Luxus-Fabrik** (Pilzschnaps / Schokotörtchen / Honigmet)
15. **Tempel** (Motivation + **Priester/Heiler**, der verwundete Einheiten heilt)
16. **Mine** (verbraucht Holz → fördert Eisen)
17. **Waffenschmiede** (verbraucht Eisen → produziert Waffen)
18. **Kaserne** (Ausbildung von Basis- & Elite-Militär + Saboteuren)
19. **Kleiner Außenposten** (stationiert 2 Fernkämpfer, kleine Gebietserweiterung)
20. **Großer Außenposten** (stationiert 3 Fernkämpfer, große Gebietserweiterung)
21. **Bank** (erhöht Steuereinnahmen spürbar)
22. **Zirkus / Theater / Arena** (gehobene Unterhaltung)
23. **Tier- / Belagerungsfarm** (Spezialkreaturen / Katapulte / Kanonen)
24. **Magierturm / Alchemiebau / Beschwörerstätte** (Fernkampf-Magier & Meister)
25. **Bibliothek / Höhle der Weisheit** (Forschungsbonus & höchste Kulturstufe)

## H. Militär, Kampf & Erfahrungssterne
- **Frühe Verteidigung:** Jäger (Speer/Bogen) und Polizisten können bereits kämpfen, sind aber regulären Soldaten unterlegen.
- **Klassen-Rollen:** Fernkämpfer (hohe Reichweite, effektiv in Gruppen & Außenposten), Nahkämpfer (hohe HP, Blocken), **Saboteure** (extrem hoher Gebäudeschaden zum Ausschalten von Kaserne/Schule/Bank), **Heiler/Priester** (automatische Heilung verbündeter Einheiten), **Belagerung/Magier** (Flächen- und Gebäudeschaden).
- **Erfahrungssystem:** Kampfeinheiten sammeln im Gefecht Erfahrung und steigen auf:
  - **Bronze-Stern:** +25 % Kampfkraft
  - **Silber-Stern:** +50 % Kampfkraft
  - **Gold-Stern:** +100 % Kampfkraft
- **Taktische Befehle:** Bewegen, Angreifen, Patrouillieren, Außenposten besetzen, Fokusfeuer auf Schlüsselgebäude.
- **Rekruten:** Ein freier Träger geht zur Kaserne und wird dort zur Einheit. Er kostet Gold und Waffen, danach je Minute Sold. Bürger sterben nie, Verwundete ruhen sich zu Hause aus.
- **Sieg und Niederlage:** Fällt ein Rathaus, ist die Stadt verloren. Wer keine Stadt mehr hat, scheidet aus. Der Spieler gewinnt, wenn kein Nachbar mehr eine Stadt hat.

## I. Benutzeroberfläche (Modernisiertes Original-Layout)
- **Seiten-/Eck-HUD:** Interaktive **Minimap** (zeigt Hoheitsgebiete, Städte, Einheiten, Wildtiere), **Stadt-Übersicht** (Bewohner, freie Träger, Finanzen/Bilanz, Motivation, Kriminalität, unerfüllte Wünsche, Nahrungsbilanz), **Lager-Übersicht** (inkl. Prozent-Regler für Spezialrohstoff→Nahrung), **Bau-Menü**, **Forschungs- & Finanz-Panel**, **Diplomatie-Panel** sowie **kontextsensitives Auswahlmenü** bei Klick auf ein Gebäude oder eine Einheit.
- **Ereignis-Ticker & Sprach-/Audio-Feedback:** Klare, nicht störende Benachrichtigungen (mit Sprung-zum-Ort-Klick) für fertige Gebäude, abgeschlossene Ausbildung/Forschung, Angriffe, Hungersnot, Wünsche und volle Lager.
- **Geschwindigkeitsregler:** Pause, 1×, 2×, 4× + lokales Speichern/Laden (`localStorage` + JSON-Export).
