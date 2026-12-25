# Auftrag für Orca Remote

Erweitere die vorhandene Browser-Fernbedienung um eine eigene Tastenansicht für Orca. Die [Beschreibung der Codex-Tastatur](https://www.all-ai.de/news/news26top/openai-chatgpt-codex-tastatur) und die [öffentlich beschriebene Hardware](https://www.worklouder.cc/codex-micro) geben die Art der Bedienung vor. Zeichne die Oberfläche eigenständig. Sie soll nach dem Koppeln auf dem Handy, dem Tablet und dem Desktop den sichtbaren Bildschirm ausfüllen und beim Drehen des Geräts bedienbar bleiben.

Mit einem Blick möchte ich sehen, welcher Chat arbeitet, eine Eingabe braucht oder fertig ist. Ich möchte Chats auswählen, mit Vorlagen und Diktat arbeiten, die angebotene Denkstufe wählen und Entscheidungen über den richtigen Auftrag treffen. Die private Verbindung zum eigenen Rechner, die bestehenden Projekt-, Datei-, Terminal- und Botfunktionen und die unabhängige Offline-Demo sollen erhalten bleiben.

## Erkenntnisse aus der Umsetzung

- Nutze für das Tastenfeld die tatsächlich sichtbare Fläche nach Browserleisten und sicheren Rändern. Ein starres Quadrat verschenkt im Querformat Platz. Die Tasten sind in zwei bis fünf Reihen angeordnet. Rad und Joystick bleiben dabei rund.
- Prüfe zwei schnelle Fingertipps auf dieselbe Chattaste in Safari. Kontrolliere den sichtbaren Maßstab und den Weg zurück. Der Doppeltipp soll den Chat öffnen, der Zwei-Finger-Zoom bleibt möglich.
- Halte die Belegung auch dann stabil, wenn sich die Reihenfolge der Chats ändert. Eine Taste gehört zur Sitzung auf einem bestimmten Rechner. Ein Titel kann zweimal vorkommen.
- Warte beim Wechsel auf den neuen Verlauf. Bei unklarer Zuordnung darf keine Eingabe an einen anderen Chat gehen. Prüfe vor dem Senden den aktuellen Stand. Freigabe und Stopp brauchen eine eigene Bestätigung.
- Zeige nur vom Host gemeldete Denkstufen an. In einem frischen Testprofil kam die Modellliste erst nach Anforderung. Die Bestätigung einer Nachricht traf vor der gespeicherten Denkstufe ein. Lies den wirksamen Wert erneut.
- Joystick und Mikrofon ergänzen einen Entwurf. Die Seite arbeitet bei Diktat ausschließlich mit lokaler Verarbeitung. Kann der Browser das nicht, bleibt ein normales Textfeld.
- Teste die Demo und die Kopplung getrennt. Nutze je Browser isolierte Testprofile und künstliche Daten. Prüfe neben Klicks auch echte Tastaturereignisse, das Antippen, abgebrochene Entscheidungen, den Rechnerwechsel und die Bildschirmdrehung.
- Halte in der [Architektur](docs/ARCHITEKTUR.md) fest, welche Daten wohin gelangen. Lass im [Prüfbericht](docs/PRUEFUNG.md) erkennen, welche Geräte und Dienste simuliert wurden.
