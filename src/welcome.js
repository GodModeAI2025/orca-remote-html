import { keypad, legend } from './pad.js'
import { e, $, need } from './support.js'
import { QRSession, qrControls, cameraAvailable } from './qr.js'
import { ic, tag, btn, sheet, tick, input, hint, outside, repo } from './ui.js'
import {
  originOK,
  privateProxy,
  address,
  identity,
  parseAccess,
  proposeName,
  newRecord,
  checkAlias,
  checkConnection,
  MAX_INPUT
} from './pairing.js'

const guide = 'https://orca.dev/docs/remote-servers'
const originHelp = 'https://tailscale.com/kb/1081/magicdns'
export function instructions() {
  return `<ol class="steps">
 <li><span>1</span><div><h3>Tailscale verbinden</h3><p>Beide Geräte brauchen Zugriff auf dasselbe Tailnet. Lass Orca auf dem Zielrechner geöffnet.</p></div></li>
 <li><span>2</span><div><h3>Zugang erstellen</h3><p>Zeige in Orca unter „Mobile“ den QR-Code für die Tailscale-Adresse an. Alternativ erstelle unter „Remote Orca Servers“ einen Link für „Another device“.</p></div></li>
 <li><span>3</span><div><h3>Rechner koppeln</h3><p>Scanne den Code mit dieser Seite oder füge den Link ein. Prüfe die Zieladresse. Nach dem Verbinden startest du im Lesemodus.</p></div></li>
 </ol>`
}
export function welcome() {
  return `<div class="welcome">
    <section class="hero">
      <div class="copy">
       <div class="connection-note"><i></i> Nicht verbunden</div>
       <h1>Orca Remote</h1>
       <p>Lege deine Chats auf sechs Tasten. Sieh, wer gerade arbeitet oder auf deine Antwort wartet.</p>
       <div class="connect-actions">
          ${btn('pair', 'Rechner verbinden', 'Link2', 'primary large')}
          ${btn('scan', 'QR-Code scannen', 'ScanQrCode', 'quiet large')}
       </div>
       <div class="tail-info">${ic('ShieldCheck', 18)}<span>Beide Geräte brauchen Zugriff auf dein Tailnet. Du startest im Lesemodus.</span></div>
      </div>
      <div class="preview">
       <div class="try-demo">
        <span class="hardware" aria-hidden="true">${keypad()}</span>
        <button class="try-link" type="button" data-do="demo">${ic('CirclePlay', 18)}Demo ausprobieren ${ic('ArrowUpRight', 15)}</button>
       </div>
       ${legend()}
      </div>
    </section>
    <div class="welcome-footer"><span class="line">${ic('Network', 17)} Tailscale</span>
     <div class="buttons">${btn('help', 'Verbindungshilfe', 'CircleHelp', 'text')}${btn('privacy', 'Datenschutz & Lizenzen', null, 'text')}</div></div>
  </div>`
}
export function help() {
  return sheet({
    title: 'Orca über Tailscale',
    body:
      instructions() +
      `
 <details open><summary>Welcher Link funktioniert?</summary>
 <p>Verwende in „This computer“ den Serverzugang für ein anderes Gerät. Bei einer bestehenden Freigabe findest du ihn unter „Manage“. Wähle unter „Address“ die Tailscale-Adresse und kopiere den mit „Create link“ erzeugten Zugangslink. Jede neue Kopplung braucht einen frischen Link.</p>
 <p>Für einen QR-Code öffne „Mobile“ in Orca. Wähle eine direkte Tailscale-Adresse. Hier funktionieren direkte Mobile- und Serverzugänge der Version 2 sowie die zugehörigen Weblinks. Orca Relay wird nicht verwendet. Behandle Code und Bild wie ein Passwort.</p></details>
 <details><summary>Keine Verbindung?</summary>
 <p>Starte Tailscale auf beiden Geräten. Prüfe, ob die Zieladresse im Link stimmt, die Freigabe noch läuft und dein Tailnet den gewählten Port zulässt. Erlaube im Browser bei Bedarf den lokalen Netzwerkzugriff für diese Seite.</p>
 <p>Eine Seite über HTTPS kann eine ungesicherte WebSocket-Adresse im Tailnet blockieren. Öffne die HTML-Datei lokal auf deinem Rechner oder nutze einen von dir eingerichteten WSS-Zugang. Deaktiviere keine Sicherheitseinstellungen. Eine öffentliche Freigabe ist nicht erforderlich.</p>
 <p>Geeignet sind 100.64.0.0 bis 100.127.255.255, Tailscale-IPv6 und vollständige Gerätenamen mit der Endung .ts.net. Für einen Test am selben Rechner geht auch localhost. Der Browser kann die tatsächliche Tailnet-Mitgliedschaft nicht erkennen.</p></details>
 <details><summary>Wie kopple ich mit einem QR-Code?</summary>
 <p>Rufe Orca Remote auf dem zweiten Gerät auf und wähle „QR-Code scannen“. Erlaube die Kamera für diesen Scan. Du kannst im Verbindungsdialog auch ein QR-Bild öffnen, hineinziehen oder einen Screenshot einfügen.</p>
 <p>Zeigt Orca nur einen Link, öffne auf dem Zielrechner diese Seite, wähle „Rechner verbinden“, füge den Link ein und wähle „QR-Code zeigen“. Vermeide beim Anzeigen jede Bildschirmfreigabe. Der Code verschwindet nach 90 Sekunden. Die Gültigkeit regelt Orca.</p></details>
 <details><summary>Wie beende ich den Zugriff?</summary><p>„Trennen“ schließt diese Verbindung. „Vergessen“ löscht die lokale Kopplung. Widerrufe den Gerätezugang zusätzlich auf dem Rechner in Orca unter „Remote Orca Servers“ in der Verwaltung der aktiven Zugänge.</p></details>
 <details><summary>Was lässt sich steuern?</summary>
 <p>Nach dem Verbinden kannst du Projekte, Git-Änderungen, Chats, Bot-Aufgaben und Terminals einsehen. Aktiviere die Steuerung für die aktuelle Verbindung, um Nachrichten zu senden, eine Eingabe zu beantworten, Arbeitsbereiche zu verwalten, Textdateien zu bearbeiten und Terminalbefehle abzusetzen.</p>
 <p>Welche Funktionen zur Verfügung stehen, hängt von der Orca-Version, den installierten Agenten und den Rechten auf dem Rechner ab. Der Browsertransport stammt aus Orca 1.4.316. Er überträgt keinen kompletten Desktop.</p></details>
 <div class="buttons">${outside(guide, 'Orca-Anleitung')}${outside(originHelp, 'MagicDNS')}</div>`
  })
}
export function privacy() {
  return sheet({
    title: 'Datenschutz & Lizenzen',
    body: `
 <p>Orca Remote ist ein unabhängiger Client. Diese HTML-Datei lädt weder Bibliotheken noch Schriften nach. Sie sendet keine Nutzungsstatistiken. Externe Links öffnen sich erst auf Wunsch.</p>
 <h3>QR-Code</h3><p>Die Kamera startet erst auf Wunsch und ohne Ton. Die App wertet Bilder im Browser aus und beendet den Zugriff nach einem Treffer, beim Schließen, beim Wechsel in den Hintergrund oder nach 90 Sekunden. Sie speichert weder Kamerabilder noch QR-Codes. Lösche eigene Screenshots und Zwischenablagen nach Gebrauch.</p>
 <h3>Tasten und Diktat</h3><p>Gespeicherte Layouts enthalten den Namen, die Anordnung, die Kappen und fünf Befehle. Sie bleiben in diesem Browser, auch nach dem Trennen. Eine Layoutdatei ist lesbarer Klartext. Verwende keine privaten Angaben im Namen. Chatzuordnungen, Vorlagen und Entwürfe bleiben im offenen Tab beim gewählten Rechner. Für Diktat nutzt die Seite nur die lokale Spracherkennung des Browsers mit installiertem deutschem Sprachpaket. Erst „Senden“ übergibt den Entwurf an Orca.</p>
 <h3>Zugriff</h3><p>Beim Verbinden stellt der Browser eine direkte WebSocket-Verbindung zum bestätigten Ziel her. Orcas Client authentifiziert den Server mit dem im Link enthaltenen öffentlichen Schlüssel. Prüfe die Herkunft des Links. Die Adresse allein beweist keine Mitgliedschaft im Tailnet.</p>
 <p>Der Serverzugang kann weitreichende Rechte einschließlich Shell-Zugriff erteilen. Der Lesemodus verhindert Fehleingaben in dieser Oberfläche. Berechtigungen kontrollierst du auf dem Zielrechner und im Tailnet.</p>
 <h3>Lokale Daten</h3><p>Im Sitzungsmodus bleibt die Kopplung nur im Arbeitsspeicher. Auf GitHub Pages sowie bei Mobile-Codes gilt die Kopplung nur für die Sitzung. „Gerät merken“ speichert bei einem Serverlink in der lokalen Datei oder auf einem eigenen Ursprung Name, Adresse, öffentlichen Schlüssel, Zuordnungsdaten und einen nicht exportierbaren privaten Geräteschlüssel im Browser. Orca kann sich die bereits verwendete Protokollversion für einen öffentlichen Schlüssel merken. Nutze das nur mit einem eigenen, vertrauenswürdigen Profil.</p>
 <p>Der Browser hält Entwürfe im offenen Tab. Unter „Rechner verwalten“ kannst du einzelne Entwürfe als Textdatei auf deinem Gerät sichern. Trennen, Neuladen und 15 Minuten Inaktivität beenden die Sitzung. Dauerhaft gemerkte Rechner kannst du im selben Browser wieder verbinden. Auf dem Zielsystem bleiben Sitzungen, Nachrichten, Shell-Verlauf und gespeicherte Dateien nach den dort geltenden Regeln erhalten.</p>
 <p>Agenten können externe Dienste verwenden. Teile keine Zugangsdaten in Chats. Die Demo sendet keine Nachrichten. Diese Seite stellt keine WebMCP-Werkzeuge zur Fernsteuerung bereit.</p>
 <h3>Quellen & Lizenzen</h3>${$('#legal').innerHTML}`
  })
}
export async function diagnostics(probe) {
  const ok = typeof WebSocket === 'function' && !!globalThis.crypto?.getRandomValues && originOK()
  const capable = await probe
  const canSave = capable.persistent && !location.hostname.endsWith('.github.io')
  const rows = [
    [
      'Seitenadresse',
      originOK(),
      location.protocol === 'file:'
        ? 'Lokale Datei'
        : location.protocol === 'https:'
          ? 'HTTPS'
          : originOK()
            ? 'Lokaler Test'
            : 'Lokale Datei oder HTTPS nötig'
    ],
    ['WebSocket', typeof WebSocket === 'function', 'Verbindung zu Orca'],
    ['Zufallsquelle', !!globalThis.crypto?.getRandomValues, 'Sitzungsschlüssel'],
    [
      'QR-Kamera',
      cameraAvailable(),
      cameraAvailable()
        ? 'Schnittstelle verfügbar. Zugriff erst beim Scan.'
        : 'Bild öffnen oder Link einfügen.'
    ],
    ['Lokaler Speicher', capable.local && capable.db, 'Geräteliste und Schlüsselspeicher'],
    [
      'Geräteschlüssel',
      canSave,
      canSave ? 'Speichern und Signieren geprüft' : 'Nur Verbindung für diese Sitzung'
    ]
  ]
  return sheet({
    title: 'Browser prüfen',
    body:
      hint(
        ok
          ? 'Die Grundfunktionen für eine Verbindung sind vorhanden.'
          : 'Nutze eine lokale Kopie und einen aktuellen Browser.',
        ok ? 'good' : 'warn'
      ) +
      `<div class="checks">${rows.map(([t, state, d]) => `<div class="row wide-row">${ic(state ? 'CircleCheck' : 'TriangleAlert')}<span class="row-content"><strong>${e(t)}</strong><small>${e(d)}</small></span>${tag(state ? 'Verfügbar' : 'Eingeschränkt', state ? 'good' : 'warn')}</div>`).join('')}</div>
 <p>Dieser Test läuft lokal. Er liest keine Netzwerkgeräte aus. Ob ein bestimmter Rechner erreichbar ist und Orca antwortet, zeigt erst der Verbindungsversuch.</p>`
  })
}
async function chooseEndpoint(offer) {
  const original = address(offer.endpoint)
  try {
    return checkConnection(offer.endpoint)
  } catch (err) {
    if (err.code !== 'mixed') throw err
  }
  return sheet({
    title: 'Sicherer Zugang',
    save: 'Ziel prüfen',
    body:
      hint(
        'Diese HTTPS-Seite braucht WSS für ein entferntes Ziel. Der Code enthält eine WS-Adresse.',
        'warn'
      ) +
      `<p>Freigegebenes Ziel<br><code dir="ltr">${e(original.display)}</code></p>` +
      '<p>Öffne die lokale HTML-Datei im Browser und scanne den Code dort erneut. Oder verwende unten die bereits eingerichtete WSS-Adresse desselben Orca-Rechners.</p>' +
      outside(
        repo + '/releases/latest/download/Orca-Remote.html',
        'HTML-Datei laden',
        'quiet',
        'ExternalLink'
      ) +
      input(
        'secure',
        'Eigener WSS-Zugang im Tailnet',
        '',
        'type="url" autocapitalize="off" spellcheck="false" maxlength="512" placeholder="wss://rechner.team.ts.net"'
      ) +
      '<small>Nur verwenden, wenn du zum Beispiel Tailscale Serve für genau diesen Rechner eingerichtet hast. Der Schlüssel aus der Einladung bleibt verbindlich.</small>',
    submit: ({ secure }) => privateProxy(secure, original.url)
  })
}

export async function pairing(probe, peers, scan = false) {
  let qr
  const result = await sheet({
    title: 'Rechner verbinden',
    save: 'Ziel prüfen',
    body: `
 ${qrControls()}
 <div id="qr-display" hidden>
   <canvas role="img" aria-label="Geheimer Zugangscode für das zweite Gerät"></canvas>
   <strong dir="ltr" id="qr-target"></strong>
   <p>Auf dem zweiten Gerät in Orca Remote „QR-Code scannen“ wählen.</p>
   <button id="qr-hide" class="quiet" type="button">Code ausblenden</button>
 </div>
 <div id="qr-text">
 <label class="field"><span>Orca-Zugangslink</span><input id="f-link" name="link" type="password" maxlength="${MAX_INPUT}" autocomplete="new-password" spellcheck="false" autocorrect="off" autocapitalize="off" placeholder="orca://pair… oder Weblink" ${scan || matchMedia('(pointer:coarse)').matches ? '' : 'autofocus'}></label>
 <button id="qr-show" class="text" type="button">${ic('QrCode')}<span>QR-Code zeigen</span></button>
 ${hint('Code und Link gewähren Zugriff. Verwende nur eine vertrauenswürdige Einladung. Zeige den Code nie in einer Bildschirmfreigabe.')}
 <details><summary>Wo finde ich den Code oder Link?</summary>${instructions()}</details></div>`,
    opened: (form) => {
      qr = QRSession(form, scan)
    },
    submit: ({ link }, form) => {
      const raw = qr.take(link)
      if (raw === null) return false
      let offer
      try {
        offer = parseAccess(raw)
      } catch (err) {
        form.elements.link.select()
        throw err
      }
      const records = peers()
      need(
        !records.some((x) => x.publicKeyB64 === offer.publicKeyB64),
        'Für diesen Server gibt es bereits einen Eintrag. Verbinde ihn über die Rechnerliste oder vergiss ihn vor einer neuen Kopplung.'
      )
      return { offer, name: proposeName(offer, records) }
    }
  }).finally(() => qr?.close())
  if (!result) return
  const { offer, name } = result
  let accepted = false
  try {
    const target = await chooseEndpoint(offer)
    if (!target) return
    const original = address(offer.endpoint)
    offer.endpoint = target.url
    const [finger, cap] = await Promise.all([identity(offer.publicKeyB64), probe])
    const mobile = offer.scope === 'mobile'
    const remember = cap.persistent && !mobile && !location.hostname.endsWith('.github.io')
    const choice = await sheet({
      title: 'Ziel bestätigen',
      save: 'Verbinden',
      body:
        `<div class="peer-card">${ic('Laptop', 24)}<div><div class="eyebrow">${e(target.type)} · ${target.tls ? 'WSS' : 'WS'}</div><strong dir="ltr">${e(target.display)}</strong></div></div>` +
        (original.url !== target.url
          ? `<p>Ursprüngliches Ziel <code dir="ltr">${e(original.display)}</code>. Bestätige nur, wenn beide Adressen zu deinem Rechner gehören.</p>`
          : '') +
        (mobile
          ? hint('Orca Mobile · nur für diese Sitzung. Der Rechner bestimmt die Mobilrechte.')
          : '') +
        input(
          'name',
          'Name für diesen Rechner',
          name,
          (matchMedia('(pointer:coarse)').matches ? '' : 'autofocus ') +
            'autocorrect="off" maxlength="48"'
        ) +
        `<div class="finger"><b>${e(finger.label)}</b><code>${e(finger.text)}</code></div>` +
        (remember
          ? tick('save', 'Gerät in diesem Browser merken') +
            `<small>Nur auf einem eigenen Gerät. Dein Browser speichert dafür einen Geräteschlüssel.</small>`
          : mobile
            ? ''
            : '<small>Auf dieser Seite gilt der Zugang nur für diese Sitzung.</small>') +
        hint('Prüfe Adresse und Herkunft der Einladung. Du startest im Lesemodus.'),
      submit: (f) => {
        const known = peers()
        need(
          !known.some((x) => x.publicKeyB64 === offer.publicKeyB64),
          'Dieser Rechner ist bereits vorhanden.'
        )
        return {
          record: newRecord(offer, checkAlias(f.name, known)),
          offer,
          mode: f.save && remember ? 'remember' : 'session',
          capability: cap
        }
      }
    })
    accepted = !!choice
    return choice
  } finally {
    if (!accepted) offer.deviceToken = ''
  }
}
