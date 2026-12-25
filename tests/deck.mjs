// Real browser input in the offline demo. No microphone, credentials or provider account.
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'

const browser = await launch(kit)
const proof = await makeProof('tastenfeld', browser.version()),
  { check, data } = proof
const ctx = await browser.newContext({
  viewport,
  hasTouch: true,
  locale: 'de-DE',
  reducedMotion: 'reduce',
  offline: true
})
const page = await ctx.newPage(),
  d = attach(page, proof)
const {
  loc,
  visible,
  checkText,
  main,
  click,
  choose,
  submit,
  field,
  fill,
  cancel,
  unlocked,
  allow,
  view,
  finish,
  eventually
} = d
const input = loc('#chat-input'),
  slot = (i) => loc('#seat-' + i + ' button')
const fold = async () => {
  await click('pad-fold')
  await visible('.desk.focus')
}
const drag = async (selector, x, y) => {
  const target = loc(selector)
  const r = await target.boundingBox()
  const a = r.x + r.width / 2,
    b = r.y + r.height / 2
  await page.mouse.move(a, b)
  await page.mouse.down()
  await page.mouse.move(a + x, b + y, { steps: 5 })
  await page.mouse.up()
}
let outside = 0
page.on('request', (req) => {
  if (/^https?:/.test(req.url())) outside++
})
page.on('websocket', () => outside++)
try {
  await page.goto(url)
  await click('demo', main)
  await visible('.desk.focus')
  check(
    !(await unlocked()) && (await loc('.key-grid button:visible').count()) === 15,
    'Alle Tasten sind sofort im Lesemodus sichtbar'
  )
  check((await loc('.slot[aria-pressed=true]').count()) === 1, 'Genau eine Taste aktiv')
  check(
    await loc('.key-grid button').evaluateAll((keys) =>
      keys.every(
        (key) =>
          getComputedStyle(key).touchAction ===
          (key.matches('.encoder,.stick') ? 'none' : 'manipulation')
      )
    ),
    'Schneller zweiter Tipp öffnet den Chat ohne Doppeltipp-Zoom, Rad und Joystick bleiben ziehbar'
  )
  await checkText('.selected-chat', 'Vorschau prüfen', 'Erste offene Frage automatisch ausgewählt')
  if (await loc('.pad-expand').isVisible()) {
    await click('fullscreen')
    check(
      await eventually(() => page.evaluate(() => !!document.fullscreenElement), 2400),
      'Echtes Browser-Vollbild eingeschaltet'
    )
    check(
      await page.evaluate(() => {
        const area = innerWidth > 600 ? 59 : 0
        document.documentElement.style.setProperty('--safeL', area + 'px')
        const nav = document.querySelector('#bar .pad-nav button').getBoundingClientRect()
        const host = document.querySelector('#bar .switch').getBoundingClientRect()
        const tools = document.querySelector('#bar .tools').getBoundingClientRect()
        const corner = matchMedia('(any-pointer: coarse)').matches
        document.documentElement.style.removeProperty('--safeL')
        return (
          nav.left >= area + (corner ? 88 : 0) &&
          nav.right <= host.left &&
          host.width >= 44 &&
          host.right <= tools.left &&
          tools.right <= innerWidth
        )
      }),
      'Übersicht, Rechner und Werkzeuge lassen die Schließen-Taste des Touch-Browsers frei'
    )
    await view('overview')
    check(
      await page.evaluate(() => {
        const host = document.querySelector('#bar .switch').getBoundingClientRect()
        return !!document.fullscreenElement && host.width >= 44 && host.height <= 64
      }),
      'Die Übersicht bleibt im Vollbild und zeigt den Rechner ohne Umbruch in Einzelbuchstaben'
    )
    await view('deck')
    await click('fullscreen')
    check(
      await eventually(() => page.evaluate(() => !document.fullscreenElement), 2400),
      'Vollbild verlassen'
    )
  }
  await slot(4).tap()
  await checkText('.selected-chat', 'Texte kürzen', 'Finger wählt A5')
  await slot(4).focus()
  await page.keyboard.press('1')
  await checkText('.selected-chat', 'Vorschau prüfen', 'Tastatur wählt A1')
  await click('pad-command')
  await checkText('#sheet', 'Fehlersuche', 'Vorlagen öffnen')
  await cancel()
  await drag('.stick', 36, 2)
  await visible('#chat-input')
  check(
    (await input.inputValue()).includes('lokalen Tests') && !(await unlocked()),
    'Joystick rechts fügt im Lesemodus nur einen Entwurf ein'
  )
  await input.press('End')
  await input.press('4')
  check((await input.inputValue()).endsWith('4'), 'Ziffer im Eingabefeld wechselt den Chat nicht')
  const draft = await input.inputValue()
  await fold()
  await slot(1).tap()
  await click('pad-show')
  check((await input.inputValue()) === '', 'Kein fremder Entwurf im Nachbarchat')
  await fold()
  await click('pad-command', main)
  await cancel()
  await choose('pad-command', 'Erlauben')
  await checkText('#dialog-title', 'Steuerung erlauben', 'Befehlstaste prüft Schreibrecht')
  await cancel()
  check(!(await unlocked()), 'Schreibrecht verworfen')
  await allow()
  await choose('pad-command', 'Erlauben')
  await checkText('#sheet', 'Diesmal erlauben', 'Freigabe öffnet erst die konkrete Entscheidung')
  await cancel()
  await choose('pad-command', 'Ablehnen')
  await checkText('#sheet', 'Diesmal ablehnen', 'Ablehnen benötigt ebenfalls Bestätigung')
  await submit()
  check(
    await eventually(async () => await slot(1).evaluate((b) => b.classList.contains('done'))),
    'Erledigte Rückfrage aktualisiert das Licht'
  )
  await slot(0).tap()
  await click('pad-show')
  check((await input.inputValue()) === draft, 'Eigener Entwurf nach Rückkehr erhalten')
  await fold()
  await drag('.encoder', 0, -28)
  await checkText('#dial-label', 'Hoch', 'Drehrad per Ziehen eine Stufe weiter')
  await loc('.encoder').press('ArrowDown')
  await checkText('#dial-label', 'Mittel', 'Drehrad per Tastatur zurück')
  await loc('.encoder').press('ArrowRight')
  await click('pad-show')
  await click('chat-send')
  await checkText('#timeline', 'Gewählte Stufe · high', 'Explizit gesendet mit der gewählten Stufe')
  check((await input.inputValue()) === '', 'Nach Bestätigung ist der Entwurf leer')
  await checkText('#dial-label', 'Denkstufe', 'Manuelle Wahl nach dem Senden aufgehoben')
  await fold()
  await click('pad-bank')
  await checkText('.selected-chat', 'B1', 'Ebene B')
  await slot(2).tap()
  await fill('query', 'Wetterkarte')
  await submit()
  await checkText('.selected-chat', 'Wetterkarte', 'Sitzung gezielt auf B3 gelegt')
  await click('pad-bank')
  await checkText('.selected-chat', 'C1', 'Ebene C')
  await click('pad-bank')
  check(await slot(3).evaluate((b) => b.classList.contains('free')), 'A4 ist nach dem Verschieben frei')
  await click('pad-bank')
  await slot(2).tap()
  await choose('pad-command', 'Stopp')
  await cancel()
  await choose('pad-command', 'Stopp')
  await submit()
  await click('pad-show')
  await checkText('#timeline', 'Durchlauf in der Demo gestoppt', 'Stopp erst nach zweiter Bestätigung')
  await fold()
  await click('pad-setup')
  await field('key0').selectOption('stop')
  await submit()
  await checkText('#feedback', 'andere Aktion', 'Doppelte Tastenbelegung abgewiesen')
  await field('key0').selectOption('next')
  await fill('name0', 'Kurze Info')
  await fill('text0', '<b>Nur Text</b>')
  await submit()
  await checkText('.function-key', 'Weiter', 'Frei zugewiesener Befehl')
  await visible('.stick:enabled')
  await loc('.stick').press('ArrowUp')
  await visible('#chat-input')
  check((await input.inputValue()) === '<b>Nur Text</b>', 'Eigene Vorlage bleibt Text')
  await fold()
  await click('pad-setup')
  await click('pad-defaults')
  await submit()
  await checkText('.function-key', 'Vorlagen', 'Standard wiederhergestellt')

  await page.evaluate(() => {
    window.testVoice = { starts: 0, ends: 0, installs: 0, network: 0 }
    const fake = class {
      start() {
        window.testVoice.network++
      }
    }
    for (const name of ['SpeechRecognition', 'webkitSpeechRecognition'])
      Object.defineProperty(window, name, { value: fake, configurable: true })
  })
  await click('pad-mic')
  await checkText('#mic-state', 'Kein lokales Diktat', 'Kein automatischer Wechsel zu Online-Sprache')
  await fill('dictation', 'Zweiter Satz')
  await submit()
  check((await input.inputValue()).endsWith('\nZweiter Satz'), 'Texteingabe als Ersatz für Diktat')
  await fold()
  await page.evaluate(() => {
    const metrics = window.testVoice
    class Local {
      static async available(opts) {
        return opts.processLocally && opts.langs[0] === 'de-DE'
          ? metrics.installs
            ? 'available'
            : 'downloadable'
          : 'unavailable'
      }
      static async install(opts) {
        if (opts.processLocally) metrics.installs++
        return true
      }
      get processLocally() {
        return this.local
      }
      set processLocally(v) {
        this.local = v
      }
      start() {
        if (this.local && this.lang === 'de-DE') metrics.starts++
        else metrics.network++
      }
      stop() {
        metrics.ends++
        this.onresult({ results: [[{ transcript: 'Lokaler Test' }]] })
        setTimeout(() => this.onend(), 10)
      }
      abort() {
        metrics.aborted = true
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Local, configurable: true })
  })
  await click('pad-mic')
  await visible('[data-do=install-mic]')
  check(await page.evaluate(() => !window.testVoice.installs), 'Kein ungefragter Sprachdownload')
  await click('install-mic')
  await loc('[data-do=hold-mic]').press('Space')
  check(
    await eventually(async () => (await field('dictation').inputValue()) === 'Lokaler Test'),
    'Synthetisches lokales Diktat mit Halten und Loslassen'
  )
  await fill('dictation', 'Geprüfter Text')
  await submit()
  await visible('#chat-input')
  check((await input.inputValue()).endsWith('Geprüfter Text'), 'Geprüftes Diktat nur im Entwurf')
  await fold()
  await click('pad-mic')
  await click('switch-mic')
  await cancel()
  const voice = await page.evaluate(() => window.testVoice)
  check(
    voice.starts === 2 &&
      voice.installs === 1 &&
      voice.ends === 1 &&
      voice.aborted &&
      voice.network === 0,
    'Diktat beim Abbruch freigegeben, kein Online-Erkenner'
  )
  await click('devices')
  await choose('choose', 'Werkstatt', d.dlg)
  await visible('.desk.focus')
  check(
    !(await unlocked()) && (await loc('.slot.free').count()) === 5,
    'Belegung und Schreibfreigabe nach Rechnerwechsel getrennt'
  )
  await view('overview')
  await click('end-demo')
  await submit()
  await visible('.hero')
  check(!outside, 'Kein Netzverkehr in der Tasten-Demo')
  finish()
  console.log('OK', kit, data.checks.length)
} catch (err) {
  await d.fail(err)
} finally {
  await browser.close()
  await proof.save()
}
