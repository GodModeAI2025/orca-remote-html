// Real, short-lived Orca offers. System networking, credentials and devices stay untouched.
import { station, safeError, expectedVersion } from './sandbox.mjs'
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'
import { loopback } from './loopback.mjs'
import { mobileCode, picture, noSecret } from './qr-support.mjs'

let browser, report, d, host, wire
const chrome = ['chrome', 'chromium'].includes(kit)
try {
  wire = await loopback(chrome)
  browser = await launch(kit, wire.flags)
  report = await makeProof('qr-live', browser.version())
  const { check } = report
  const page = await browser.newPage({ viewport, hasTouch: true, locale: 'de-DE' })
  d = attach(page, report)
  const { loc, main, click, visible, checkText, cancel, fill, submit, unlocked, finish } = d
  let traffic = []
  report.data.channels = {}
  page.on('websocket', (ws) => traffic.push(new URL(ws.url()).host))
  const open = () => click('pair', main)
  const upload = (file) => loc('#qr-file').setInputFiles(file)
  const verify = async (link, label, expected) => {
    await visible('#f-name')
    check(traffic.length === 0, 'Noch keine Verbindung in der Vorschau · ' + label)
    check(
      await noSecret(page, link),
      'Einladung nicht in URL, Markup, Eingaben oder Webspeicher · ' + label
    )
    await fill('name', label)
    await submit()
    await visible('main.deck .keyboard', 22000)
    await d.view('overview')
    await visible('main.overview .summary', 22000)
    // Orca authorizes the new device on one socket and reopens for the actual session.
    report.data.channels[label] = {
      connections: traffic.length,
      unexpected: traffic.filter((h) => h !== expected).length
    }
    check(
      traffic.length > 0 && traffic.every((h) => h === expected),
      'Genau ein bestätigtes Ziel · ' + label
    )
    await checkText(
      'main.overview .eyebrow',
      'Orca ' + version,
      'Status der wirklichen Orca-Laufzeit · ' + label
    )
    check(!(await unlocked()), 'Start im Lesemodus · ' + label)
    check(await noSecret(page, link), 'Einladung nach Verbindung nicht im Webspeicher · ' + label)
    if (label === 'Mobil') {
      await d.pathTo(host.dir)
      await checkText('.workspace', 'Kiesel', 'Nach QR-Mobilfreigabe temporäres Projekt geöffnet')
      await click('git', main)
      await d.choose('show-diff', 'README.md')
      await checkText('#difference', 'Vorgabe 2', 'Richtige Änderung nach der mobilen Kopplung gelesen')
      await click('toggle')
      check(!(await unlocked()), 'Nach der Projektprobe wieder im Lesemodus')
    }
    await loc('#bar [data-do=system-info]').click()
    await checkText(
      '#sheet',
      label === 'Server' ? 'Orca-Server' : 'Orca Mobile',
      'Richtige Freigabe am Gerät · ' + label
    )
    await click('disconnect', loc('#dialog'))
    await submit()
    await visible('.hero')
    check(!(await loc('.device-card').count()), 'Einmaliger Zugang nach dem Trennen entfernt · ' + label)
    traffic = []
  }
  host = await station()
  const version = expectedVersion(host)
  await page.goto(url)
  await open()
  await fill('link', host.link)
  await loc('#qr-show').click()
  await visible('#qr-display canvas')
  // Rendered canvas is consumed only in memory. No pictures of an actual offer are saved.
  const buffer = Buffer.from(
    await loc('#qr-display canvas').evaluate((c) => c.toDataURL('image/png').split(',')[1]),
    'base64'
  )
  await cancel()
  check(traffic.length === 0, 'Das Anzeigen sendet keine Daten')
  await open()
  await upload({ name: 'Bild.png', mimeType: 'image/png', buffer })
  buffer.fill(0)
  await verify(host.link, 'Server', '127.0.0.1:' + host.port)
  const mobile = mobileCode(host, chrome ? '100.64.10.17' : '127.0.0.1')
  wire.connect(host)
  await page.goto(wire.origin)
  await open()
  const file = await picture(page, mobile)
  await upload(file)
  file.buffer.fill(0)
  if (chrome) {
    await checkText('#sheet', '100.64.10.17', 'Ursprüngliches WS-Ziel auf einer HTTPS-Seite sichtbar')
    await fill('secure', wire.addr)
    await submit()
    await checkText('#sheet', 'station.qa.ts.net', 'Bestätigung nennt das eigene TLS-Ziel')
    await checkText('#sheet', '100.64.10.17', 'Ursprünglicher Eintrag bleibt in der Bestätigung lesbar')
  }
  await checkText('#sheet', 'Orca Mobile', 'Direkte Mobile-Einladung nach Scan erkannt')
  check(!(await loc('#sheet [name=save]').count()), 'Mobile-Freigabe nur für die Sitzung')
  await verify(mobile, 'Mobil', chrome ? new URL(wire.addr).host : '127.0.0.1:' + host.port)
  if (chrome)
    check(
      wire.hits === report.data.channels.Mobil.connections,
      'Alle mobilen Kanäle am isolierten TLS-Ziel angekommen'
    )
  finish()
  console.log('OK', kit, report.data.checks.length)
} catch (err) {
  if (d) await d.fail(err)
  else {
    console.log(safeError(err))
    process.exitCode = 1
  }
} finally {
  await browser?.close()
  await wire?.close()
  await host?.close()
  await report?.save()
}
