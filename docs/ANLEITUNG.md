# Orca Remote einrichten

Die HTML-Datei läuft auf dem Gerät, das du gerade bedienst. Auf jedem Rechner, den du steuern möchtest, läuft Orca mit einer privaten Freigabe. Tailscale verbindet die Geräte. Du kannst einen Laptop auch als Ziel und einen zweiten Browser als Bediengerät nehmen.

[Orca Remote öffnen](https://godmodeai2025.github.io/orca-remote-html/) · [Einzeldatei herunterladen](https://github.com/GodModeAI2025/orca-remote-html/releases/latest/download/Orca-Remote.html) · [Prüfbericht](PRUEFUNG.md) · [Zurück zum Projekt](../README.md)

## 1. Die Seite öffnen

1. Öffne die [Webseite](https://godmodeai2025.github.io/orca-remote-html/) oder lade die Datei aus dem Release herunter. Wenn nur Quelltext erscheint, sichere die Datei als `Orca-Remote.html`. Die Datei hat denselben Inhalt wie `index.html` im Repository.
2. Verwende einen aktuellen Browser. Bei einer Systemvorschau, die keine Skripte ausführt, verwende den Browser oder die unten beschriebene private HTTPS-Variante.
3. Mit **Browser prüfen** siehst du, ob die nötigen Browserfunktionen und eine dauerhafte Schlüsselablage verfügbar sind. Der Test läuft lokal. Die Verbindung zum Ziel prüfst du erst nach der Kopplung.
4. Über **Demo ausprobieren** kannst du zwei fiktive Rechner öffnen, eine Frage beantworten oder im Demo-Terminal `help` testen. **Demo beenden** verwirft den Demo-Zustand. Deine gespeicherten Tastaturlayouts bleiben erhalten.

![Startseite im Browser](bilder/start.png)

## 2. Den Zielrechner freigeben

Auf beiden Geräten muss Tailscale verbunden sein. Die Zugriffsregeln in deinem Tailnet müssen diesen Weg und den verwendeten Port erlauben. Nutze ausschließlich eigene oder ausdrücklich freigegebene Systeme.

### Direkt mit dem QR-Code aus Orca

Öffne auf dem Ziel die Orca-Einstellungen **Mobile**. Wähle die direkte Verbindung und die Tailscale-Adresse dieses Geräts. Halte den neuen QR-Code zum Scannen bereit. Ein Relay-Code kann hier keine direkte Verbindung herstellen. Die Rechte der Mobilfreigabe legt Orca fest.

### Alternativ mit dem Serverlink

1. Öffne auf dem **Zielrechner** in Orca die Einstellungen *Settings → Remote Orca Servers*.
2. Wähle im Bereich *This computer* bei *Share this computer* die Schaltfläche *Share*. Eine frühere Freigabe findest du über *Manage*.
3. Wähle *Another device*. Wähle unter *Address* die Adresse dieses Rechners im Tailnet und prüfe sie mit Tailscale. Bei Bedarf die Adressliste aktualisieren.
4. Wähle *Create link* und kopiere den *Access link*. Halte Orca geöffnet und den Rechner wach.

Der Link ist vertraulich. Übertrage ihn auf einem geschützten Weg an dein Bediengerät. Gib ihn weder in eine Suchmaschine noch in einen Chat ein. Neue Links ersetzen die letzte ungenutzte Einladung. Bereits gekoppelte Geräte bleiben separat widerrufbar. Die [Orca-Dokumentation](https://orca.dev/docs/remote-servers) zeigt die Freigabe und die Verwaltung der Geräte.

## 3. Im Browser koppeln

![Dialog auf einem schmalen Bildschirm mit Kamera, Bild und Link](bilder/qr-kopplung.png)

1. Wähle auf dem zweiten Gerät **QR-Code scannen** und erlaube die Kamera. Halte einen einzelnen Code mit seinem hellen Rand ins Bild. Alternativ kannst du unter **Rechner verbinden** ein Bild öffnen, in den Dialog ziehen, einen Screenshot einfügen oder den vollständigen Link eingeben und **Ziel prüfen** wählen.
2. Nach der Erkennung siehst du die Zieladresse, den Transport und den Fingerabdruck des Schlüssels aus der Einladung. Prüfe insbesondere, dass du den Link selbst erzeugt oder seine Herkunft unabhängig bestätigt hast. Ein angezeigter Fingerabdruck allein beweist die Herkunft eines Links nicht.
3. Gib einen kurzen, eindeutigen Namen ein. Mobile-Zugänge und Verbindungen auf GitHub Pages gelten nur für diese Sitzung. Bei einem Serverzugang in einer lokalen oder selbst bereitgestellten Kopie kannst du auf deinem eigenen Gerät **Gerät in diesem Browser merken** wählen, wenn es der Browser unterstützt.
4. Wähle **Verbinden**. Falls der Browser nach lokalem Netzwerkzugriff fragt, prüfe die Quelle und das Ziel der Anfrage. Nach erfolgreicher Anmeldung erscheint die Übersicht im **Lesemodus**.

Der Scan unterstützt direkte Mobile- und Servereinladungen der Version 2. Die Browser-App prüft den Code lokal. Erst nach deiner Bestätigung baut sie eine Verbindung zum Ziel auf. Wenn die Seite **Sicherer Zugang** anzeigt, verwende die lokale HTML-Datei oder trage die bereits eingerichtete private WSS-Adresse desselben Rechners ein. Kontrolliere beim Wechsel die ursprüngliche und die neue Adresse. Der Rechner muss weiterhin zum Schlüssel der Einladung passen.

**Einen Link als QR-Code anzeigen** geht unter **Rechner verbinden** am Ziel. Füge dort den Link ein und wähle **QR-Code zeigen**. Scanne ihn mit Orca Remote auf dem zweiten Gerät. Nach 90 Sekunden blendet die Seite das Bild aus. Das Ausblenden widerruft den Zugang nicht.

Wiederhole den Vorgang für jeden weiteren Rechner. Auf schmalen Bildschirmen wechselst du über den Namen oben links, auf großen über die Seitenleiste. Die Übersicht und deine Entwürfe sind dem jeweiligen Rechner zugeordnet. Ein gespeicherter Eintrag startet nach dem Öffnen der Seite erst mit **Verbinden**.

## Das Tastenfeld

Nach der Kopplung öffnet sich die Tastatur im Lesemodus. Der Rechnername oben zeigt das aktuelle Ziel. Der Schalter mit dem Schloss wechselt zwischen Lesen und Steuern. Die Ansicht füllt die verfügbare Fläche von selbst. Auf Geräten mit Vollbildfunktion blendest du über die diagonalen Pfeile auch die Browserleisten aus. Über das Übersichtssymbol links oben gelangst du zu den übrigen Funktionen.

Im Vollbild zeigt Safari links oben ein eigenes **×**. Es beendet das Vollbild. Tippe auf das Raster rechts daneben, um zur Übersicht zu wechseln. Über **Tasten** kommst du zurück. Auf dem Handy findest du die Bedienhilfe am Tastatursymbol unter den Tasten. Beim Drehen bleibt dein gewählter Chat erhalten.

1. **Chat wählen.** Die ersten sechs Plätze heißen A1 bis A6. Offene Rückfragen erscheinen beim ersten Laden vorn. Ein dunkler Rand markiert die Auswahl. Gelb mit Fragezeichen signalisiert Handlungsbedarf, Blau mit Punkten laufende Arbeit, Grün mit Haken den Abschluss und Rot mit Ausrufezeichen einen Fehler. Weiß mit Strich steht für einen bereiten Chat. Oben auf der Taste steht der Platz. Unter der Tastatur steht der ausgewählte Chat.
2. **Orca am Rechner steuern.** Tippe eine belegte Taste an oder drücke bei Fokus im Tastenfeld eine Ziffer von 1 bis 6. Bestätige bei Bedarf die Steuerung für den angezeigten Rechner. Bei einem Git-Arbeitsbereich holt Orca den zugehörigen Tab nach vorn. Ein schlafender Arbeitsbereich kann dabei aufwachen. Bei einem reinen Ordner wählt die Remote den Chat als Ziel. Ist ein anderer Ordner am Rechner geöffnet, öffne den gewünschten Ordner dort selbst. Ein Server ohne Fenster kann den Tab nur auswählen.
3. **Verlauf auf dem Handy oder Tablet lesen.** Tippe auf den Chatnamen unter dem Tastenfeld. Mit dem Raster am Chat kehrst du zurück. Ein zweiter Druck auf die Leuchttaste wählt denselben Tab erneut in Orca. Auf einem großen Bildschirm kannst du neben der Tastatur mitlesen.
4. **Plätze zuweisen.** Der schwarze Knopf schaltet die sichtbare Ebene um. Der bisherige Empfänger steht weiter unten im Feld. Eine freie Taste ändert die Auswahl ebenfalls nicht. Über die Stecknadel wählst du den Platz, suchst den Chat und bestätigst mit **Belegen**. Ist er bereits zugeordnet, tauschen beide Plätze. Geschlossene Sitzungen bleiben als nicht verfügbar erkennbar. Ein neuer Chat mit demselben Namen übernimmt ihre Taste nicht.
5. **Drehrad.** Drehe am Rand im Uhrzeigersinn oder wische in der Mitte nach oben oder rechts, um eine Stufe höher zu gehen. In Gegenrichtung gehst du eine Stufe zurück. Scrollen und Pfeiltasten funktionieren ebenfalls. Beim Loslassen ändert die Remote die Stufe in Orca und liest den wirksamen Wert zurück. Es wird keine Nachricht gesendet. Ohne bekannte Stufen wechselst du durch Drehen den Chat. Ein Druck aufs Rad wählt den nächsten belegten Platz. Über die Beschriftung unter dem Rad kannst du **Denkstufen abfragen**. Das kann den Anbieter kontaktieren.
6. **Entwurf und Vorlagen.** Ziehe den Joystick in eine der vier Richtungen oder tippe ihn an, um durch Vorlagen zu blättern. Eine unveränderte Vorschau kannst du so ersetzen. Bereits getippter Text bleibt erhalten. Der Empfänger steht neben dem Textfeld. **×** oder Escape blendet den Entwurf aus. Ein Tipp auf den Joystick holt ihn zurück. Ziffern im Eingabefeld bleiben Text. Nur **Senden** übergibt den Entwurf.
7. **Diktieren.** Tippe auf das Mikrofon, sprich und tippe zum Beenden erneut darauf. Die Aufnahme endet spätestens nach einer Minute. Das Senden ist währenddessen gesperrt. Wenn der Browser die lokale Erkennung nicht anbietet, kannst du tippen oder die Diktierfunktion der Systemtastatur mit deren Datenschutzeinstellungen verwenden. Unter **Chatname → Diktat** findest du die Bedienung zum Gedrückthalten und bei Bedarf den Download des deutschen Sprachpakets.
8. **Neuer Chat.** Wähle einen Codex- oder Claude-Chat in einem aktiven Projekt. **Neuer Chat** startet beim selben Agenten einen leeren Chat auf der ersten freien Taste. Ist keine Taste frei, gib über **Belegen → Frei lassen** einen Platz frei. Für ein anderes Projekt, einen anderen Agenten oder deinen ersten Auftrag verwende die Projektübersicht.
9. **Entscheiden.** Erlauben und Ablehnen zeigen die konkrete Rückfrage über den Tasten. Prüfe Rechner, Chat und Aktion und bestätige bewusst. Bei mehreren Anfragen oder einer offenen Auswahlfrage entscheide direkt am jeweiligen Eintrag im Verlauf. **Stopp** erfordert eine Bestätigung. Bei unklarer Zustellung kontrolliere zuerst das Ergebnis in Orca.

Die Chatzuordnungen und Vorlagen gehören zum gewählten Rechner im offenen Tab. Sie werden beim Trennen verworfen. Ein Wechsel zu einem anderen Rechner sperrt die Steuerung erneut. Vermeide Kopplungslinks und Geheimnisse in den Vorlagen.

### Eigene Layouts

1. **Befehle auswählen.** Über die Schieberegler öffnest du **Tasten anpassen**. Wähle fünf verschiedene Befehle und tippe auf **Übernehmen**. Der Befehl **In Orca zeigen** holt den gewählten Tab am Rechner nach vorn. Das gilt auch für die frühere Belegung zum Öffnen des Chats. Öffne anschließend **Layout**. Auch mit der Standardbelegung kannst du direkt loslegen.
2. **Anordnen.** Ziehe eine der 15 Tasten an einen freien Platz. Lässt du sie in der Mitte einer anderen Taste los, tauschen beide die Plätze und übernehmen jeweils die Größe des neuen Platzes. Du kannst auch das Drehrad, den Joystick und den Ebenenschalter bewegen. Beim Bearbeiten bleiben alle Fernbefehle aus.
3. **Größe ändern.** Ziehe an der blauen Ecke. Unter **Größe** kannst du Breite, Höhe und Abstand von links und oben in Pixeln eingeben. Die Pfeiltasten verschieben die ausgewählte Taste um einen Pixel, mit Umschalt ändern sie die Größe. Jede Taste braucht mindestens 44 × 44 Pixel. Bei roten Rändern wählst du die betroffene Taste bei Bedarf unten links aus und schiebst sie frei. Der Pfeil oben macht einen Schritt rückgängig. Der kreisförmige Pfeil unten setzt nur die Anordnung für das aktuelle Format zurück.
4. **Kappe aufsetzen.** Wähle eine Taste und öffne **Kappe**. Für Befehle und Diktat kannst du Farbe und Symbol wählen. Auf Chattasten erscheint das Symbol oben rechts, der Status bleibt sichtbar. **Standard** setzt das Symbol zurück. Wähle zusätzlich **Porzellan** für die ursprüngliche Farbe. **Aufsetzen** zeigt die neue Kappe in der Vorschau. Die Beschriftung nennt weiterhin den tatsächlichen Befehl.
5. **Speichern und wechseln.** Wähle **Speichern**, gib einen Namen ein und bestätige. Über den Namen oben links, anfangs **Automatisch**, wechselst du zwischen deinen Layouts oder löschst ein einzelnes nach Bestätigung. Speichere unter einem neuen Namen für eine Kopie. Das Schließen des Editors verwirft offene Änderungen.

![Tasten bearbeiten](bilder/layout.png)

[Layoutliste auf dem iPhone](bilder/layouts.png) · [Kappen auswählen](bilder/kappen.png)

Hoch- und Querformat haben eigene Positionen und Größen. Drehe das Gerät zum Einrichten der zweiten Ansicht. Die Form der nutzbaren Tastenfläche entscheidet, welche Anordnung angezeigt wird. Ohne eigene Anordnung oder bei zu wenig Platz greift das automatische Raster. Das gespeicherte Layout bleibt erhalten. Die drei Ebenen A, B und C teilen sich das Layout. Die Systemeinstellung für reduzierte Bewegung schaltet Federeffekte aus.

**Wo liegen meine Layouts?** Der Browser merkt sich den Namen, Positionen, Größen, Kappen und die fünf Befehle auch nach dem Trennen und beim nächsten Start. Das gilt auch für die Demo. Ein bereits geöffneter Tab behält sein Layout. Die Wahl der Chats, Vorlagentexte, Entwürfe, Steuerrechte und Kopplungsdaten sind von der Layoutsicherung ausgenommen.

**Gerät wechseln oder sichern.** Öffne **Layout → Speichern → Als Datei sichern**. Auf dem anderen Gerät öffnest du **Layout → Name oben links → Datei öffnen** und speicherst die Vorschau als eigenes Layout. Die JSON-Datei enthält Klartext. Wähle einen unverfänglichen Namen. HTML-Datei und Webseite haben getrennte Speicherbereiche. Privatmodus, das Löschen von Websitedaten oder ein Wechsel des Browserprofils können gespeicherte Layouts unzugänglich machen. Bei blockiertem Speicher kannst du die Datei sichern oder **Nur im Tab verwenden** wählen.

## 4. Die erste Aktion ausführen

Öffne zunächst **Projekte** und kontrolliere die angezeigten Arbeitsbereiche. Dort kannst du Dateien und Änderungen lesen. Über **Lesemodus → Steuerung erlauben** bestätigst du das konkrete Ziel. Ein Klick auf eine schreibende Aktion kann die gleiche Rückfrage öffnen. Die Rückkehr in den Lesemodus ist jederzeit über **Steuerung** möglich.

- **Projekte** zeigt vorhandene Ordner und Git-Arbeitsbereiche. Zum Einbinden brauchst du den absoluten Pfad auf dem gewählten Rechner. Bei einem neuen Arbeitsbereich prüfst du Projekt, Bezeichnung und Basisbranch. Änderungen an Git-Dateien kannst du getrennt nach vorgemerkten und übrigen Änderungen ansehen.
- **Dateien** zeigt Text an. Bearbeiten und Speichern sind für geeignete vollständige UTF-8-Dateien bis 256 KiB mit einheitlichen Zeilenenden vorgesehen. Beim Speichern überprüft Orca den zuvor gelesenen Stand. Bei einer zwischenzeitlichen Änderung sichere zuerst den Entwurf und gleiche ihn mit der aktuellen Datei ab. Der Editor führt keine automatische Zusammenführung aus.
- **Chats** zeigt die vom Server gelieferten Sitzungen. Wähle zum Start eines neuen Agenten den Arbeitsbereich, den verfügbaren Agenten und die Aufgabe. Je nach Laufzeit öffnet sich ein strukturierter Chat oder ein Terminal. Lies Rückfragen und einmalige Freigaben vollständig, bevor du entscheidest. Ein gestoppter Auftrag kann bereits Änderungen bewirkt haben.
- **Terminals** zeigt laufende Ausgaben. Über **Neues Terminal** öffnest du eine Shell im gewählten Arbeitsbereich. Für einen ersten Test kannst du in einer eigenen, freien macOS- oder Linux-Shell `pwd` eingeben. **Nur tippen** sendet die Zeile ohne Eingabetaste. **Ausführen** sendet sie mit Eingabetaste. Kontrolliere in der Rückfrage Rechner, Terminal und Eingabe. Schon einzelne Tasten können in einem laufenden Programm etwas auslösen. Eine bestätigte Zustellung sagt noch nichts über den Erfolg des Befehls aus.
- **Bots** zeigt verfügbare Aufgaben und Verläufe. Bei einer aktuellen offenen Textfrage mit passenden Serverfunktionen kannst du eine Antwort auswählen oder selbst schreiben und ausdrücklich bestätigen. Diese Antwort kann den Bot weiterarbeiten lassen. Bildfragen und nicht eindeutig zuordenbare Anfragen öffnest du in Orca.

Der Server und seine verbundenen Agenten bestimmen die verfügbaren Funktionen. Die Seite verzichtet auf globale Desktopsteuerung und stellt keine WebMCP-Werkzeuge für Fernbefehle bereit.

## 5. Unterbrechungen, Entwürfe und Beenden

Bei einem kurzen Ausfall sperrt die Seite die Steuerung und versucht etwa eine Minute lang, die Verbindung wiederherzustellen. Ein automatischer Wiederaufbau kehrt in den Lesemodus zurück. Derselbe Schutz gilt beim Rechnerwechsel.

**Fehlt die Bestätigung einer Aktion, prüfe zuerst das Ergebnis.** Ein Befehl kann angekommen sein, selbst wenn seine Antwort verloren ging. Die Seite wiederholt ihn in diesem Fall nicht selbstständig.

Unter **… → Rechner verwalten → Entwürfe sichern** wählst du einen vorhandenen Entwurf aus. **Textdatei sichern** legt eine lesbare Datei auf deinem Bediengerät ab. Prüfe vor dem Download, ob du den Inhalt dort speichern möchtest. Du kannst diese Funktion auch bei einer unterbrochenen Verbindung nutzen.

Nach 15 Minuten ohne Bedienung beendet die Seite die Sitzung. Kurz davor erscheint bei aktiver Seite die Option **Verbunden bleiben**. Speichere wichtige Texte rechtzeitig. Ein Tab-Absturz, Neuladen oder Trennen kann ungesendete Eingaben verlieren. Gespeicherte Arbeitsdateien liegen auf dem Zielrechner. Ob dort Sitzungen weiterlaufen, hängt von der jeweiligen [Orca-Betriebsart](https://orca.dev/docs/ways-to-run) ab.

| Aktion | Folge |
| --- | --- |
| Steuerung sperren | Du kannst weiter lesen. Neue Schreibaktionen brauchen wieder deine Bestätigung. |
| Trennen | Die Seite schließt diese Verbindung und verwirft ihre offenen Entwürfe. Eine gemerkte Kopplung bleibt erhalten. |
| Alle trennen | Die Seite trennt die aktuell im Tab geöffneten Rechner. |
| Gerät vergessen | Dieser Browser entfernt den lokalen Eintrag und den zugehörigen Geräteschlüssel. |
| *Revoke* auf dem Zielrechner | Orca widerruft den ausgewählten Zugang unter *Remote Orca Servers → This computer → Manage → Active links*. |

Bei einem verlorenen Gerät oder versehentlich geteilten Link widerrufe den Zugang direkt auf dem Zielrechner. Die Steuersperre ist ein Schutz vor Fehleingaben in dieser Oberfläche. Die eigentliche Zugriffskontrolle liegt bei Orca, dem Betriebssystem und dem Tailnet.

## Häufige Probleme

| Beobachtung | Sinnvoller nächster Schritt |
| --- | --- |
| Der Scan startet nicht. | Erlaube den Kamerazugriff oder nutze **Rechner verbinden → Bild öffnen**. Ein gut lesbares PNG, JPEG oder WebP mit höchstens 16 MB eignet sich. |
| Der Code wird abgewiesen. | Erzeuge einen neuen direkten Code für das Tailnet. Eine allgemeine Webadresse oder ein Relay-Code genügt nicht. |
| Der Link wird abgewiesen. | Erzeuge einen neuen vollständigen Serverlink für *Another device*. Eine IP-Adresse allein enthält keine Kopplung. |
| Der Rechner antwortet nicht. | Prüfe Freigabe, Ruhezustand, Tailnet, Port und Browserberechtigungen. Eine Adresse wie `127.0.0.1` zeigt immer auf das Bediengerät selbst. |
| Die Adresse ist ungeeignet. | Der Client akzeptiert die [Tailscale-IPv4-Spanne](https://tailscale.com/kb/1015/100.x-addresses) `100.64.0.0/10`, Tailscale-IPv6 `fd7a:115c:a1e0::/48`, den [vollständigen MagicDNS-Namen](https://tailscale.com/kb/1081/magicdns) mit `.ts.net` sowie lokale Loopback-Adressen. Die Form einer Adresse garantiert keine Zugehörigkeit zu deinem Tailnet. |
| Die Seite verlangt WSS. | Für ein entferntes Ziel einer HTTPS-Seite ist `wss://` vorgesehen. Öffne alternativ die Datei direkt im Browser, sofern dieser die Verbindung erlaubt. [Gemischte Inhalte im Browser](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content) |
| Der Browser meldet lokalen Netzwerkzugriff. | Erteile die Freigabe nur der geprüften Seite. Deaktiviere keine Schutzfunktionen. [Hinweise von Chrome](https://developer.chrome.com/blog/local-network-access) |
| „Gerät merken“ fehlt oder der Schlüssel ist weg. | Prüfe Browserprofil und **Browser prüfen**. Ein privates Fenster, geänderte Dateipfade, Browserbereinigung oder ein anderer Ursprung können eine neue Kopplung erfordern. Widerrufe ungenutzte Zugänge in Orca. |
| Die Liste ist beschädigt. | Versuche die angebotene Rücksetzung nur, wenn du die lokalen Kopplungen aufgeben und neu anlegen möchtest. Serverrechte bleiben bestehen. |
| Ein Agent oder eine Aktion fehlt. | Prüfe Version, verfügbare Berechtigungen und die Einrichtung des Anbieters auf dem gewählten Orca-Rechner. Die Zielversion der Prüfung war 1.4.323. |

## Optional für Betreiber

Für die Freigabe aus der Desktop-App sind keine zusätzlichen Serverbefehle nötig. Für eine Installation ohne Orca-Fenster unterstützt [Orca Serve](https://orca.dev/docs/remote-servers) einen eigenen Serverbetrieb. Unter Linux heißt der CLI-Aufruf je nach Installation `orca-ide serve`. Starte keine zweite Instanz mit demselben Datenverzeichnis oder Port.

### Direkter Zugriff auf die Tailscale-Adresse

Ersetze die Beispiel-IP an **beiden** Stellen durch die tatsächliche Tailscale-IP des Ziels. Begrenze die Erreichbarkeit auf die benötigten Geräte. `--bind` wählt die Schnittstelle, `--pairing-address` setzt das im Link angekündigte Ziel.

```sh
orca serve --port 6768 --bind 100.64.1.20 --pairing-address 100.64.1.20 --refuse-public
```

### Privater HTTPS- und WSS-Zugang

Wenn eine mobile Dateivorschau keine Web-App ausführen kann, kannst du die HTML-Datei unter einer **eigenen, vertrauenswürdigen HTTPS-Adresse** im Tailnet bereitstellen. Verwende einen eigenen Ursprung, auf dem ausschließlich vertrauenswürdiger Code läuft. Für jedes entfernte Orca-Ziel brauchst du dann einen WSS-Link.

Das folgende Beispiel nutzt [Tailscale Serve](https://tailscale.com/kb/1312/serve) als privaten Reverse Proxy. Voraussetzungen sind HTTPS im Tailnet, ein freier Dienstanschluss, ein auflösbarer Gerätename und passende Zugriffsregeln. Prüfe vorher mit `tailscale serve status` und `tailscale funnel status`, ob bestehende Dienste betroffen wären. Verwende **keine öffentliche Freigabe**. Bei einer Überschneidung lass die bestehende Konfiguration unverändert.

Auf dem Ziel startest du bei Bedarf Orca an Loopback. Ersetze den vollständigen Beispielnamen durch den Namen deines Ziels. Halte den erzeugten Link privat.

```sh
orca serve --bind 127.0.0.1 --port 6768 --pairing-address wss://mein-rechner.beispiel.ts.net --refuse-public
```

Ein zweites Terminal auf diesem Ziel leitet den privaten HTTPS-Port an Orca weiter.

```sh
tailscale serve 6768
```

Soll die HTML-Datei ebenfalls im Tailnet erreichbar sein, kannst du sie auf einem vertrauenswürdigen Gerät separat bereitstellen. Lege **nur** die einzelne Datei als `index.html` in einen neuen, leeren Ordner. Ein Beispiel für eine zeitweilige Bereitstellung mit Python 3 und einem zweiten, freien HTTPS-Port folgt. Führe die beiden Befehle in getrennten Terminals aus. Ersetze den Beispielpfad durch den Pfad zu diesem Ein-Datei-Ordner.

```sh
python3 -m http.server 8087 --bind 127.0.0.1 --directory "/Pfad/zum/Ein-Datei-Ordner"
tailscale serve --https=8443 8087
```

Öffne am Bediengerät die von Tailscale für **8443** angezeigte private HTTPS-Adresse. Füge dort den Orca-Link erst im Dialog ein. Die Beispiele laufen im Vordergrund. Beende die von dir gestarteten Prozesse mit Strg+C und kontrolliere den Status. Details zum Betrieb und zu macOS-Einschränkungen stehen in der [Serve-CLI-Dokumentation](https://tailscale.com/kb/1242/tailscale-serve). Die Beispiele sind Einrichtungshinweise. Die Testläufe haben keine persönlichen Tailnet-Routen eingerichtet.

## Welche Daten bleiben wo?

Die Kamera startet auf Wunsch ohne Ton. Nach einem Treffer, beim Abbrechen, beim Wechsel in den Hintergrund oder nach 90 Sekunden beendet die Seite den Scan. Bilder werden lokal ausgewertet. Achte auf Kopien in der Zwischenablage, in der Fotomediathek und in synchronisierten Ordnern. Zeige den Code nie während einer Bildschirmfreigabe.

Bei einer Verbindung verwendet der Browser Orcas Kopplung, Serverprüfung und verschlüsseltes Protokoll. Die Sitzung nutzt Arbeitsspeicher. Wenn du das Gerät merkst, speichert der Browser Zuordnungsdaten wie Name, Ziel und öffentlichen Schlüssel sowie einen [nicht exportierbaren privaten Geräteschlüssel](https://developer.mozilla.org/en-US/docs/Web/API/CryptoKey/extractable) in IndexedDB. Der Browser kann außerdem öffentliche Schlüssel zur Erkennung von Protokollständen speichern. Der ursprüngliche Zugangslink wird von der Seite nicht als Zugang abgelegt.

Der Schutz vor Schlüsselexport verhindert keinen Missbrauch durch fremden Code im selben Browserkontext. Öffne daher nur überprüfte Kopien, teile das Profil nicht und widerrufe fragliche Zugänge in Orca. Persönliche Verbindungsdaten gehören in keine Screenshots, Fehlerberichte oder Git-Commits.
