// Real browser profile on a disposable disk, isolated Orca endpoint and repository.
// No personal browser profile or credentials enter this process.
import { chromium, webkit, firefox } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { station, safeError } from './sandbox.mjs'
import { attach, makeProof, url, viewport, kit } from './driver.mjs'

const engine = { chrome: chromium, chromium, webkit, firefox }[kit]
const dir = await mkdtemp('/tmp/ORH-profile-')
const sockets = []
let ctx, page, server, report, drive
const open = async () => {
  ctx = await engine.launchPersistentContext(dir, {
    viewport,
    locale: 'de-DE',
    reducedMotion: 'reduce',
    ...(kit === 'chrome' ? { executablePath: process.env.CHROME } : {})
  })
  page = ctx.pages()[0] || (await ctx.newPage())
  if (!report) report = await makeProof('neustart', ctx.browser().version())
  drive = attach(page, report)
  page.on('websocket', (ws) => sockets.push(new URL(ws.url()).hostname))
  await page.goto(url)
}
const reopen = async () => {
  drive.finish()
  await ctx.close()
  ctx = null
  sockets.length = 0
  await open()
}
try {
  server = await station()
  await open()
  const { data, check } = report
  await drive.pair(server.link, 'Station')
  await drive.view('deck')
  await drive.click('pad-layout')
  await drive.click('cap')
  await drive.loc('button[data-icon=Star]').click()
  await drive.loc('button[data-tone=mint]').click()
  await drive.click('apply-panel')
  await drive.click('save-layout')
  await drive.fill('layoutName', 'Werft')
  await drive.click('apply-panel')
  await drive.visible('main [data-piece=k0][data-tone=mint] .Star')
  await drive.view('overview')
  await drive.pathTo(server.dir)
  await drive.click('update-work')
  await drive.fill('name', 'Anker')
  await drive.fill('text', 'Notiz über den Neustart')
  await drive.submit()
  await drive.checkText('.workspace h1', 'Anker', 'Ausgangsprojekt quittiert')
  await drive.click('tree', drive.main)
  await drive.choose('entry', 'README.md')
  await drive.click('edit-file')
  await drive.loc('#editor').fill('Flüchtiger Testentwurf')
  check(await drive.unlocked(), 'Ausgangszugriff freigeschaltet')
  await reopen()
  await drive.checkText(
    '.device-card',
    'Station',
    'Browser vollständig neu gestartet, Adressbuch erhalten'
  )
  await delay(500)
  check(
    !sockets.length && !(await drive.unlocked()),
    'Keine automatische Verbindung nach Browserneustart'
  )
  await drive.click('choose', drive.main)
  await drive.visible('main.deck .keyboard', 22000)
  await drive.visible('main [data-piece=k0][data-tone=mint] .Star')
  check(
    (await drive.loc('main [data-do=pad-layout]').getAttribute('title')).includes('Werft'),
    'Eigenes Layout und Kappe nach vollständigem Browserneustart wieder aktiv'
  )
  await drive.view('overview')
  await drive.checkText('.summary', 'Anker', 'Wieder verbunden mit altem Geräteschlüssel', 24000)
  check(!(await drive.unlocked()), 'Steuerung nach Browserneustart gesperrt')
  await drive.loc('#bar [data-do=system-info]').click()
  check(
    !(await drive.dlg.locator('[data-do=rescue]').count()),
    'Flüchtiger Entwurf war nicht dauerhaft gespeichert'
  )
  await drive.cancel()
  await drive.allow()
  await server.stop()
  await drive.visible('.offline', 12000)
  check(!(await drive.unlocked()), 'Beim Serverstopp sofort gesperrt')
  await server.start()
  await drive.checkText(
    '.summary',
    'Anker',
    'Automatische Wiederverbindung nach Neustart des Servers',
    46000
  )
  check(!(await drive.unlocked()), 'Wiederverbunden im Lesemodus')
  await drive.choose('workspace', 'Anker')
  await drive.checkText('main', 'Notiz über den Neustart', 'Projekt und Notiz unverändert')
  await drive.click('tree', drive.main)
  await drive.choose('entry', 'README.md')
  await drive.checkText(
    '.source',
    'Vorgabe 2',
    'Ungespeicherter Entwurf hat die Zieldatei nicht geändert'
  )
  check(
    sockets.length >= 2 && sockets.every((s) => s === '127.0.0.1'),
    'Alle Verbindungen nur zum Testprofil'
  )
  await drive.loc('#bar [data-do=system-info]').click()
  await drive.click('forget', drive.dlg)
  await drive.submit()
  await drive.visible('.hero')
  await reopen()
  await drive.visible('.hero')
  check(
    !sockets.length && !(await drive.loc('.device-card').count()),
    'Vergessener Zugang nach weiterem Browserneustart entfernt'
  )
  drive.finish()
  console.log('OK', kit, data.checks.length)
} catch (e) {
  if (drive) await drive.fail(e)
  else {
    console.log(safeError(e))
    process.exitCode = 1
  }
} finally {
  await ctx?.close()
  await server?.close()
  await report?.save()
  if (/^\/tmp\/ORH-profile-[\w-]{6}$/.test(dir))
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
}
