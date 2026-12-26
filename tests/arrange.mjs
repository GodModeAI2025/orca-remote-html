// Edit the bundled keyboard using only the isolated demo and two tabs in one profile.
import { attach, makeProof, launch, url, viewport, kit, root } from './driver.mjs'
import { readFile, mkdir } from 'node:fs/promises'

const browser = await launch(kit)
const report = await makeProof('layouts', browser.version()),
  { check, data } = report
const mobile = viewport.width < 600
const context = await browser.newContext({
  viewport,
  offline: true,
  hasTouch: true,
  locale: 'de-DE',
  colorScheme: mobile ? 'dark' : 'light',
  reducedMotion: 'reduce'
})
const page = await context.newPage()
const drive = attach(page, report)
const { loc, click, visible, checkText, main, field, fill, submit, finish, unlocked } = drive
const edit = '.layout-editor ',
  panel = '.layout-panel'
const key = (id, scope = edit) => loc(scope + '[data-piece="' + id + '"]')
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('orcaRemote.layouts.1')))
const settle = () =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
const snap = async (name) => {
  if (!process.env.SHOTS) return
  await mkdir(process.env.SHOTS, { recursive: true })
  await page.screenshot({
    path: process.env.SHOTS + '/' + kit + '-' + viewport.width + '-' + name + '.png'
  })
}
const drag = async (n, x, y) => {
  const r = await n.boundingBox()
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
  await page.mouse.down()
  await page.mouse.move(r.x + r.width / 2 + x, r.y + r.height / 2 + y, { steps: 5 })
  await page.mouse.up()
}
const demo = async () => {
  await page.goto(url)
  await click('demo', main)
  await visible('.desk.focus')
}
const open = async () => {
  await click('pad-layout')
  await visible('.layout-editor')
  await settle()
}
const save = async (name) => {
  await click('save-layout')
  await fill('layoutName', name)
  await click('apply-panel')
}
const closed = async () => loc('#dialog').waitFor({ state: 'hidden', timeout: 3900 })
const axe = await readFile(root + '/node_modules/axe-core/axe.min.js', 'utf8')
data.audits = []
const audit = async (name) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(axe)
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
    })
    return results.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)])
  })
  data.audits.push({ name, violations })
  check(!violations.length, 'Zugänglichkeit · ' + name)
}
const inspect = async (scope, title) => {
  await settle()
  const issues = await page.locator(scope + ' .key-grid').evaluate((grid) => {
    const problems = [],
      keys = [...grid.querySelectorAll('button')]
    const rc = grid.getBoundingClientRect()
    if (keys.length !== 15) problems.push('Anzahl')
    for (const k of keys) {
      const b = k.getBoundingClientRect()
      const id = k.closest('[data-piece]').dataset.piece
      if (
        b.width < 43.7 ||
        b.height < 43.7 ||
        b.x < rc.x - 1 ||
        b.y < rc.y - 1 ||
        b.right > rc.right + 1 ||
        b.bottom > rc.bottom + 1
      )
        problems.push([id, b.width, b.height, 'Größe oder Rand'])
      if (
        !k
          .closest('[data-piece]')
          .contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
      )
        problems.push([id, 'verdeckt'])
    }
    return problems
  })
  check(!issues.length, title + ' · alle 15 Tasten erreichbar ' + JSON.stringify(issues))
}
let requests = 0
context.on('request', (req) => {
  if (/^https?:/.test(req.url())) requests++
})
page.on('websocket', () => requests++)
try {
  await demo()
  await click('pad-setup')
  await field('key0').selectOption('next')
  await fill('text0', 'Privater Text bleibt im Tab')
  await submit()
  await open()
  await inspect('.layout-editor', 'Editor')
  await audit('Layout')
  await page.setViewportSize({ width: 568, height: 240 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '135%'))
  await inspect('.layout-editor', 'Flaches Fenster mit großer Schrift')
  check(!(await loc('.layout-editor .overlap').count()), 'Automatik ohne Überlappungen')
  await page.evaluate(() => (document.documentElement.style.fontSize = ''))
  await page.setViewportSize(viewport)
  await settle()
  check((await loc('.layout-editor [data-do]').count()) === 0, 'Editor löst keine Fernbefehle aus')
  const first = await key('s0').boundingBox(),
    second = await key('s1').boundingBox()
  await drag(key('s0'), second.x - first.x, second.y - first.y)
  let after = await key('s0').boundingBox()
  check(
    Math.abs(after.x - second.x) < 1.6 && Math.abs(after.y - second.y) < 1.6,
    'Zwei Chats tauschen ihre Position'
  )
  await click('undo-layout')
  check(Math.abs((await key('s0').boundingBox()).x - first.x) < 1, 'Schritt rückgängig')
  await key('k0').tap()
  const p = await key('k0').boundingBox()
  await drag(loc('.size-grip'), -29, -22)
  const small = await key('k0').boundingBox()
  check(
    Math.abs(small.width - (p.width - 29)) < 2 && Math.abs(small.height - (p.height - 22)) < 2,
    'An der Ecke frei in zwei Richtungen skaliert'
  )
  await drag(key('k0'), 13, 11)
  const moved = await key('k0').boundingBox()
  check(
    Math.abs(moved.x - p.x - 13) < 2 && Math.abs(moved.y - p.y - 11) < 2,
    'Frei zwischen Rasterpositionen verschoben'
  )
  await key('k0').press('ArrowLeft')
  await key('k0').press('Shift+ArrowUp')
  const fine = await key('k0').boundingBox()
  check(
    fine.x < moved.x - 0.7 && fine.height < moved.height - 0.7,
    'Pfeile und Umschalt ändern Lage und Größe'
  )
  await click('dimensions')
  await audit('Maße')
  await fill('rect2', '20')
  await click('apply-panel')
  await checkText('.layout-error', '44', 'Kleine Trefferflächen abgefangen')
  await fill('rect2', '44')
  await fill('rect3', '44')
  await click('apply-panel')
  await settle()
  await drag(key('k0'), 5, 5)
  const tiny = await key('k0').boundingBox()
  check(
    Math.abs(tiny.x - fine.x - 5) < 1.6 && Math.abs(tiny.width - 44) < 1,
    'Die Mitte einer 44-Pixel-Taste verschiebt sie, der Griff bleibt an der Ecke'
  )
  await click('undo-layout')
  await click('undo-layout')
  await click('cap')
  check((await loc('.mini-cap').count()) === 32, 'Alle 32 Symbolkappen verfügbar')
  await loc('button[data-tone=mint]').tap()
  await loc('button[data-icon=Brain]').tap()
  await audit('Tastenkappe')
  await snap('Kappen')
  await click('apply-panel')
  await key('s2').tap()
  await click('cap')
  await loc('button[data-icon=Star]').tap()
  await click('apply-panel')
  await inspect('.layout-editor', 'Freie Anordnung')
  await snap('Layout')
  await page.setViewportSize({ width: mobile ? 844 : 390, height: mobile ? 390 : 844 })
  await settle()
  await key('k2').tap()
  await drag(loc('.size-grip'), -16, -14)
  await inspect('.layout-editor', 'Gedreht')
  await page.setViewportSize(viewport)
  await settle()
  check(
    Math.abs((await key('k0').boundingBox()).x - fine.x) < 1,
    'Rückkehr zur ersten Ausrichtung behält den Entwurf'
  )
  await save('Pult')
  await closed()
  const result = await saved(),
    layout = result.items[0]
  check(
    result.active === 'Pult' && layout.hoch && layout.quer && layout.keys[0] === 'next',
    'Beide Ausrichtungen und Befehle gespeichert'
  )
  check(
    !/Vorschau prüfen|Privater Text|Studio Nord|session|orca:|draft|token|slots/i.test(
      JSON.stringify(result)
    ),
    'Weder Chat noch Vorlage noch Verbindung im Layout'
  )
  await inspect('main', 'Nach dem Speichern')
  await demo()
  await inspect('main', 'Nach dem Neuladen')
  check(
    (await key('k0', 'main ').getAttribute('data-tone')) === 'mint' &&
      (await key('k0', 'main ').locator('.Brain').count()) === 1,
    'Tastenkappe nach Neustart'
  )
  check(
    (await key('s2', 'main ').locator('.Star').count()) === 1 &&
      (await key('s2', 'main ').locator('.core').count()) === 1,
    'Chatsymbol und Status bleiben getrennt'
  )
  check(
    (await key('k0', 'main ').getAttribute('data-key')) === 'next' && !(await unlocked()),
    'Befehl wiederhergestellt, Lesemodus bleibt erhalten'
  )
  await key('k0', 'main ').tap()
  await checkText('.selected-chat', 'A2', 'Befehl funktioniert mit neuer Kappe')
  await click('pad-bank')
  await checkText('.bank-disk', 'B', 'Ebene bleibt umschaltbar')
  await checkText('.selected-chat', 'A2', 'Ebenenwechsel lässt das Ziel unverändert')
  await open()
  await drag(key('k2'), -31, 0)
  check((await loc('.layout-editor .overlap').count()) === 2, 'Beide überlappenden Tasten markiert')
  await save('Ungültig')
  await checkText('.layout-error', 'überlappen', 'Überlagerung verhindert Speichern')
  await click('back-panel')
  await page.keyboard.press('Escape')
  await closed()
  check((await saved()).revision === result.revision, 'Abbrechen bewahrt das gespeicherte Layout')
  await open()
  await click('layouts')
  await audit('Profile')
  await click('close-panel')
  await save('Reise')
  await closed()
  check((await saved()).items.length === 2, 'Neuer Name speichert eine zweite Fassung')
  await open()
  await click('layouts')
  await loc('[data-do=load-layout][data-key="1"]').click()
  await closed()
  check((await saved()).active === 'Pult', 'Eigenes Layout aktiviert')
  await open()
  await click('layouts')
  await loc('[data-do=remove-layout][data-key="2"]').click()
  await click('apply-panel')
  await visible('[data-do=load-layout]')
  check(
    (await saved()).items.length === 1 && (await saved()).active === 'Pult',
    'Gezielte Löschung lässt das andere Layout erhalten'
  )
  await click('close-panel')
  const other = await context.newPage()
  await other.goto(url)
  await other.locator('main [data-do=demo]').first().click()
  await other.locator('[data-do=pad-layout]').click()
  await other.locator('[data-do=cap]').click()
  await other.locator('button[data-tone=ink]').click()
  const white = (n) => getComputedStyle(n).color === 'rgb(255, 255, 255)'
  check(await other.locator('.mini-cap').first().evaluate(white), 'Weiße Symbole auf Graphit im Kasten')
  await other.locator('[data-do=apply-panel]').click()
  check(
    await other.locator('.layout-editor [data-piece=k0] .capface').evaluate(white),
    'Helle Beschriftung der Graphitkappe'
  )
  await other.locator('[data-do=save-layout]').click()
  await other.locator('[data-do=apply-panel]').click()
  await other.locator('#dialog').waitFor({ state: 'hidden' })
  await save('Pult')
  await checkText('.layout-error', 'anderen Tab', 'Paralleles Speichern erkennt den fremden Stand')
  await fill('layoutName', 'Kopie')
  await click('apply-panel')
  await closed()
  const now = await saved()
  check(
    now.items[0].caps.k0.tone === 'ink' && now.items[1].caps.k0.tone === 'mint',
    'Kopie erhält beide Änderungen'
  )
  await open()
  await click('save-layout')
  const [backup] = await Promise.all([page.waitForEvent('download'), click('export-layout')])
  const contents = await readFile(await backup.path())
  check(
    !/Vorschau prüfen|Privater Text|Studio Nord|session|orca:|draft|token|slots/i.test(
      contents.toString()
    ),
    'Layoutdatei ohne persönliche Inhalte'
  )
  await click('back-panel')
  await click('layouts')
  await loc('[data-do=load-layout][data-key="0"]').click()
  await closed()
  check(
    (await saved()).active === '' && !(await loc('main .key-grid.placed').count()),
    'Automatisches Raster wieder aktiv'
  )
  await open()
  await click('layouts')
  const file = loc('#layout-file')
  await file.setInputFiles({
    name: 'kaputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}')
  })
  await checkText('.layout-error', 'nicht lesen', 'Fremdes Dateiformat abgewiesen')
  await file.setInputFiles({
    name: backup.suggestedFilename(),
    mimeType: 'application/json',
    buffer: contents
  })
  await visible('.layout-editor [data-piece=k0][data-tone=mint]')
  check(
    (await saved()).active === '' && (await saved()).items.length === 2,
    'Datei öffnet nur eine Vorschau'
  )
  await click('save-layout')
  await click('apply-panel')
  await closed()
  check(
    (await saved()).items.length === 3 && (await saved()).active === 'Kopie (2)',
    'Import überschreibt kein Layout'
  )
  await open()
  await click('save-layout')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('voll', 'QuotaExceededError')
    }
  })
  await click('apply-panel')
  await checkText('.layout-error', 'nicht speichern', 'Speicherfehler bleibt sichtbar')
  await click('temporary-layout')
  await closed()
  check(
    (await saved()).active === 'Kopie (2)',
    'Mit blockiertem Speicher bleibt die letzte Fassung erhalten'
  )
  check(!requests, 'Layoutbearbeitung ohne Netzverkehr')
  if (drive.issues.length) console.log(drive.issues.slice(0, 5))
  finish()
  console.log('OK', kit, data.checks.length)
} catch (error) {
  console.log(JSON.stringify(data.audits.filter((x) => x.violations.length)).slice(0, 420))
  if (process.env.SHOTS) await snap('Problem').catch(() => {})
  await drive.fail(error)
} finally {
  await browser.close()
  await report.save()
}
