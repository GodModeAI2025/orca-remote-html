// Real browser actions on the bundled HTML, with the clearly labelled offline demo.
import { readFile, mkdir } from 'node:fs/promises'
import { attach, makeProof, launch, url, viewport, kit, root } from './driver.mjs'
const browser = await launch(kit)
const result = await makeProof('bedienung', browser.version()),
  { data, check } = result
const narrow = viewport.width <= 860
const ctx = await browser.newContext({
  viewport,
  hasTouch: narrow,
  reducedMotion: 'reduce',
  locale: 'de-DE',
  colorScheme: process.env.DARK === '1' ? 'dark' : 'light'
})
const page = await ctx.newPage()
const drive = attach(page, result)
const {
  loc,
  dlg,
  main,
  act,
  click,
  row,
  choose,
  submit,
  field,
  fill,
  visible,
  checkText,
  eventually,
  cancel,
  view,
  allow,
  unlocked,
  issues,
  finish
} = drive
const outside = []
page.on('request', (req) => {
  if (/^https?:/.test(req.url())) outside.push('http')
})
page.on('websocket', () => outside.push('ws'))
await ctx.setOffline(true)
const snap = async (name) => {
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
  )
  const { width, body, overflow } = await page.evaluate(() => {
    const parts = [
      document.querySelector('#main'),
      document.querySelector('#bar'),
      document.querySelector('#narrow-actions'),
      document.querySelector('#sheet')
    ].filter((el) => el.clientWidth)
    return {
      width: innerWidth,
      body: document.documentElement.scrollWidth,
      overflow: parts.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.id)
    }
  })
  check(
    body <= width + 1 && !overflow.length,
    'Kein Seitenüberlauf · ' + name + (overflow.length ? ' ' + overflow.join(' ') : '')
  )
  if (process.env.SHOTS) {
    if (!(await dlg.isVisible())) await loc('#toast:empty').waitFor({ state: 'attached' })
    await mkdir(process.env.SHOTS, { recursive: true })
    await page.screenshot({
      path: process.env.SHOTS + '/' + kit + '-' + viewport.width + '-' + name + '.png'
    })
  }
}
const axe = await readFile(root + '/node_modules/axe-core/axe.min.js', 'utf8')
data.accessibility = []
data.colorScheme = process.env.DARK === '1' ? 'dark' : 'light'
const audit = async (name) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(axe)
  const audit = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
    })
    return {
      passed: result.passes.length,
      incomplete: result.incomplete.map((x) => x.id),
      violations: result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        count: v.nodes.length,
        target: v.nodes.slice(0, 4).map((n) => n.target.join(',').replace(/[0-9a-f]{6}-.*/g, 'id'))
      }))
    }
  })
  data.accessibility.push({ name, ...audit })
  if (audit.violations.length) console.log(name, JSON.stringify(audit.violations).slice(0, 315))
}
try {
  await page.goto(url)
  await snap('Start')
  await audit('Start')
  const repo = loc('#bar .github')
  check(
    (await repo.getAttribute('href')) === 'https://github.com/GodModeAI2025/orca-remote-html' &&
      (await repo.getAttribute('rel')) === 'noopener noreferrer',
    'GitHub-Ziel des Projekts, ohne Referer'
  )
  await click('diagnostics', loc('#bar'))
  await checkText('#sheet', 'WebSocket', 'Lokaler Browsercheck')
  await snap('Browser')
  await audit('Browserprüfung')
  await cancel()
  if (await act('help', loc('#bar')).count()) await click('help', loc('#bar'))
  await checkText('#sheet', 'Verbindung', 'Verbindungshilfe verfügbar')
  await loc('#sheet details summary').nth(1).click()
  await checkText('#sheet details[open]', 'WSS', 'WSS-Hinweis sichtbar')
  await cancel()
  await click('privacy', main)
  await checkText('#sheet', 'Quellen', 'Datenschutz und Lizenzen')
  check((await loc('#sheet details').count()) === 12, 'Alle 12 Lizenztexte lokal')
  await loc('#sheet summary').first().click()
  await checkText('#sheet details[open] pre', 'Lovecast', 'Orca-Lizenz einsehbar')
  await cancel()
  await click('pair', main)
  await fill('link', 'orca://pair?code=kaputt')
  await submit()
  await checkText('#feedback', 'kein vollständiger', 'Ungültiger Zugangslink blockiert')
  await snap('Abweisung')
  await audit('Koppeln')
  await cancel()
  check(!(await loc('#f-link').count()), 'Zugangsfeld nach Schließen aus dem Dokument entfernt')
  await click('demo', main)
  await visible('main.deck .desk.focus .stick:enabled')
  await visible('.desk.focus #dial-label strong')
  await snap('Tasten')
  await audit('Tasten')
  await click('pad-show')
  await visible('main.deck #requests button')
  await snap('TastenChat')
  await audit('Tasten und Chat')
  await view('overview')
  await checkText('.summary', 'Studio Nord', 'Offline-Demo gestartet')
  await snap('Uebersicht')
  await audit('Übersicht')
  await view('work')
  await loc('#search').fill('qwerty404')
  await checkText('#rows', 'Keine Treffer', 'Suche ohne falsche Treffer')
  await click('reset-search')
  await loc('#filter').selectOption('pinned')
  check((await main.locator('[data-do=workspace]').count()) === 1, 'Nur angeheftetes Projekt angezeigt')
  await choose('workspace', 'Gezeiten')
  await snap('Projekt')
  await audit('Arbeitsbereich')
  await click('update-work')
  await cancel()
  check(!(await unlocked()), 'Steuerung nicht ohne Bestätigung freigegeben')
  await allow()
  await click('update-work')
  await fill('name', 'Fjord')
  await fill('text', 'Einwurf <img src="./fehlt">')
  await submit()
  await checkText('main', 'Einwurf', 'Projektmetadaten geändert')
  check((await main.locator('img').count()) === 0, 'Fremdtext ist kein HTML')
  await click('pin')
  await visible('[data-do=pin][aria-label=Anheften]')
  await click('git', main)
  await choose('show-diff', 'README.md')
  await checkText('#difference', 'Demo funktioniert', 'Zeilenvergleich')
  await snap('Git')
  await audit('Git')
  await click('close-diff')
  check(!(await loc('#difference .diff').count()), 'Diff geschlossen')
  await click('tree', main)
  await choose('entry', 'docs')
  await choose('entry', 'Plan.md')
  await click('edit-file')
  await loc('#editor').fill('Text im Entwurf\n')
  await audit('Datei')
  await click('file-back')
  await choose('entry', 'Plan.md')
  await checkText('main', 'Entwurf öffnen', 'Entwurf bei Navigation behalten')
  await click('edit-file')
  await click('save-file')
  await cancel()
  check(
    (await loc('#editor').inputValue()) === 'Text im Entwurf\n',
    'Datei nach Abbruch weiter editierbar'
  )
  await click('save-file')
  await submit()
  await checkText('.source', 'Text im Entwurf', 'Text gespeichert')
  await view('agents')
  await snap('Chats')
  await audit('Chatliste')
  await choose('chat', 'Vorschau prüfen')
  await checkText('#requests', 'Welche Ansicht', 'Offene Rückfrage')
  await snap('Rueckfrage')
  await audit('Chat')
  await choose('answer', 'Eigene Antwort')
  await fill('response', 'Erst die kleine Karte.')
  await submit()
  await checkText('#timeline', 'Erst die kleine Karte.', 'Freie Antwort im richtigen Chat')
  await loc('#chat-input').fill('Nur ein Test <b>mit Text</b>')
  await click('chat-send')
  await checkText('#timeline', '<b>mit Text</b>', 'Nachricht als Text aufgenommen')
  await click('chat-info')
  await checkText('#sheet', 'Fjord', 'Zugeordnetes Projekt in Details')
  await cancel()
  await click('chat-back')
  await choose('chat', 'Farben der Legende')
  await choose('answer', 'Einmal erlauben')
  await cancel()
  await choose('answer', 'Einmal ablehnen')
  await submit()
  await checkText('#timeline', 'Diesmal ablehnen', 'Einmalige Entscheidung, Abbruch bleibt ohne Wirkung')
  await view('agents')
  await click('launch', main)
  await field('workspace').selectOption({ index: 1 })
  await fill('text', 'Prüfauftrag')
  await submit()
  await checkText('#feedback', 'Bestätige', 'Start ohne Bestätigung blockiert')
  await field('confirm').check()
  await submit()
  await checkText('#timeline', 'Beispielauftrag', 'Angelegter Chat')
  await click('stop-turn')
  await submit()
  await checkText('#timeline', 'gestoppt', 'Nur die bezeichnete Antwort gestoppt')
  await view('terms')
  await click('new-terminal')
  await field('workspace').selectOption({ index: 1 })
  await fill('title', 'Neue Konsole')
  await submit()
  await checkText('#term-light', 'Live', 'Konsolenansicht')
  await snap('Terminal')
  await audit('Terminal')
  // axe leaves symbol-only glyphs for manual review. Check the actual role/name,
  // visible character, and the foreground/background of these five opaque buttons.
  data.symbols = []
  for (const [k, glyph, meaning] of [
    ['left', '←', 'Pfeil links'],
    ['up', '↑', 'Pfeil nach oben'],
    ['down', '↓', 'Pfeil nach unten'],
    ['right', '→', 'Pfeil rechts'],
    ['backspace', '⌫', 'Rücktaste']
  ]) {
    const name = glyph + ' · ' + meaning
    const button = page.getByRole('button', { name, exact: true })
    const specimen = await button.evaluate((b) => {
      const text = b.querySelector('span')
      const fg = getComputedStyle(text).color
      const bg = getComputedStyle(b).backgroundColor
      function luminance(rgb) {
        if (!/^rgb\(\d+, \d+, \d+\)$/.test(rgb)) throw Error('Expected opaque sRGB')
        const [red, green, blue] = rgb
          .match(/\d+/g)
          .map(Number)
          .map((n) => {
            const c = n / 255
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
          })
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue
      }
      const a = luminance(fg),
        z = luminance(bg)
      const ratio = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05)
      return {
        text: text.innerText,
        key: b.dataset.key,
        fg,
        bg,
        ratio,
        opaque: getComputedStyle(b).opacity === '1' && getComputedStyle(b).backgroundImage === 'none'
      }
    })
    data.symbols.push({ name, ...specimen })
    check(
      specimen.text === glyph &&
        specimen.key === k &&
        specimen.opaque &&
        specimen.ratio >= 4.5 &&
        (await button.isVisible()) &&
        (await button.isEnabled()),
      'Terminalsymbol mit Name und Kontrast · ' + meaning
    )
  }
  await click('term-plain')
  await loc('#command').fill('echo Terminaltest')
  await click('term-run')
  await cancel()
  await click('term-run')
  await submit()
  check(
    await eventually(async () => {
      const text = await loc('#plain').textContent()
      return text.includes('echo Terminaltest') && text.match(/Terminaltest/g)?.length === 2
    }, 4400),
    'Bestätigte Eingabe im gewählten Terminal'
  )
  await click('term-resume')
  await checkText('#term-light', 'Live', 'Terminal neu verbunden')
  await click('term-wide')
  await click('term-wide')
  await click('term-menu')
  await click('term-title', dlg)
  await fill('title', 'Neu benannt')
  await submit()
  await checkText('#console', 'Neu benannt', 'Konsole umbenannt')
  await click('term-menu')
  await click('term-kill', dlg)
  await submit()
  await visible('main.terms')
  check(!(await row('terminal', 'Neu benannt').count()), 'Neue Konsole geschlossen')
  await view('bots')
  await choose('bot', 'Atlas')
  await choose('job', 'Handyansicht')
  await checkText('#sheet', 'Vorschau', 'Aufgabendetail')
  await cancel()
  await choose('job', 'Beispieltext')
  await checkText(
    '#sheet',
    'Welche Überschrift',
    'Auf dem Rechner offene Bot-Frage mit aktueller Zuordnung'
  )
  await audit('Bot-Aufgabe')
  await submit()
  await field('choice').selectOption({ label: 'Am Ufer' })
  check((await field('response').inputValue()) === 'Am Ufer', 'Antwortvorschlag noch bearbeitbar')
  await cancel()
  await choose('job', 'Beispieltext')
  await submit()
  check((await field('response').inputValue()) === 'Am Ufer', 'Entwurf nach Abbruch auf derselben Frage')
  await fill('response', 'Am Ufer im Frühling')
  await submit()
  await checkText('#feedback', 'Empfänger', 'Aktive Bestätigung für die Bot-Antwort')
  await field('confirm').check()
  await submit()
  await checkText(
    '#bot-content [data-do=job][data-key="1"]',
    'In Arbeit',
    'Aktualisierter Status der beantworteten Aufgabe'
  )
  await choose('job', 'Beispieltext')
  await checkText('#sheet', 'Am Ufer im Frühling', 'Bestätigte Antwort nur an zugehöriger Aufgabe')
  check(
    !(await dlg.locator('button[type=submit]').count()),
    'Geschlossene Rückfrage nicht erneut beantwortbar'
  )
  await cancel()
  await choose('bot-chat', 'Sortierung')
  await checkText('#timeline', 'Aufnahmen', 'Zugehöriger Bot-Chat')
  await click('devices')
  await snap('Rechnerwechsel')
  await audit('Rechnerwechsel')
  await choose('choose', 'Werkstatt', dlg)
  await visible('main.deck .keyboard')
  await view('overview')
  await checkText('.summary', 'Notenbuch', 'Zweiter Rechner hat eigenes Projekt')
  check(!(await unlocked()), 'Steuerung nach Wechsel gesperrt')
  await click('devices')
  await choose('choose', 'Studio Nord', dlg)
  await checkText('#timeline', 'Aufnahmen', 'Zum letzten Chat zurückgekehrt')
  check(!(await unlocked()), 'Keine alte Eingabefreigabe wiederhergestellt')
  await click('end-demo')
  await submit()
  await visible('.hero')
  check(!outside.length, 'Keine Netzanforderungen im gesamten Offline-Demolauf')
  check(
    !(await page.evaluate(() => localStorage.getItem('orcaRemote.devices.1'))),
    'Keine Demo-Rechner gespeichert'
  )
  if (issues.length) console.log(issues.slice(0, 2))
  finish()
  check(
    data.accessibility.every((x) => !x.violations.length),
    'Automatisierte Barrierefreiheitsprüfung der ausgewählten Ansichten'
  )
  console.log('OK', kit, data.checks.length)
} catch (err) {
  await drive.fail(err)
} finally {
  await result.save()
  await browser.close()
}
