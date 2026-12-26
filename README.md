# Orca Remote

Mit einer einzigen HTML-Datei kannst du von einem zweiten Gerät aus auf deine Orca-Rechner zugreifen. Mit den Leuchttasten holst du einen Chat am Rechner nach vorn. Die Tastatur auf deinem Handy oder Tablet bleibt dabei an ihrem Platz.

**[Orca Remote öffnen](https://godmodeai2025.github.io/orca-remote-html/)** · [HTML-Datei herunterladen](https://github.com/GodModeAI2025/orca-remote-html/releases/latest/download/Orca-Remote.html) · [Einrichtung und Hilfe](docs/ANLEITUNG.md) · [Prüfbericht](docs/PRUEFUNG.md) · [Quellen und Lizenzen](THIRD_PARTY_NOTICES.md)

![Bildschirmfüllendes Tastenfeld mit sechs fiktiven Chats, Drehrad, Joystick und Diktat](docs/bilder/tasten.png)

**Direkt ausprobieren** – Öffne die Seite und tippe auf das Tastenfeld. Die Demo läuft ohne Kopplung. Wähle die gelbe Taste A1. Tippe auf den Chatnamen unter den Tasten, um die offene Frage zu lesen. Mit dem Raster kommst du zurück. Schiebe den Joystick nach rechts, um einen Testauftrag als Entwurf einzufügen.

## Das Tastenfeld passt sich dem Gerät an

Nach dem Verbinden nutzt die Tastatur den sichtbaren Bildschirm. Auf einem schmalen Handy stehen drei Tasten nebeneinander. Drehst du das Gerät, ordnet die Seite alle Bedienelemente neu an. Über die Pfeile oben kannst du auf unterstützten Geräten auch die Browserleisten ausblenden. Das Raster oben links führt zur Übersicht.

| Bedienung | Wirkung |
| --- | --- |
| Leuchttaste | Wählt den Tab in Orca. Auch ein zweiter Druck lässt das Tastenfeld stehen. Der Chatname unter den Tasten öffnet den Verlauf auf diesem Gerät. |
| Schwarzer Knopf A, B oder C | Blättert durch drei Ebenen mit je sechs Plätzen. Der Empfänger bleibt gleich, bis du einen anderen Chat auswählst. Mit der Stecknadel belegst du Plätze. |
| Drehrad | Drehen setzt die Denkstufe sofort in Orca. Fehlt die Liste, wechselt Drehen den Chat. Drücken wählt den nächsten Chat. |
| Joystick | Ziehen wählt eine Vorlage. Tippen blättert durch die Vorlagen. Der Entwurf erscheint in einer Zeile unter den Tasten. |
| Mikrofon | Einmal tippen startet das lokale deutsche Diktat, erneut tippen beendet es. Du kannst den Text auch eintippen. Erst **Senden** übergibt ihn. |
| Befehlstasten | Vorlagen, einmalige Freigabe, Ablehnung, neuer Chat und Stopp. **Neuer Chat** belegt eine freie Taste im aktuellen Projekt ohne ersten Auftrag. Über die Schieberegler änderst du die Befehle. |

**Am Rechner** benötigt der Wechsel die freigeschaltete Steuerung. Bei einem Git-Arbeitsbereich fordert die Remote zuerst den Arbeitsbereich und dann den passenden Tab an. Einen reinen Ordner musst du bei Orca 1.4.323 am Rechner selbst öffnen. Die Remote kann den Chat darin trotzdem als Ziel wählen. Ein Server ohne Desktopfenster bestätigt nur die Auswahl.

[Tasten und Chat im selben Fenster](docs/bilder/tasten-chat.png) · [Handy](docs/bilder/handy.png) · [Querformat](docs/bilder/querformat.png) · [Tablet](docs/bilder/tablet.png) · [Übersicht](docs/bilder/uebersicht.png) · [Bedienung](docs/ANLEITUNG.md#das-tastenfeld) · [Entwurf und Grenzen](docs/ARCHITEKTUR.md) · [Projektauftrag](PROMPT.md)

## Eigene Tastatur zusammenstellen

Öffne **Layout**, ziehe eine Taste an ihren Platz und ändere ihre Größe an der blauen Ecke. Ziehst du sie auf die Mitte einer anderen Taste, tauschen beide die Plätze. Das geht auch mit dem Drehrad, dem Joystick und dem Ebenenschalter. Die Vorschau löst keine Fernbefehle aus.

Unter **Kappe** wählst du aus 32 Symbolen. Die Befehlstasten und das Mikrofon haben sieben Farben. Auf den Chattasten sitzt dein Symbol neben der Platznummer, damit das Licht weiterhin den Zustand anzeigt. Wie beim [Codex Micro](https://www.worklouder.cc/codex-micro) lassen sich die Kappen wechseln. Die Webversion zeichnet sie selbst.

![Tastenkappen mit Symbolen und Farbauswahl](docs/bilder/kappen.png)

**Speichern** merkt sich beide Ausrichtungen, Kappen und fünf Befehle unter einem Namen. Über den Namen oben links wechselst du das Layout. Ein neuer Name legt eine Kopie an. Für einen anderen Browser oder ein anderes Gerät gibt es **Als Datei sichern** und **Datei öffnen**. [Anleitung mit den Speichergrenzen](docs/ANLEITUNG.md#eigene-layouts)

Beim Drücken sinken die Tasten ein. Das Drehrad folgt der Bewegung am Rand. Der Joystick neigt sich beim Ziehen und kehrt beim Loslassen in die Mitte zurück. Die Systemeinstellung für reduzierte Bewegung schaltet das Nachfedern aus.

## In drei Schritten verbinden

1. Verbinde beide Geräte mit deinem Tailnet. Öffne am Zielrechner in den Orca-Einstellungen **Mobile** und zeige den QR-Code für die direkte Tailscale-Adresse.
2. Öffne [Orca Remote](https://godmodeai2025.github.io/orca-remote-html/) auf dem zweiten Gerät und wähle **QR-Code scannen**. Ohne Kamera kannst du unter **Rechner verbinden → Bild öffnen** einen Screenshot verwenden.
3. Prüfe die Zieladresse und den Fingerabdruck. Benenne den Rechner und wähle **Verbinden**. Die Sitzung beginnt im Lesemodus.

**Wenn die Seite „Sicherer Zugang“ anzeigt**, enthält der Code eine entfernte `ws://`-Adresse. Öffne die heruntergeladene HTML-Datei lokal und scanne erneut oder verwende die private `wss://`-Adresse, die du für denselben Rechner eingerichtet hast. [Anleitung für Tailscale Serve](docs/ANLEITUNG.md#privater-https--und-wss-zugang)

**Wenn Orca nur einen Link anzeigt**, kannst du ihn unter **Rechner verbinden** direkt einfügen oder mit **QR-Code zeigen** auf dem Zielrechner zum Scannen bereitstellen. Behandle Code, Bild und Link wie ein Passwort. Unter [Remote Orca Servers](https://orca.dev/docs/remote-servers) findest du den Serverzugang für *Another device*.

Für weitere Geräte wiederholst du die Kopplung mit dem Link des jeweiligen Rechners. Der Client braucht keine Installation oder eigene Vermittlung. Auf jedem Ziel muss die freigegebene Orca-Laufzeit erreichbar sein. Tailscale und die Zugriffsregeln verwaltest du auf deinen Geräten.

## Was du im Browser tun kannst

| Bereich | Möglichkeiten |
| --- | --- |
| Rechner | Mehrere Verbindungen verwalten, umbenennen, prüfen, einzeln trennen und lokal vergessen |
| Projekte | Vorhandene Projekte einbinden, Arbeitsbereiche erstellen und bearbeiten, Dateien durchsuchen, geeignete Textdateien mit Konfliktprüfung speichern, Git-Änderungen ansehen |
| Chats | Sitzungsverlauf lesen, Agenten starten, Nachrichten senden, offene Fragen beantworten, Freigaben einmalig entscheiden und laufende Anfragen stoppen |
| Terminals | Ausgabe verfolgen, Terminal anlegen, Text eingeben, Sondertasten und Befehle senden, Terminal umbenennen und schließen |
| Bots | Aufgaben und Verlauf ansehen, unterstützte textbasierte Rückfragen nach Bestätigung beantworten |

Das Zielsystem bestimmt, welche Dienste, Agenten und Rechte zur Verfügung stehen. Die App steuert Orca über seine Server-Schnittstelle. Bildschirmübertragung, Fernsteuerung beliebiger Desktop-Fenster und die komplette native IDE liegen außerhalb des Umfangs.

## Was beim Zugriff wichtig ist

- Eine Kopplung kann weitreichende Rechte einschließlich Shell-Zugriff erteilen. Der Lesemodus schützt vor Fehleingaben in dieser Oberfläche. Er begrenzt keine Rechte auf dem Server.
- Auf **Lesemodus → Steuerung erlauben** kannst du gezielt Eingaben erlauben. Nach einem Rechnerwechsel oder einer Verbindungsunterbrechung wird die Steuerung wieder gesperrt.
- Bei Mobile-Codes und auf GitHub Pages gilt der Zugang nur für die Sitzung. Bei Serverzugängen in einer lokalen oder selbst bereitgestellten Kopie steht **Gerät in diesem Browser merken** bei geeigneter Schlüsselablage zur Wahl. Mit **Gerät vergessen** entfernst du den lokalen Zugang. Den Zugriff widerrufst du auf dem Ziel in Orca.
- **Entwürfe sichern** lädt offene Texte lokal herunter. Ungesendete Eingaben bleiben bis zum Trennen, Neuladen oder Ablauf der Sitzung im Speicher des Tabs.
- Die Oberfläche enthält keine Telemetrie, keine extern geladenen Schriften und keine eingebetteten Drittseiten. Aufgerufene Agenten und Befehle können selbst externe Dienste ansprechen.
- Die öffentliche Seite liefert ausschließlich die App. QR-Bilder werden im Browser ausgewertet. Halte den Dienst auf dem Zielrechner im privaten Netz. Verwende nur direkte Einladungen der Version 2. Relay-Codes werden hier nicht unterstützt.

## Technische Grundlage

Unabhängiger, deutschsprachiger Client. Die eingebundenen Transportmodule stammen aus [Orca v1.4.316](https://github.com/stablyai/orca/tree/v1.4.316). Der Server im Test lief mit [Orca v1.4.323](https://github.com/stablyai/orca/tree/v1.4.323). Abweichende Versionen können andere Befehle und Datenformate anbieten.

Die [unveränderten Quelldateien von Orca](vendor/orca/source.json) enthalten unter anderem die Kopplung und den verschlüsselten Browsertransport. Die eigene Oberfläche samt Bedienlogik liegt in [src](src). [tools/build.mjs](tools/build.mjs) bündelt Skript, CSS, Symbole, Lizenztexte und Anwendung in `index.html`. Die ausgelieferte Datei funktioniert ohne Node.js. Die Demo verwendet ausschließlich fiktive Arbeitsbereiche und führt keine echten Befehle aus.

### Aus dem Quellcode bauen

Mit Node.js ab 22.16 und npm im Projektordner ausführen.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm test` vergleicht den Build mit der ausgelieferten Datei und führt die Vertragstests aus. Für die [Browser- und Serverprüfungen](docs/PRUEFUNG.md) gibt es getrennte Programme. Personenbezogene Einstellungen und Kopplungsdaten gehören in kein Repository.

Für die eingebundenen Komponenten gelten die [beigefügten Lizenzen](THIRD_PARTY_NOTICES.md).
