# Architektur von Orca Remote 1.3

## Eine Datei und ein privater Rechner

[build.mjs](../tools/build.mjs) erzeugt aus der Oberfläche, den eingebundenen Bibliotheken und der [festgehaltenen Orca-Fassung](../vendor/orca/source.json) eine HTML-Datei. Sie enthält die Symbole und alle Skripte. Die öffentliche Seite liefert diese Datei aus. Die [Orca-Laufzeit](https://orca.dev/docs/remote-servers) auf dem gewählten Rechner hält die eigentlichen Sitzungen. Für die Kopplung ist ein vom Gerät erreichbares Ziel im eigenen Netz nötig.

Die Demo arbeitet mit [Beispielen im Arbeitsspeicher](../src/demo.js). Gerätedaten können nur über die bestehende Kopplung und die ausdrückliche Speicheroption dauerhaft im Browser hinterlegt werden. Eine lokal geöffnete Datei und die HTTPS-Seite haben eigene Speicherbereiche.

## Vom Tastendruck zur Sitzung

1. [app.js](../src/app.js) verwaltet die Verbindung, den Lesemodus und die Ansicht pro Gerät. Neue Verbindungen öffnen das Tastenfeld. Trennen löscht die flüchtige Belegung, Entwürfe und Vorlagen. Beim Rechnerwechsel ist die Steuerung wieder gesperrt.
2. [tasten.js](../src/tasten.js) vergibt 18 Plätze. Offene Eingaben haben beim ersten Befüllen Vorrang. Die Bindung verwendet Sitzung, Arbeitsbereich, Typ und die vom Host gelieferten Kennungen. Reihenfolge und Anzeigename können sich ändern. Doppelte Kennungen kommen nicht zur Auswahl.
3. [pad.js](../src/pad.js) erzeugt semantische Schaltflächen. [pad.css](../src/pad.css) verwendet die sichtbare Fensterhöhe und die Abmessungen des verfügbaren Bedienfelds. Je nach Seitenverhältnis entstehen Raster mit 3, 4, 6 oder 8 Spalten. Statuszeichen ergänzen die Lichtfarben. [deck.js](../src/deck.js) schaltet zwischen der ganzen Fläche und der Ansicht mit Chat um. Das optionale Browser-Vollbild setzt eine Benutzeraktion voraus.
4. [chats.js](../src/chats.js) führt für Tastatur und normalen Chat dieselbe Aktion aus. Vor einem Auftrag über das Tastenfeld werden die Zuordnung und der vom Server gemeldete Sitzungsstand erneut geprüft. Bei Entscheidungen muss weiterhin dieselbe Rückfrage mit derselben Revision offen sein. Stopp gilt nur für den vorher gezeigten laufenden Auftrag. Bei unklarer Zustellung erfolgt keine automatische Wiederholung.
5. Die Modellwahl hängt von den [Antworten des Servers](https://github.com/stablyai/orca/tree/v1.4.322/src/main/runtime/rpc/methods/structured-sessions/catalog) ab. `agentSession.options` liefert die für den Chat bekannten Werte. Bei Bedarf fragt die Seite auf Wunsch über `agentSession.modelCatalog` den Anbieter ab. Fehlt eine eindeutige Liste für das Modell, dient das Rad zum Chatwechsel. Eine Wahl wird vor Versand noch einmal geprüft. Der Rechner kann die Stufe auf weitere Nachrichten anwenden.

## Tastatur, Kappen und Bewegung

Der Editor in [arrange.js](../src/arrange.js) verwendet dieselben 15 physischen Plätze wie die Tastatur. Er öffnet eine eigene modale Vorschau ohne Fernbefehle. Die sechs Plätze für Chats zeigen jeweils die gewählte Ebene. Position und Größe gehören zum Platz. Die Zuordnung zu einer Sitzung bleibt beim Rechner. Die fünf Befehlstasten lassen sich unabhängig davon belegen. Ein vor dem Bearbeiten vorgemerkter Denkaufwand wird beim Neuaufbau nur für dieselbe Sitzung übernommen. Vor dem Senden prüft die Seite Modell und Stufe erneut.

[layout.js](../src/layout.js) hält die Rechtecke in Zehntausendsteln der nutzbaren Fläche getrennt nach Hoch- und Querformat. Die Ansicht misst beim ersten Verschieben das automatische Raster. Ein Zug zur Mitte einer anderen Taste tauscht beide Rechtecke. Die Prüfung verwirft Überschneidungen vor dem Speichern. Bei kleinerem Fenster haben mindestens 44 × 44 CSS-Pixel pro Trefferfläche Vorrang. Würde die Vergrößerung eine Nachbartaste verdecken, gilt vorübergehend das automatische Raster. Die gespeicherten Maße ändern sich dabei nicht.

Die Idee der Wechselkappen stammt vom [Codex Micro](https://www.worklouder.cc/codex-micro) mit [32 zusätzlichen Kappen](https://openai.com/supply/co-lab/work-louder/). [layout.css](../src/layout.css) zeichnet eine eigene vertiefte Oberfläche und eine Ablage. Die 32 wählbaren Zeichen stammen aus der mitgelieferten Lucide-Bibliothek. Kappen auf Chattasten ändern nur das Zusatzzeichen. Die Zustandsfarbe, der wirkliche Befehlsname und die Bestätigungen bleiben sichtbar.

Beim Drücken bewegt sich die Kappe innerhalb einer festen Trefferfläche. Die Web Animations API lässt sie nach einem schnellen Tipp auch dann zurückfedern, wenn der Chatwechsel die Schaltfläche neu erzeugt. Pointer Capture hält die Bewegung beim Ziehen am richtigen Regler. Der Joystick neigt sich mit begrenztem Ausschlag. Das Rad folgt am Rand dem Winkel zwischen den aufeinanderfolgenden Zeigerpositionen. In der Mitte zählt die Wischrichtung. Erst das Loslassen löst einen Schritt aus, ein Kontaktabbruch verwirft ihn. Die Einstellung `prefers-reduced-motion` beendet Übergänge und schaltet Federeffekte aus.

## Wo das Layout liegt

[layout-store.js](../src/layout-store.js) speichert die benannten Layouts, die aktive Auswahl und die Revision als einen Eintrag unter `orcaRemote.layouts.1` in `localStorage`. Das gilt für die aktuelle Browserumgebung einschließlich der Demo. Andere Seiten desselben Ursprungs können den Speicher grundsätzlich lesen. Der Name soll deshalb keine privaten Informationen enthalten. Beim erneuten Verbinden lädt die Seite das aktive Layout. Ein anderer geöffneter Tab wechselt seine Bedienung während der Arbeit nicht automatisch.

Vor dem Schreiben liest die App den Eintrag erneut und vergleicht ihn mit dem geöffneten Stand. Wo verfügbar, schützt ein Web Lock den gesamten Vorgang. Ohne Web Locks kann zwischen Vergleich und Schreiben ein anderer Tab dazwischenkommen. Bei erkanntem Konflikt lässt sich unter einem neuen Namen sichern. Eine bestätigte Rücksetzung beschädigter Layouts entfernt nur diesen Schlüssel. Fehler beim Speichern bleiben sichtbar. Die Nutzung nur im Tab ist eine ausdrückliche Auswahl.

Die separate Sicherung trägt die Kennung `orca-remote-html/layout-1`. Vor dem Einlesen gilt ein Limit von 16 KiB. Erlaubt sind Layoutname, fünf eindeutige Befehle aus der App, Kappen und optionale Positionssätze für alle 15 Plätze. Der Import prüft die Felder und öffnet eine Vorschau. Speichern legt eine eigene Kopie an. Persönliche Texte, Chatkennungen, Denkstufe, Verbindungsdaten und Berechtigungen bleiben außerhalb des Formats.

## Vollbild auf Touchgeräten

Die Seite nutzt `100dvh` für die verfügbare Höhe. Das Raster reagiert auf die Größe des Tastenfelds. Bei mindestens 568 Pixeln Breite und höchstens 320 Pixeln Höhe darf die Tastatur mit zwei Reihen flacher werden. Die Schaltflächen bleiben mindestens 44 Pixel hoch. In noch kleineren Fenstern hat die Bedienbarkeit Vorrang und Scrollen bleibt möglich.

Im Vollbild liegt die Schließen-Taste von Safari über der Seite. Das Dokument kann ihre Position weder auslesen noch mit `elementFromPoint` prüfen. [pad.css](../src/pad.css) lässt auf Touchgeräten am Anfang der Kopfzeile 92 CSS-Pixel zusätzlich zum sicheren linken Rand frei. Im Querformat verschiebt die Displayaussparung auch die Taste des Browsers. Bei sichtbarer Seitenleiste bleibt der Platz darüber frei. Auf schmalen Geräten wechselt die Hilfe im Vollbild in die Zeile unter den Tasten.

[deck.mjs](../tests/deck.mjs) prüft den Platz für die Navigation mit einem seitlichen Rand von 59 Pixeln und den Wechsel in die Übersicht. Zum Abgleich mit dem Browser dient ein Fingertipp im Simulator. Die Abstände gelten für die gemessene Standardposition der Browsersteuerung.

## Sprach- und Kameradaten

Der QR-Scanner wertet Kamerabilder im Browser aus. [dictate.js](../src/dictate.js) prüft die Unterstützung für [lokale Spracheingabe](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally) und das deutsche Sprachpaket. Ein Download braucht einen eigenen Klick. Fehlt die lokale Verarbeitung, wird kein Erkenner gestartet. Das Diktat endet beim Schließen, beim Wechsel in den Hintergrund oder nach einer Minute. Das Ergebnis lässt sich korrigieren. Erst **Senden** übergibt den Entwurf an Orca. Ein vom Betriebssystem bereitgestelltes Tastaturdiktat liegt außerhalb dieser Steuerung.

## Grenzen

Die Web-App ist ein unabhängiger Client. Sie kann weder eine private Netzwerkroute einrichten noch die Richtlinien des Browsers für Verbindungen, Kamera, Mikrofon und Vollbild außer Kraft setzen. Für eine entfernte WS-Adresse ist von einer HTTPS-Seite aus gegebenenfalls ein eigener WSS-Zugang oder die lokale HTML-Datei nötig. Private Chatzuordnungen und Textvorlagen bleiben bis zum Trennen im Arbeitsspeicher.

[Auftrag](../PROMPT.md) · [Einrichtung](ANLEITUNG.md) · [Prüfbericht](PRUEFUNG.md)
