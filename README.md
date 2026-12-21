# Orca Remote

Mit einer einzigen HTML-Datei kannst du von einem zweiten Gerät aus auf deine Orca-Rechner zugreifen. Wähle im Browser den gewünschten Rechner, öffne das Projekt und prüfe zum Beispiel, ob ein Agent eine Rückfrage hat oder ein Terminal noch arbeitet.

**[HTML-Datei herunterladen](https://github.com/GodModeAI2025/orca-remote-html/releases/latest/download/Orca-Remote.html)** · [Einrichtung und Hilfe](docs/ANLEITUNG.md) · [Prüfbericht](docs/PRUEFUNG.md) · [Quellen und Lizenzen](THIRD_PARTY_NOTICES.md)

![Übersicht mit zwei fiktiven Rechnern, Projekten und offenen Fragen](docs/bilder/uebersicht.png)

## In drei Schritten verbinden

1. **Auf dem Zielrechner** öffnest du Orca und wählst unter *Settings → Remote Orca Servers → This computer* die Freigabe *Share* oder *Manage*. Wähle *Another device*, die Tailscale-Adresse und *Create link*. Halte den Zugangslink geheim. [Orca beschreibt die Serverfreigabe hier.](https://orca.dev/docs/remote-servers)
2. **Auf dem zweiten Gerät** verbindest du Tailscale und öffnest die heruntergeladene `Orca-Remote.html` oder die hier enthaltene `index.html` im Browser. Über **Demo ausprobieren** kannst du die Oberfläche auch offline kennenlernen.
3. **In der Seite** wählst du **Rechner verbinden**, fügst den Link ein und klickst auf **Ziel prüfen**. Prüfe Adresse und Herkunft, gib dem Gerät einen eindeutigen Namen und wähle **Verbinden**. Alle Verbindungen starten im Lesemodus.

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
- Der Zugang gilt standardmäßig für die Sitzung. **Gerät in diesem Browser merken** steht bei geeigneter Schlüsselablage zur Wahl. Mit **Gerät vergessen** entfernst du den lokalen Zugang. Den Zugriff widerrufst du auf dem Ziel in Orca.
- **Entwürfe sichern** lädt offene Texte lokal herunter. Ungesendete Eingaben bleiben bis zum Trennen, Neuladen oder Ablauf der Sitzung im Speicher des Tabs.
- Die Oberfläche enthält keine Telemetrie, keine extern geladenen Schriften und keine eingebetteten Drittseiten. Aufgerufene Agenten und Befehle können selbst externe Dienste ansprechen.
- Nutze eine vertrauenswürdige Kopie. Eine Freigabe über öffentliche Webseiten, öffentliche Ports oder Tunnel ins öffentliche Internet ist für dieses Projekt nicht vorgesehen.

## Technische Grundlage

Unabhängiger, deutschsprachiger Client für die mit [Orca v1.4.316](https://github.com/stablyai/orca/tree/v1.4.316) geprüften Schnittstellen. Orca kennzeichnet seine Remote-Server als Beta. Eine abweichende Serverversion kann andere Befehle und Datenformate anbieten.

Die [unveränderten Quelldateien von Orca](vendor/orca/source.json) enthalten unter anderem die Kopplung und den verschlüsselten Browsertransport. Die eigene Oberfläche samt Bedienlogik liegt in [src](src). [tools/build.mjs](tools/build.mjs) bündelt Skript, CSS, Symbole, Lizenztexte und Anwendung in `index.html`. Die ausgelieferte Datei funktioniert ohne Node.js. Die Demo verwendet ausschließlich fiktive Arbeitsbereiche und führt keine echten Befehle aus.

### Aus dem Quellcode bauen

Mit Node.js ab 22.16 und npm im Projektordner ausführen.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm test` vergleicht den Build mit der ausgelieferten Datei und führt die Vertragstests aus. Für die [Browser- und Serverprüfungen](docs/PRUEFUNG.md) gibt es getrennte Programme. Personenbezogene Einstellungen und Kopplungsdaten gehören in kein Repository.

Der eigene Projektcode bleibt privat. Für die eingebundenen Komponenten gelten die [beigefügten Lizenzen](THIRD_PARTY_NOTICES.md).
