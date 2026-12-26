# Auftrag für Orca Remote

Erweitere die vorhandene Browser-Fernbedienung um eine eigene Tastenansicht für Orca. Die [Beschreibung der Codex-Tastatur](https://www.all-ai.de/news/news26top/openai-chatgpt-codex-tastatur) und die [öffentlich beschriebene Hardware](https://www.worklouder.cc/codex-micro) geben die Art der Bedienung vor. Zeichne die Oberfläche eigenständig. Sie soll nach dem Koppeln auf dem Handy, dem Tablet und dem Desktop den sichtbaren Bildschirm ausfüllen und beim Drehen des Geräts bedienbar bleiben.

Mit einem Blick möchte ich sehen, welcher Chat arbeitet, eine Eingabe braucht oder fertig ist. Ich möchte Chats auswählen, mit Vorlagen und Diktat arbeiten, die angebotene Denkstufe wählen und Entscheidungen über den richtigen Auftrag treffen. Die private Verbindung zum eigenen Rechner, die bestehenden Projekt-, Datei-, Terminal- und Botfunktionen und die unabhängige Offline-Demo sollen erhalten bleiben.

Ich möchte alle Tasten samt Drehrad, Joystick und Ebenenschalter mit Finger oder Maus frei verschieben und skalieren. Meine Layouts möchte ich benennen, wechseln und nach einem Browserneustart wiederfinden. Schau dir die [Wechselkappen des Originals](https://openai.com/supply/co-lab/work-louder/) an. Entwickle eine eigene Auswahl an Kappen mit vertiefter Oberfläche, klaren Symbolen und gut lesbaren Beschriftungen. Beim Verschieben, Drehen, Drücken und Loslassen soll sich das jeweils bediente Teil sichtbar mitbewegen.

Das Tastenfeld soll sich wie eine physische Fernbedienung verhalten. Lass die Tasten beim Drücken an ihrem Platz und führe den Befehl am verbundenen Orca-Rechner aus. Den Verlauf will ich auf dem Zweitgerät nur öffnen, wenn ich ausdrücklich auf den Chatnamen tippe. Teste mit einer echten Orca-Verbindung auf iPhone und iPad. Trenne im Bericht echte Geräte, Simulatoren und Desktopbrowser.

## Erkenntnisse aus der Umsetzung

- Prüfe den sichtbaren Tab direkt am Rechner. Eine bestätigte Tab-ID allein belegt den Wechsel des Arbeitsbereichs nicht. Fordere bei Git-Projekten zuerst den Arbeitsbereich und danach den genauen Tab am Host an. Weise bei reinen Ordnern und Servern ohne Fenster auf die Grenze hin.
- Trenne die sichtbare Ebene vom Empfänger. Blättern zwischen A, B und C und freie Plätze dürfen den Empfänger nicht ändern. Ein neuer Chat braucht eine freie Taste und darf noch keinen Auftrag auslösen. Er kann bereits als Tab vorliegen, während die Agentenliste ihn noch nicht kennt.
- Prüfe alle vier Joystickrichtungen, beide Drehrichtungen und den Platztausch mit Fingergesten. Wenn Safari beim Loslassen (0, 0) liefert, verwende den zuletzt gemessenen Punkt. Verwirf eine abgebrochene Geste weiterhin vollständig.
- Behalte dieselbe Texteingabe und dieselbe Prüfung für Tastatur und Verlauf. Ersetze eine unveränderte Vorlage beim Blättern und erhalte eigenen Text. Beende ein lokales Diktat beim Ausblenden und sperre das Senden während der Aufnahme.

- Miss die nutzbare Fläche des Tastenfelds und speichere relative Maße für Hoch- und Querformat. Halte die Mitte einer 44 × 44 Pixel kleinen Taste zum Verschieben frei. Markiere Überlappungen und schütze die letzte gültige Fassung.
- Trenne die Vorschau von der Fernsteuerung. Tausche Kappen unabhängig vom Befehl. Lass die Zustandsfarbe, das Statuszeichen und die Bestätigung einer Freigabe erkennbar. Prüfe auch weiße Schrift auf der dunkelsten Kappe.
- Bewege die Oberfläche der Taste, während die Trefferfläche an ihrem Platz bleibt. Folge am Rand des Rads dem Bogen über die Winkelgrenze, in der Mitte dem Wisch. Löse eine Aktion erst beim Loslassen aus. Prüfe Abbruch, Doppeltipp, Tastatur und reduzierte Bewegung.
- Speichere nur den Layoutnamen, Positionen, Größen, erlaubte Befehle und Kappen. Prüfe das Wiederöffnen nach einem echten Browserneustart, parallele Änderungen, blockierten Speicher und eine Sicherungsdatei auf einem anderen Gerät. Chatverbindungen, persönliche Vorlagen und Entwürfe gehören in keine Layoutdatei.

- Nutze für das Tastenfeld die tatsächlich sichtbare Fläche nach Browserleisten und sicheren Rändern. Ein starres Quadrat verschenkt im Querformat Platz. Die Tasten sind in zwei bis fünf Reihen angeordnet. Rad und Joystick bleiben dabei rund.
- Prüfe zwei schnelle Fingertipps auf dieselbe Chattaste in Safari. Prüfe, dass das Tastenfeld bei 100 Prozent stehen bleibt und Orca weiterhin denselben Tab auswählt. Der Zwei-Finger-Zoom bleibt möglich.
- Öffne das echte Browser-Vollbild, drehe das Gerät in beide Richtungen und tippe auf „Zur Übersicht“. Prüfe den Rückweg und beende das Vollbild. Safari kann eigene Tasten über der Webseite anzeigen, die bei der Abfrage des HTML-Elements am Berührpunkt unsichtbar sind. Rechne den sicheren Rand am Display zur Breite der Schließen-Taste hinzu.
- Prüfe im Querformat auch ein flaches Fenster mit sichtbaren Browserleisten. Bei 568 × 240 Pixeln sollen alle 15 Bedienelemente und die Zeile unter den Tasten auch mit 135 Prozent Schriftgröße erreichbar bleiben.
- Halte die Belegung auch dann stabil, wenn sich die Reihenfolge der Chats ändert. Eine Taste gehört zur Sitzung auf einem bestimmten Rechner. Ein Titel kann zweimal vorkommen.
- Warte beim Wechsel auf den neuen Verlauf. Bei unklarer Zuordnung darf keine Eingabe an einen anderen Chat gehen. Prüfe vor dem Senden den aktuellen Stand. Freigabe und Stopp brauchen eine eigene Bestätigung.
- Zeige nur vom Host gemeldete Denkstufen an. In einem frischen Testprofil kam die Modellliste erst nach Anforderung. Setze die Stufe schon beim Drehen und lies den wirksamen Wert vor der nächsten Nachricht erneut. Die Bewegung darf keine Eingabe an einen Agenten senden.
- Joystick und Mikrofon ergänzen einen Entwurf. Die Seite arbeitet bei Diktat ausschließlich mit lokaler Verarbeitung. Kann der Browser das nicht, bleibt ein normales Textfeld.
- Teste die Demo und die Kopplung getrennt. Nutze je Browser isolierte Testprofile und künstliche Daten. Prüfe neben Klicks auch echte Tastaturereignisse, das Antippen, abgebrochene Entscheidungen, den Rechnerwechsel und die Bildschirmdrehung.
- Halte in der [Architektur](docs/ARCHITEKTUR.md) fest, welche Daten wohin gelangen. Lass im [Prüfbericht](docs/PRUEFUNG.md) erkennen, welche Geräte und Dienste simuliert wurden.
