// An isolated, offline storage profile with invalid metadata and unrelated object keys.
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'
const browser = await launch(kit)
const report = await makeProof('speicher', browser.version()),
  { check, data } = report
const ctx = await browser.newContext({ viewport, offline: true, reducedMotion: 'reduce' })
const page = await ctx.newPage()
const drive = attach(page, report)
const { loc, main, click, checkText, submit, visible, allow, cancel, unlocked, issues, finish } = drive
let connections = 0
page.on('websocket', () => connections++)
const dbprobe = (seed) =>
  page.evaluate(async (seed) => {
    const db = await new Promise((ok, fail) => {
      const req = indexedDB.open('orca-web-device-keys', 1)
      req.onsuccess = () => ok(req.result)
      req.onerror = () => fail(req.error)
      req.onupgradeneeded = () => req.result.createObjectStore('keys', { keyPath: 'id' })
    })
    const prefix = btoa('0'.repeat(32))
    const id = '00000000-0000-0000-0000-000000000001'
    const own = prefix + '|orca-remote-html:' + id
    const other = prefix + '|com.example:' + id
    const lookalike = prefix + '|orca-remote-html:other:' + id
    const rows = await new Promise((ok, fail) => {
      const tx = db.transaction('keys', seed ? 'readwrite' : 'readonly')
      const s = tx.objectStore('keys')
      if (seed) for (const id of [own, other, lookalike]) s.put({ id })
      const get = s.getAllKeys()
      tx.onabort = () => fail(tx.error)
      tx.oncomplete = () => ok(get.result)
    })
    db.close()
    if (seed) {
      localStorage.setItem('orcaRemote.devices.1', '[not-json')
      localStorage.setItem('unrelated', 'anderer Wert')
    }
    return {
      own: rows.includes(own),
      other: rows.includes(other) && rows.includes(lookalike),
      untouched: localStorage.getItem('unrelated') === 'anderer Wert',
      list: localStorage.getItem('orcaRemote.devices.1')
    }
  }, seed)
try {
  await page.clock.install()
  await page.goto(url + '?fremd=1#pairing=fake')
  await visible('main .hero')
  check(!connections, 'Keine Verbindung über ungeprüfte URL-Parameter')
  check(
    !new URL(page.url()).search && !new URL(page.url()).hash,
    'Unaufgeforderte URL-Parameter entfernt'
  )
  await click('diagnostics')
  await checkText('#sheet', 'Signieren geprüft', 'Gerätespeicher verfügbar')
  await cancel()
  const seeded = await dbprobe(true)
  check(seeded.own && seeded.other && seeded.untouched, 'Unabhängige Testdaten vorbereitet')
  await page.reload()
  await checkText('#notice', 'nicht lesen', 'Unlesbare Liste gemeldet')
  await click('repair-list')
  await cancel()
  const afterCancel = await dbprobe(false)
  check(
    afterCancel.own && afterCancel.other && afterCancel.untouched && afterCancel.list === seeded.list,
    'Abbruch lässt alle Daten unverändert'
  )
  await click('repair-list')
  await submit()
  await checkText('#toast', 'zurückgesetzt', 'Rückmeldung nach Zurücksetzen')
  const after = await dbprobe(false)
  check(!after.own && after.list === null, 'Nur eigener Testschlüssel und unlesbare Liste entfernt')
  check(after.other && after.untouched, 'Fremde Schlüssel und andere Einstellungen unverändert')
  await page.reload()
  await visible('main .hero')
  check(!(await loc('#notice').innerText()), 'Geräteliste startet wieder ohne Hinweis')
  await click('demo', main)
  await visible('main.deck .keyboard')
  await allow()
  await page.clock.fastForward(14 * 60000)
  await checkText('#soon', 'Sitzung endet', 'Hinweis eine Minute vor Ende')
  await click('extend')
  await page.clock.fastForward(2 * 60000)
  check(await unlocked(), 'Verlängerte Verbindung bleibt aktiv')
  await page.clock.fastForward(13 * 60000 + 3000)
  await visible('main .hero')
  await checkText('#toast', '15 Minuten', 'Trennung nach 15 Minuten ohne Eingabe')
  check(!(await loc('[data-do=choose]').count()), 'Flüchtige Geräte nach Ablauf entfernt')
  check(!connections, 'Keine Verbindung im gesamten Test')
  if (issues.length) console.log(issues.slice(0, 2))
  finish()
  console.log('OK', kit, data.checks.length)
} catch (e) {
  await drive.fail(e)
} finally {
  await browser.close()
  await report.save()
}
