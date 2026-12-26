# Prüfbericht für Orca Remote HTML 1.4.0

**26. Dezember 2026** · [Einrichtung](ANLEITUNG.md) · [Prüfläufe und Einzelbelege](belege/index.json) · [Projekt](../README.md)

Die geprüfte HTML-Datei hat 934.025 Bytes. Ihr SHA-256-Wert lautet `fcc6f36912e23726790e1b0a996e0119361ce01ef45670aa24f9f102732932f0`. Dieselbe Datei heißt im Projekt `index.html` und im Download `Orca-Remote.html`.

**Die Leuchttasten holten den gewählten Chat auf dem Mac nach vorn.** Safari im iPhone- und im iPad-Simulator blieb auf der Tastatur. Alle 15 Bedienelemente behielten ihre Position. Empfänger war die laufende Orca-Desktop-App 1.4.323. An persönliche Chats ging kein Auftrag.

Die Tabelle zählt **3.640 bestandene Prüfungen**. Die zusätzlichen Safari-Durchläufe, der Umstieg von der Vorversion, der Layoutaustausch und die 912 weiteren Darstellungsfälle stehen separat. Ein Test auf physischen Geräten steht aus.

## Prüfstand und Zählweise

| Teil | Läufe | Bestandene Einzelprüfungen |
| --- | ---: | ---: |
| [Offline-Bedienung](../tests/browser.mjs) einschließlich der Demo | 9 | 612 |
| [Tastenfeld, Belegung und Diktat](../tests/deck.mjs) | 6 | 426 |
| [Layouts, Tastenkappen und Sicherungen](../tests/arrange.mjs) | 6 | 294 |
| [Seitenbreiten und Trefferflächen](../tests/layout.mjs) | 3 | 615 |
| [Tastatur und Fokusrückkehr](../tests/keyboard.mjs) | 6 | 336 |
| [Speicher, Rücksetzung und Leerlauf](../tests/state.mjs) | 3 | 51 |
| [Kopplung und Ablehnung](../tests/pairing.mjs) | 3 | 66 |
| [QR-Code, Bild und Kamerazugriff](../tests/qr.mjs) | 6 | 184 |
| [QR-Kopplung mit isolierter Orca-Laufzeit](../tests/qr-live.mjs) | 3 | 76 |
| [Server, Arbeitsbereiche, Dateien und Shell](../tests/live.mjs) | 6 | 270 |
| [Agentensitzung mit lokalem Testanbieter](../tests/chat.mjs) | 3 | 183 |
| [Neustarts des Browsers und des Servers](../tests/restart.mjs) | 3 | 63 |
| [Zwei Server, zweiter Tab, Ausfälle und echte Downloads](../tests/network.mjs) | 6 | 252 |
| **Browser gesamt** | **63** | **3.428** |
| Zusätzliches Tailscale-Testnetz | 3 | 48 |
| [Zusätzliche Terminalprüfung](../tests/pty.mjs) | 3 | 81 |
| [Kontrast und Beschriftung der Tasten](../tests/contrast.mjs) | 3 | 48 |
| [Verträge und Schutzregeln](../tests/contract.test.mjs) | 1 | 35 |

Eine Einzelprüfung ist eine im Programm ausgewertete Bedingung. Wiederholungen in verschiedenen Browsern, Größen und Betriebsarten zählen getrennt. Geometrie, Fokuswege, Klicks und inhaltliche Resultate sind unterschiedliche Messungen. Die folgenden Detailwerte sind bereits in den zugehörigen Läufen enthalten.

Geprüft mit Chrome 159.0.8154.113, Playwright-WebKit 27.2 und Firefox 162.0 auf macOS mit Apple Silicon. Die Seiten wurden lokal per Datei, im Test über Loopback-HTTP sowie in Chrome zusätzlich über HTTPS geöffnet. Die Dateien in [desktop](belege/desktop), [mobil](belege/mobil), [schmal](belege/schmal) und [breiten](belege/breiten) enthalten pro Lauf Version, Dateiprüfsumme, Zeitraum, benannte Ergebnisse und Fehlerliste. [tools/evidence.mjs](../tools/evidence.mjs) vergleicht die Zuordnung mit der HTML-Datei.

### Von Safari zur laufenden Desktop-App

Safari lief auf einem simulierten iPhone 16 mit iOS 27.2 und einem simulierten iPad Air 13 mit M3 und iPadOS 27.2. Die Browser luden die geprüfte HTML-Datei über einen nur lokal erreichbaren Webserver. Für das iPhone wurde vorübergehend eine direkte Serverkopplung eingerichtet, für das iPad eine Mobile-Kopplung. Der Test setzte den Einladungslink in das Formular ein. Beide Sitzungen begannen im Lesemodus. Die Testkopplungen wurden einzeln widerrufen, bestehende Kopplungen blieben erhalten.

1. Bei 1.3.0 öffnete ein erneuter Druck auf die gewählte Leuchttaste reproduzierbar den Verlauf auf dem Bediengerät. Eine alleinige Tabwahl über die Orca-Schnittstelle konnte außerdem Erfolg melden, während der Mac noch den bisherigen Arbeitsbereich zeigte.
2. Mit 1.4.0 wählte die Remote nach dem Entsperren zuerst den Git-Arbeitsbereich und dann den Tab am Host. Die Prüfung verglich die aktive Registerkarte über die Bedienungshilfen des Macs mit dem Ziel. Ein abgeschlossener Chat aus einem anderen Projekt kam nach vorn. Über die Remote ging es zum ursprünglichen Tab zurück.
3. Ein weiterer Druck auf dieselbe Taste ließ den Mac im richtigen Chat. Bei allen drei Tippvorgängen pro Gerät blieben die 15 Tasten an denselben Stellen, die Vergrößerung bei 100 Prozent und der lokale Verlauf geschlossen. Der Chatname unter dem Tastenfeld öffnet ihn auf Wunsch.
4. Eine Gegenprobe auf dem iPad betraf einen reinen Ordner. Orca bestätigte die Tabwahl, der Mac blieb im bisherigen Arbeitsbereich. In diesem Fall zeigt die Remote einen Hinweis zum Öffnen des Ordners am Rechner.

### Hoch- und Querformat in Safari

Xcode drehte beide Simulatoren in der Demo nach links, nach rechts und zurück. In allen 52 erfassten Zuständen waren die 15 Tasten vollständig sichtbar und an der Mitte erreichbar. Ein offener Entwurf blieb auch während der Drehung erhalten. Bei unveränderter Fenstergröße verschob sich beim Einblenden der Entwurfszeile keine Taste.

| Simulator | Hochformat | Querformat | Kürzeste Tastenkante hoch / quer |
| --- | ---: | ---: | ---: |
| iPhone 16 | 393 × 695 | 852 × 329 | 100,6 / 83,6 |
| iPad Air 13″ M3 | 1024 × 1280 | 1366 × 938 | 201,8 / 192,8 |

Die Maße sind CSS-Pixel. Auf dem iPhone kürzt die kompakte Ansicht lange Titel, die Platznummer bleibt sichtbar. Beim direkten Wechsel von links nach rechts meldete Safari auf dem iPad zunächst weiter die vorige Richtung. Aus dem Hochformat bestätigte auch Safari die rechte Seite. Das Bedienverhalten blieb gleich.

### Bedienung ohne Auftrag an persönliche Chats

Ein getrennt gestarteter Orca-Server mit einem lokalen Testanbieter erfasste den tatsächlichen Empfang. Safari löste auf jedem Simulator 32 Tippvorgänge über den WebDriver aus. Der neue Chat erhielt vor dem ausdrücklichen Senden keinen Auftrag. Danach kam die Vorlage dort genau einmal an. Drücken des Rads wechselte zum vorherigen Chat zurück. Drehen setzte die Denkstufe auf „Hoch“, ohne Text zu senden. Die nächste Nachricht erreichte den Anbieter mit dieser Stufe. Die Prüfung brach eine Entscheidung ab, lehnte sie anschließend einmal ab und stoppte genau einen bestätigten Vorgang.

Der [Tastenfeldtest](belege/mobil/tastenfeld-webkit.json) prüft zusätzlich die unabhängige Wahl von Ebene und Empfänger, das Diktat im Entwurf und die Sperre während der Aufnahme. Das [Protokoll des Chatablaufs](belege/mobil/chat-webkit.json) dokumentiert die Zielprüfung und die Zustellung. Nach einer Trennung waren die Steuerung gesperrt und die Chatzuordnungen entfernt. Gespeicherte Layouts blieben erhalten.

### Eigene Layouts und Bewegung

Die [Layouts am Desktop](belege/desktop/layouts-chrome.json) und [auf dem Handy](belege/mobil/layouts-webkit.json) wurden mit zwei Tabs, normalem und blockiertem Speicher getestet. Geprüft wurden freies Verschieben, Platztausch, Größenänderung am Griff und per Tastatur, beide Ausrichtungen, Rückgängig, Überlappungen, Wechselkappen, mehrere Namen, Löschen, Dateiübernahme und ein gleichzeitiger Speicherversuch im zweiten Tab. Der Editor hatte keine Fernbefehle. Die Datei enthielt weder Chatkennungen noch private Vorlagentexte oder Verbindungsdaten.

Der [Bewegungstest](belege/mobil/tastenfeld-firefox.json) prüft die tatsächliche Position der gedrückten Kappe, den Winkel während der Drehung, die Neigung und Rückkehr des Joysticks, einen Kontaktabbruch ohne Stufenwechsel und das Einrasten bei reduzierter Bewegung. Auf beiden Safari-Simulatoren lieferten schnelle Doppeltipps, alle vier Joystickrichtungen, beide Drehrichtungen und der Platztausch das erwartete Ergebnis. Meldete Safari beim Loslassen (0, 0), verwendete die App die letzte Position derselben Berührung.

Eine in Chrome exportierte JSON-Datei ließ sich in WebKit und Firefox als Vorschau öffnen und inhaltsgleich speichern. Die angepasste Taste wechselte nach dem Neuladen in beiden Ausrichtungen zum nächsten Chat. Beim Umstieg von 1.3.0 auf 1.4.0 am selben Pfad behielten alle drei Browser das benannte Layout samt Taste und Kappe. Die gespeicherte Teststation war nach dem Neustart mit dem bisherigen Schlüssel im Lesemodus erreichbar. Ein offener Entwurf blieb nur im alten Tab. [Neustarttest der aktuellen Fassung](belege/desktop/neustart-chrome.json)

Weitere 912 Darstellungsfälle erfassten acht Zustände in 19 Fenstergrößen bei 100 und 135 Prozent Schriftgröße in drei Browsern. Unter 18.090 gemessenen Bedienelementen gab es keine gemeldeten Größen-, Überdeckungs- oder Beschriftungsprobleme.

![Kappen und Auswahl im Editor](bilder/layout.png)

Ein zusätzliches Fenster von 568 × 240 Pixeln deckt eine flache Ansicht mit sichtbaren Browserleisten ab. Vor der Korrektur musste man zur unteren Zeile scrollen. Jetzt passt sie mit normaler und auf 135 Prozent vergrößerter Schrift ins Bild. Die Prüfung kontrolliert auch die Trefferflächen.

[Hochformat auf dem iPhone](bilder/handy.png) · [Vollbild auf dem iPad](bilder/tablet.png)

![Safari im iPhone-Simulator mit einer Joystick-Vorlage als Entwurf unter den Tasten](bilder/querformat.png)

### QR-Code bis zur Arbeit am Projekt

Der Test verwendete neue direkte Zugänge der Version 2, die eine isolierte Orca-Laufzeit erstellt hatte. Nach der lokalen Bilderkennung zeigte der Dialog das erwartete Gerät an. Bis zur Bestätigung gab es keinen Verbindungsversuch. Danach ließ sich im Lesemodus der tatsächliche Serverstatus lesen. Ein mobiler Zugang erreichte das angelegte Testprojekt und lieferte die richtige Dateiänderung. Beim Trennen verschwand der Sitzungseintrag.

- [Chrome](belege/mobil/qr-live-chrome.json) prüfte zusätzlich die Übergabe eines WS-Ziels an einen privaten WSS-Testeingang desselben Servers. Beide Adressen waren vor dem Verbinden sichtbar.
- [WebKit](belege/mobil/qr-live-webkit.json) und [Firefox](belege/mobil/qr-live-firefox.json) nutzten direkte Testverbindungen mit eigenständiger Kopplung.
- Die [Bildprüfung](belege/schmal/qr-webkit.json) umfasste auch einen gedrehten Code, das Einlesen eines tatsächlich angezeigten Codes, die Ablehnung fremder Codes, eine beschädigte Bilddatei sowie simulierte Einfüge- und Ziehereignisse. In keinem geprüften Fall speicherte die Seite den Einladungstext als neuen Zugang im Webspeicher.
- Für die Kamera liefen in allen drei Browsern synthetische Videospuren einschließlich Abbruch, später Erlaubnis, Hintergrundereignis und automatischem Stopp beim Treffer. In [Chrome](belege/desktop/qr-chrome.json) lieferte zusätzlich eine virtuelle Kamera den Code über die unersetzte Browser-API. Die Tests verwendeten weder eine physische Kamera noch Zugangsdaten eines bestehenden Geräts.

### Stabiler Dateidownload

Beim ersten Abruf des Entwicklungsstands über die Textausgabe der GitHub-CLI wurden neun rohe Steuerzeichen in JavaScript-Textkonstanten anders dargestellt. Der Git-Blob und der Checkout stimmten mit der lokalen Datei überein. Der Build schreibt diese Zeichen nun als Escape-Sequenzen, bevor er die Inhaltsrichtlinie berechnet. Die Textausgabe der GitHub-CLI 2.101.0 wandelte außerdem drei Unicode-Escape-Sequenzen in der Eingabeprüfung um. Die Regel verwendet deshalb für diese Zeichen die gleichwertige kurze Hex-Schreibweise. Der Vergleich aller 65.536 UTF-16-Codeeinheiten ergab keine Abweichung. Ein Vertragstest prüft die HTML-Datei auf beide Ursachen. Sämtliche aufgeführten Läufe beziehen sich auf die so erzeugte Fassung.

## Aussagekräftige Fälle

| Situation | Beobachtetes Ergebnis | Beleg |
| --- | --- | --- |
| Ein Link ist ungeeignet oder der Transport passt nicht zu HTTPS. | Die Seite lehnte den Zugang vor der Kopplung ab. Der Eingabedialog enthielt keine dauerhaft sichtbare Einladung. | [Kopplung](belege/mobil/einladung-chrome.json) |
| Zwei Rechner haben eine gleichnamige Datei. | Der Entwurf auf Nord blieb erhalten, als auf Süd gespeichert wurde. Die Prüfung verglich die tatsächlichen Dateien auf beiden Testrechnern. | [Ziel und Inhalt](belege/mobil/netz-datei-webkit.json) |
| Nach einer Terminaleingabe bricht die Verbindung vor der Bestätigung ab. | Eine Zeile stand im Testprojekt. Die Oberfläche wies auf das unbestätigte Ergebnis hin und wiederholte den Befehl beim Neuverbinden nicht. | [Transportverlust](belege/desktop/netz-chrome.json) |
| Die Verbindung bricht während einer Bearbeitung ab. | Ein Download aus dem offenen Tab enthielt den richtigen Text samt CRLF. Beim erneuten Verbinden blieb die Steuerung gesperrt. | [Datei und Entwurf](belege/mobil/netz-datei-firefox.json) |
| Ein anderes Programm überschreibt die offene Datei. | Orca wies das konkurrierende Schreiben ab. Der lokale Entwurf und der neue Festplatteninhalt blieben gleichzeitig verfügbar. | [Konflikt](belege/desktop/runtime-webkit.json) |
| Ein Arbeitsbereich wird erstellt oder geändert. | Die Prüfung verglich Projektliste, neue Bezeichnung, Notiz, Zustand und Git-Arbeitsbereich mit dem Zielsystem. | [Projekt und Git](belege/desktop/runtime-chrome.json) |
| Ein Agent wartet auf eine Entscheidung. | Der echte Orca-Server vermittelte Start, Nachfrage, Ablehnung, Einzelfreigabe und Stopp. Der lokale Testanbieter protokollierte die Antworten. | [Agentenablauf](belege/mobil/chat-firefox.json) |
| Ein Zugang wird im anderen Tab vergessen. | Die Verbindung des ersten Tabs endete und der eigene Geräteschlüssel wurde aus IndexedDB entfernt. | [Zweiter Tab](belege/desktop/netz-webkit.json) |
| Browser oder Server werden neu gestartet. | Ein gespeichertes Gerät blieb nach Browserstart zunächst getrennt. Nach Serverneustart kehrte die laufende Seite in den Lesemodus zurück. Das vergessene Gerät blieb entfernt. | [Neustart](belege/desktop/neustart-firefox.json) |
| Geräteliste beschädigt oder Sitzung inaktiv | Rücksetzung ließ fremde Schlüssel unberührt. Die Prüfung verwendete eine vorgestellte Browseruhr für Warnung, Verlängerung und Sitzungsende. | [Speicher und Leerlauf](belege/schmal/speicher-chrome.json) |

### Sondertasten am empfangenden Terminal

Der Browser öffnete ein echtes Terminal in einem temporären Projekt. Ein darin gestarteter lokaler Testprozess zeichnete die empfangenen Bytes auf und gab sie an die Oberfläche zurück. Alle neun Tasten lieferten einzeln die erwarteten Werte. Dazu gehörten die vier Pfeile, Esc, Rücktaste, Tab, Enter und Strg+C. Das Abbrechen vor Enter und Strg+C hinterließ keine Eingabe. Bei der Bestätigung empfing der Prozess jeweils genau die erwartete Folge. Die [Chrome-Prüfung](belege/terminal/signale-chrome.json) verwendete Klicks, die Prüfungen mit [WebKit](belege/terminal/signale-webkit.json) und [Firefox](belege/terminal/signale-firefox.json) simulierten Antippen.

### Transport über zwei Tailscale-Knoten

Je Browser liefen zwei voneinander getrennte [tsnet-Knoten](https://tailscale.com/kb/1244/tsnet) mit Tailscale 1.102.2, eigenem [Test-Koordinator](https://pkg.go.dev/tailscale.com/tstest/integration/testcontrol) und lokalem DERP-Relay. Der Browser erreichte den ersten Knoten über einen lokalen Eingang. Ausschließlich der zweite Knoten verband den Testdatenstrom mit der isolierten Orca-Laufzeit. Ein Build-Overlay beschränkte die UDP-Bindung der temporären Testknoten auf Loopback. Die Übertragung lief über das Test-Relay. Auf dem Mac installierte Tailscale-Routen und Benutzerfreigaben blieben unverändert.

Für die Kopplung las die App das QR-Bild ein. Der Test verband genau ein bestätigtes Orca-Ziel mit dem Client. Die drei WebSocket-Verbindungen jedes Durchlaufs entsprachen den beobachteten eingehenden Verbindungen über den zweiten Knoten. Für beide Richtungen wurden die Datenzähler beider Knoten geprüft. Der Browser empfing einen Git-Diff, speicherte Text mit Umlaut und CRLF und las den Inhalt erneut. Die Shell schrieb genau eine Zeile in die Testdatei und sendete eine Antwort an das Terminal.

| Browser | Prüfungen | Verbindungen | Unerwartete Verbindungen am Testziel |
| --- | ---: | ---: | ---: |
| [Chrome](belege/testnetz/testnetz-chrome.json) | 16 | 3 | 0 |
| [WebKit](belege/testnetz/testnetz-webkit.json) | 16 | 3 | 0 |
| [Firefox](belege/testnetz/testnetz-firefox.json) | 16 | 3 | 0 |

Die ergänzenden Chrome-Prüfungen mit HTTPS und WSS verwendeten einen lokal abgebildeten Testnamen mit `.ts.net` und ein kurzlebiges Zertifikat, das nur der Testbrowser für diesen Schlüssel akzeptierte. Die App hat keine Zertifikatsausnahme. Die WebKit- und Firefox-Tests nutzten am lokalen Testeingang WebSocket. Das echte MagicDNS des Besitzers und ein realer Tailscale-Serve-Zugang waren nicht Bestandteil der Prüfung.

### Darstellung und Bedienung

![Rückfrage auf schmalem Bildschirm](bilder/frage.png) ![Terminal mit Sondertasten im dunklen Modus](bilder/terminal.png)

- **606 Layoutzustände** ergeben sich aus zehn Ansichten bei neun Fenstergrößen und elf weiteren Größen für das Tastenfeld. Jede Kombination lief in drei Browsern mit 100 und 135 Prozent der Ausgangsschrift. Das Tastenfeld reicht von 320 bis 3.840 CSS-Pixeln Breite. Alle 15 Bedienelemente müssen im sichtbaren Bereich liegen.
- **13.116 Geometriemessungen** betreffen sichtbare Schaltflächen, Links, Auswahlbeschriftungen und Klapptexte. Die Prüfung erfasst Überstand, Breite, bei sichtbarer Mitte Überdeckung und bei gemeldetem groben Zeiger die 44-Pixel-Zielflächen außerhalb der verschachtelten Hilfetexte. [Beispiel für WebKit](belege/breiten/layout-webkit.json)
- Die [Tastaturprüfung](belege/mobil/tasten-webkit.json) nutzte reale Tastendrücke, darunter Tabulator, Rückwärtsnavigation und Escape. Ein eigener Fokuspunkt am scrollbaren Dialoginhalt behebt den beim Browsercheck gefundenen Fehler.
- **150 Prüfungen mit axe-core** in 14 Ansichten der App und vier weiteren im Layouteditor ergaben im gewählten Regelsatz keine gemeldete Verletzung. Die automatische Prüfung ließ Fragen zu Kontrast und zugänglichen Namen bei Farbverläufen, der Gravur, der Ebenentaste und den Terminalsymbolen offen. Für die fünf Terminalsymbole wurden zusätzlich in neun Profilen Zeichen, Rolle, zugänglicher Name, Zielkennung, Bedienbarkeit und Kontrast geprüft. Die 45 Einzelwerte ergeben 16,90 zu 1 im hellen und 14,64 zu 1 im dunklen Modus. [Helle Darstellung](belege/desktop/bedienung-chrome.json) · [Dunkle Darstellung](belege/schmal/bedienung-webkit.json)

- **600 Kontrastmessungen** über je 25 Beschriftungen in acht Ansichten und drei Browsern. Der [Zusatztest](belege/kontrast) vergleicht die Schriftfarbe mit dem gerenderten Hintergrund unter den Zeichen. Das kleinste Verhältnis betrug 5,53 zu 1. Der zugängliche Name der Ebenentaste enthielt in allen 24 Fällen die sichtbare Bezeichnung.

Die Gestaltung orientiert sich an [Peilin Wus Apple Design Skill](https://github.com/dickwu/apple-design-skill/tree/eb3fb3a0dccdd957c53a48a28c258cd9163d942b) und [Emil Kowalskis Apple Design](https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills/apple-design). Maßgeblich waren die Hinweise zu Lesbarkeit, Bedienung per Tastatur und Touch, Seitenleisten, Tab-Leisten, Dialogen und zurückhaltendem Materialeinsatz. Die konkrete Umschaltbreite, Farbe und Anordnung sind Projektentscheidungen.

## Grenzen

- Kein Login in ein persönliches Tailnet, kein Test über zwei physisch getrennte Geräte, öffentliche Netze oder reale Mobilfunkstrecken. Mobile Fenster und Touch sind simuliert. WebKit im Test ist kein Nachweis für Safari auf einem physischen iPhone.
- Die QR-Prüfung umfasst direkte Orca-Einladungen. Verbindungen über Orca Relay und Einladungen ohne direkte Zieladresse gehören nicht zum Betriebsmodell dieser Seite.
- Am laufenden Mac wurden vorhandene Tabs ausgewählt und der ursprüngliche Tab wiederhergestellt. Schreibzugriffe, Shell-Befehle, neue Chats, Änderungen der Denkstufe und Freigaben liefen ausschließlich in temporären Testprofilen. Der Kopplungstest vergleicht die angezeigte Serverversion mit der Version der verwendeten Orca-CLI. Versionsabweichungen und Berechtigungen können die Funktionsauswahl ändern.
- Für Agentensitzungen lief hinter dem echten Server ein [lokaler Anbieterersatz](../tests/provider-fixture.mjs). Kein externer Modellaufruf. Die Antworten auf Bot-Aufgaben wurden mit Demo und Vertragstests geprüft. Es wurde keine Nachricht an einen echten Bot gesendet.
- Die lokale Spracherkennung wurde über eine simulierte Browser-Schnittstelle geprüft. Es gab keine Aufnahme mit einem physischen Mikrofon und keinen Test der Erkennungsqualität.
- Die Entwurfsrettung setzt einen laufenden Tab voraus. Abstürze, Deinstallation oder Verlust eines Geräts können ungesicherte Entwürfe und lokale Kopplungen kosten.
- Die Prüfungen decken konkrete Bedienwege ab. Sie sind keine vollständige Barrierefreiheitszertifizierung und kein externes Sicherheitsaudit.

## Nachvollziehen

Für den Prüfstand wurden Node.js 24.19.0, npm 11.17.0, [esbuild 0.28.2](https://github.com/evanw/esbuild) (MIT), [Prettier 3.10.3](https://github.com/prettier/prettier) (MIT), [Playwright 1.66.1](https://github.com/microsoft/playwright) (Apache-2.0) und [axe-core 4.14.1](https://github.com/dequelabs/axe-core) (MPL-2.0) verwendet. Die Lizenzen der ausgelieferten Bestandteile stehen in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) und in der HTML-Datei. Alle 99 übernommenen Orca-Quelldateien und der MIT-Lizenztext stimmten bytegenau mit dem [festgelegten Git-Stand](https://github.com/stablyai/orca/tree/2c4d6387ff75d332e5c5189f6b1e575cd877dfef) überein.

Die vorhandenen Belege lassen sich mit `node tools/evidence.mjs` direkt aus dem Projekt prüfen. Für einen eigenen Test aus dem Repository werden zuerst die Abhängigkeiten installiert.

```sh
npm ci --ignore-scripts
npm test
npm run format:check
npx playwright install chromium webkit firefox
npm run qa:offline -- chromium webkit firefox
```

Für die Vollprüfung auf einem POSIX-System mit Git, OpenSSL, Chrome und Orca setze absolute Pfade zur Anwendung und zur CLI. Die Beispiele müssen zum Gerät passen. Die Testhelfer starten eigene temporäre Orca-Profile an Loopback und führen im Testprojekt Schreib- und Shell-Aktionen durch. Die Prüfungen sind ausschließlich für diese Testprofile vorgesehen.

```sh
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export ORCA_CLI_COMMAND="/Pfad/zur/orca-CLI"
ORH_SCREENSHOTS=1 ORH_WORKERS=2 npm run qa -- chrome webkit firefox
for engine in chrome webkit firefox; do ORH_REPORT=artifacts/kontrast node tests/contrast.mjs "$engine"; done
ORH_REPORT=artifacts/terminal node tests/pty.mjs chrome
ORH_REPORT=artifacts/terminal WIDTH=390 HEIGHT=844 node tests/pty.mjs webkit
ORH_REPORT=artifacts/terminal WIDTH=320 HEIGHT=760 node tests/pty.mjs firefox
```

Neue Läufe erhalten unter `artifacts/` eigene Ordner. Das optionale separate Testnetz ist mit seinen Quellen und Reproduktionshinweisen im privaten Nachweispaket dokumentiert. Die Web-App benötigt keines dieser Testwerkzeuge.
