// Real keyboard events in the offline demo, including WebKit's full keyboard navigation.
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'
const browser = await launch(kit)
const proof = await makeProof('tasten', browser.version()),
  { data, check } = proof
const ctx = await browser.newContext({
  viewport,
  locale: 'de-DE',
  reducedMotion: 'reduce',
  offline: true
})
const page = await ctx.newPage(),
  drive = attach(page, proof)
const { loc, visible, checkText, cancel, unlocked, eventually, issues, finish } = drive
const press = (key) => page.keyboard.press(key)
const tab = kit === 'webkit' ? 'Alt+Tab' : 'Tab'
let hops = 0
const reach = async (selector, key = 'Enter', limit = 62) => {
  const trail = []
  const target = loc(selector + ':visible').first()
  await target.waitFor({ state: 'visible' })
  if (!(await eventually(() => target.isEnabled(), 3200))) throw Error('Gesperrtes Ziel ' + selector)
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
  )
  for (let i = 0; i < limit; i++) {
    const state = await page.evaluate((selector) => {
      const n = document.activeElement
      const r = n.getBoundingClientRect()
      return {
        match: n.matches(selector),
        item: n.dataset.do || n.id || n.tagName,
        ring: getComputedStyle(n).outlineStyle,
        visible:
          r.width > 0 &&
          r.height > 0 &&
          n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      }
    }, selector)
    trail.push(state.item)
    if (state.match) {
      if (!state.visible || state.ring === 'none') {
        const settled = await eventually(
          () =>
            page.evaluate(() => {
              const n = document.activeElement,
                r = n.getBoundingClientRect()
              const parent = n.closest('.composer:focus-within')
              return (
                n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) &&
                (getComputedStyle(n).outlineStyle !== 'none' ||
                  (parent && getComputedStyle(parent).boxShadow !== 'none'))
              )
            }),
          1500
        )
        if (!settled) throw Error(selector + ' · Fokus ' + JSON.stringify(state))
      }
      check(true, 'Tastaturfokus sichtbar · ' + selector)
      if (key) await press(key)
      return
    }
    hops++
    const backwards = await page.evaluate((selector) => {
      const active = document.activeElement
      const goal = [...document.querySelectorAll(selector)].find((n) => n.getClientRects().length)
      return (
        !!goal &&
        active !== document.body &&
        !!(active.compareDocumentPosition(goal) & Node.DOCUMENT_POSITION_PRECEDING)
      )
    }, selector)
    await press((backwards ? 'Shift+' : '') + tab)
  }
  throw Error(
    selector +
      ' · Ziel aktiv ' +
      (await target.isEnabled()) +
      ' · Fokusfolge ' +
      trail.slice(-15).join(' ')
  )
}
const expectFocus = async (selector, title) => {
  check(
    await eventually(() => page.evaluate((s) => document.activeElement.matches(s), selector), 1800),
    title
  )
}
try {
  await page.goto(url)
  await visible('.hero')
  await reach('main [data-do=pair]')
  await expectFocus('#f-link', 'Fokus im Zugangsfeld')
  await page.keyboard.insertText('Falscher Beispielcode')
  await press('Enter')
  await visible('#feedback')
  await cancel()
  await expectFocus('main [data-do=pair]', 'Zurück zur Verbindung nach Escape')
  await reach('main [data-do=demo]', 'Space')
  await visible('main.deck .keyboard')
  await reach('nav [data-do=view][data-key=overview]')
  await visible('.summary')
  await reach('#bar [data-do=toggle]')
  await cancel()
  await expectFocus(
    '#bar [data-do=toggle]',
    'Eingabe bleibt nach Abbruch gesperrt und Fokus kehrt zurück'
  )
  check(!(await unlocked()), 'Keine Freigabe auf Escape')
  await press('Enter')
  await reach('#dialog-form button[type=submit]')
  await visible('#bar [data-do=toggle].active')
  await reach('nav [data-do=view][data-key=terms]')
  await visible('main.terms:not([aria-busy])')
  await reach('main [data-do=terminal]')
  await checkText('#term-light', 'Live', 'Tastatur öffnet Konsole')
  await reach('[data-do=term-plain]', 'Space')
  await visible('#plain')
  const key = (k) => reach('[data-do=term-key][data-key=' + k + ']')
  const plain = () => loc('#plain').innerText()
  for (const k of ['esc', 'left', 'up', 'down', 'right', 'tab']) {
    const count = ((await plain()).match(/Taste erkannt/g) || []).length
    await key(k)
    check(
      await eventually(
        async () => ((await plain()).match(/Taste erkannt/g) || []).length === count + 1,
        4300
      ),
      'Genau ein Signal · ' + k
    )
    await expectFocus('[data-do=term-key][data-key=' + k + ']', 'Fokusrückkehr nach Sondertaste · ' + k)
  }
  await reach('#command', null)
  await page.keyboard.insertText('echo Testx')
  await reach('[data-do=term-type]')
  await reach('#dialog-form button[type=submit]')
  await checkText('#plain', 'echo Testx', 'Tippen ohne Eingabetaste')
  await key('backspace')
  check(
    await eventually(async () => !(await plain()).includes('echo Testx'), 4300),
    'Rücktaste entfernt den letzten Buchstaben'
  )
  await key('enter')
  await cancel()
  await expectFocus('[data-do=term-key][data-key=enter]', 'Fokus zurück auf Enter nach Abbruch')
  check(!(await plain()).includes('\nTest\n'), 'Enter abgebrochen')
  await key('enter')
  await reach('#dialog-form button[type=submit]')
  await checkText('#plain', '\nTest\n', 'Nur korrigierter Text bestätigt')
  await key('ctrlc')
  await cancel()
  await expectFocus('[data-do=term-key][data-key=ctrlc]', 'Fokus zurück auf Strg+C nach Abbruch')
  check(!(await plain()).includes('^C'), 'Abbruch der Unterbrechung')
  await key('ctrlc')
  await reach('#dialog-form button[type=submit]')
  await checkText('#plain', '^C', 'Unterbrechung bestätigt')
  await reach('[data-do=term-menu]')
  await cancel()
  await expectFocus('[data-do=term-menu]', 'Fokus nach Terminalmenü')
  await reach('[data-do=end-demo]')
  await reach('#dialog-form button[type=submit]')
  await visible('.hero')
  check(!(await loc('#console').count()), 'Demo und zugehörige Einträge geschlossen')
  data.hops = hops
  if (issues.length) console.log(issues.slice(0, 2))
  finish()
  console.log('OK', kit, data.checks.length, hops)
} catch (e) {
  console.log('Schritte', hops)
  await drive.fail(e)
} finally {
  await browser.close()
  await proof.save()
}
