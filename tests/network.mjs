// Real browser and real Orca hosts, reachable only on 127.0.0.1. The DNS name and TLS certificate are fixtures.
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { station, safeError } from './sandbox.mjs'
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'
import { loopback } from './loopback.mjs'

const tls = kit === 'chromium' || kit === 'chrome'
let first, second, wire, browser, proof, driver
async function records(page) {
  return page.evaluate(async () => {
    const keys = await new Promise((resolve, reject) => {
      const open = indexedDB.open('orca-web-device-keys', 1)
      open.onsuccess = () => {
        const db = open.result,
          tr = db.transaction('keys'),
          r = tr.objectStore('keys').getAll()
        r.onsuccess = () => {
          db.close()
          resolve(r.result)
        }
        r.onerror = () => reject(new Error('Read failed'))
      }
      open.onerror = () => reject(new Error('DB unavailable'))
    })
    const list = JSON.parse(localStorage.getItem('orcaRemote.devices.1') || '[]')
    return {
      keyCount: keys.length,
      metadata: list.map((x) => x.name),
      protected:
        list.length > 0 &&
        list.every((x) =>
          keys.some(
            (k) =>
              k.id === x.publicKeyB64 + '|orca-remote-html:' + x.id &&
              k.state === 'active' &&
              k.privateKey instanceof CryptoKey &&
              k.privateKey.type === 'private' &&
              !k.privateKey.extractable &&
              !('deviceToken' in k)
          )
        )
    }
  })
}
try {
  wire = await loopback(tls)
  browser = await launch(kit, wire.flags)
  proof = await makeProof(process.env.FROM_FILE ? 'netz-datei' : 'netz', browser.version())
  const { data, check } = proof
  const ctx = await browser.newContext({
    viewport,
    acceptDownloads: true,
    hasTouch: viewport.width < 600
  })
  const page = await ctx.newPage()
  driver = attach(page, proof)
  const {
    loc,
    dlg,
    main,
    click,
    choose,
    submit,
    fill,
    visible,
    checkText,
    eventually,
    view,
    allow,
    pair,
    pathTo,
    unlocked,
    issues,
    finish
  } = driver
  const traffic = new Set()
  page.on('websocket', (ws) => {
    traffic.add(new URL(ws.url()).host)
  })
  first = await station({ advertise: wire.addr })
  second = await station({ alias: 'Leuchtturm' })
  wire.connect(first)
  const src = process.env.FROM_FILE ? url : wire.origin
  await page.goto(src)
  await pair(first.link, 'Nord')
  check(
    wire.hits > 0 && traffic.has(new URL(wire.addr).host),
    tls
      ? 'WSS an lokal abgebildeten .ts.net-Testnamen mit eigenem TLS-Zertifikat'
      : 'Echte WebSocket-Verbindung über lokale Teststrecke'
  )
  const persisted = await records(page)
  check(
    persisted.keyCount === 1 && persisted.metadata.join() === 'Nord' && persisted.protected,
    'Genau ein nicht exportierbarer Geräteschlüssel in IndexedDB'
  )
  await pathTo(first.dir)
  await click('new-terminal')
  await fill('title', 'Übertragung')
  await submit()
  await checkText('#term-light', 'Live', 'Erster Rechner hat ein echtes Terminal', 22000)
  const target = first.dir + '/anzahl.txt'
  await loc('#command').fill("printf 'einmal\\n' >> anzahl.txt")
  await click('term-run')
  await checkText('#sheet', 'Nord', 'Ausführung nennt den ersten Rechner')
  // A delayed reply is discarded once the write is observed on the isolated disk.
  wire.delay(950)
  await submit()
  check(
    await eventually(async () => (await readFile(target, 'utf8').catch(() => '')) === 'einmal\n', 17000),
    'Wirkung vor der Antwort beobachtet'
  )
  wire.cut()
  await checkText(
    '#urgent',
    'Bestätigung',
    'Bei verlorener Empfangsbestätigung warnt die Seite vor Wiederholung',
    11000
  )
  await visible('.offline', 6500)
  check(
    !(await loc('#command').count()) && !(await unlocked()),
    'Keine Steuerung bei abgerissener Verbindung'
  )
  await delay(1450)
  wire.resume()
  await checkText('#term-light', 'Live', 'Erneuter Stream auf dem ersten Rechner', 36000)
  check(!(await unlocked()), 'Steuerung nach Wiederverbindung gesperrt')
  await delay(750)
  check(
    (await readFile(target, 'utf8')) === 'einmal\n',
    'Keine Wiederholung nach Verbindungsabbruch und Rückkehr'
  )
  await click('dismiss')
  await click('term-menu')
  await click('term-kill', dlg)
  if (!(await unlocked())) await submit()
  await submit()
  await visible('main.workspace [data-do=tree]')
  check(
    !(await loc('main [data-do=terminal]').count()),
    'Testterminal geschlossen und zum Arbeitsbereich zurückgekehrt'
  )
  await view('work')
  await choose('workspace', 'Kiesel')
  await click('tree', main)
  await choose('entry', 'README.md')
  await click('edit-file')
  await loc('#editor').fill('Entwurf Nord\n')
  await click('save-file')
  await visible('#dialog[open]')
  wire.cut()
  await visible('.offline')
  check(!(await dlg.isVisible()), 'Offener Speicherdialog bei Verbindungsverlust geschlossen')
  await click('rescue', main)
  await checkText(
    '#sheet',
    'README.md',
    'Entwurf beim Verbindungsabbruch der richtigen Datei zugeordnet'
  )
  const save = page.waitForEvent('download', { timeout: 9500 })
  await submit()
  const download = await save
  check(download.suggestedFilename() === 'Orca-Entwurf-01.txt', 'Download als lokale Textdatei')
  check(
    (await readFile(await download.path(), 'utf8')) === 'Entwurf Nord\r\n',
    'Während der Unterbrechung gesicherter Entwurf mit CRLF unverändert'
  )
  await download.delete()
  wire.resume()
  await checkText(
    'main',
    'Entwurf öffnen',
    'Entwurf im selben Tab nach Wiederverbindung erhalten',
    33000
  )
  check(!(await unlocked()), 'Keine veraltete Freigabe nach Dialogabbruch')
  await allow()
  await click('edit-file')
  check(
    (await loc('#editor').inputValue()) === 'Entwurf Nord\n',
    'Wortlaut des Entwurfs bleibt erhalten'
  )
  check(
    (await readFile(first.dir + '/README.md', 'utf8')).endsWith('Vorgabe 2\r\n'),
    'Abbruch vor dem Speichern hat keine Dateiwirkung'
  )
  await pair(second.link, 'Süd', false)
  check(!(await unlocked()), 'Zweiter Rechner startet gesperrt')
  await loc('#bar [data-do=system-info]').click()
  check(
    !(await dlg.locator('[data-do=rescue]').count()),
    'Entwurf des ersten Rechners nicht unter zweitem Gerät zugänglich'
  )
  await page.keyboard.press('Escape')
  await pathTo(second.dir)
  await checkText('main', 'Leuchtturm', 'Zweiter Rechner zeigt ein eigenes Projekt')
  check(!(await main.innerText()).includes('Kiesel'), 'Kein fremdes Projekt in der Auswahl')
  const records2 = await records(page)
  check(
    records2.keyCount === 1 && records2.metadata.join() === 'Nord' && records2.protected,
    'Temporäres Gerät hinterlässt keinen weiteren Geräteschlüssel'
  )
  await click('tree', main)
  await choose('entry', 'README.md')
  await click('edit-file')
  await loc('#editor').fill('Nur Süd\n')
  await click('save-file')
  await checkText('#sheet', 'Süd', 'Bestätigung nennt das richtige Ziel')
  await submit()
  await checkText('.source', 'Nur Süd', 'Speicherwirkung auf dem zweiten Rechner')
  check(
    (await readFile(second.dir + '/README.md', 'utf8')) === 'Nur Süd\r\n' &&
      (await readFile(first.dir + '/README.md', 'utf8')).endsWith('Vorgabe 2\r\n'),
    'Kein Überschreiben des ersten Rechners bei gleichnamiger Datei'
  )
  await click('devices')
  await choose('choose', 'Nord', dlg)
  await checkText('main', 'Entwurf öffnen', 'Zum ursprünglichen Entwurf zurückgekehrt')
  check(!(await unlocked()), 'Nach Wechsel zum ersten Rechner erneut gesperrt')
  await allow()
  await click('edit-file')
  check(
    (await loc('#editor').inputValue()) === 'Entwurf Nord\n',
    'Entwürfe bleiben pro Rechner getrennt'
  )
  const tab = await ctx.newPage(),
    other = attach(tab, proof)
  await tab.goto(src)
  await other.visible('.device-card')
  check(
    (await other.loc('main .device-card').count()) === 1 &&
      !(await other.main.innerText()).includes('Süd'),
    'Neuer Tab kennt nur das gemerkte Gerät'
  )
  await other.click('choose', other.main)
  await other.visible('main.deck .keyboard', 22000)
  await other.view('overview')
  await other.visible('main.overview .summary', 22000)
  check(!(await other.unlocked()), 'Eigenständiger Lesemodus im zweiten Tab')
  await other.loc('#bar [data-do=system-info]').click()
  await other.click('rename', other.dlg)
  await other.fill('name', 'Nordlicht')
  await other.submit()
  await page.bringToFront()
  await checkText('#bar', 'Nordlicht', 'Geänderter Gerätename im ersten Tab')
  check(!(await unlocked()), 'Keine Freigabe unter geändertem Namen')
  await tab.bringToFront()
  await other.loc('#bar [data-do=system-info]').click()
  await other.click('forget', other.dlg)
  await other.submit()
  await other.visible('.hero')
  await page.bringToFront()
  check(
    await eventually(
      async () =>
        (await loc('main .device-card').count()) === 1 && !(await main.innerText()).includes('Nordlicht')
    ),
    'Entfernung des Schlüssels beendet die Verbindung auch im anderen Tab'
  )
  const empty = await records(page)
  check(
    !empty.keyCount && !empty.metadata.length,
    'Keine eigenen Schlüssel oder Gerätedaten nach Entfernen'
  )
  await page.reload()
  await visible('.hero')
  check(!(await loc('.device-card').count()), 'Temporärer Zugang endet beim Neuladen')
  check(
    traffic.size === 2 && traffic.has('127.0.0.1:' + second.port),
    'Verbindungen nur zu den beiden Testprofilen'
  )
  if (issues.length) console.log(issues.slice(0, 2))
  other.finish()
  finish()
  console.log('OK', kit, data.checks.length)
} catch (err) {
  if (driver) await driver.fail(err)
  else {
    console.log(safeError(err))
    process.exitCode = 1
  }
} finally {
  await browser?.close()
  await wire?.close()
  await Promise.all([first?.close(), second?.close()])
  await proof?.save()
}
