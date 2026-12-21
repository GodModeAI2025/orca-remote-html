// File UI and local image decoding, including cancellation of late camera permission.
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'
import { fakeCode, picture, noSecret, pixels, videoFixture } from './qr-support.mjs'
import { safeError } from './sandbox.mjs'
import { setTimeout as delay } from 'node:timers/promises'

let browser, report, d, fixture
try {
  if (['chrome', 'chromium'].includes(kit)) fixture = await videoFixture()
  browser = await launch(kit, fixture ? { args: fixture.args } : {})
  report = await makeProof('qr', browser.version())
  const { check } = report
  const page = await browser.newPage({
    viewport,
    hasTouch: viewport.width < 600,
    colorScheme: viewport.width === 320 ? 'dark' : 'light'
  })
  d = attach(page, report)
  const { loc, main, click, visible, checkText, cancel, fill, finish } = d
  let connections = 0,
    external = 0
  page.on('websocket', () => connections++)
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) external++
  })
  const code = fakeCode()
  await page.addInitScript((bits) => {
    const f = (window.probe = { mode: 'block', releases: 0, opened: 0, audio: false })
    const media = {
      getUserMedia: async (opts) => {
        f.opened++
        f.audio ||= opts.audio !== false
        if (f.mode === 'block') throw new DOMException('Denied', 'NotAllowedError')
        if (f.mode === 'delay') {
          await new Promise((resolve) => {
            f.done = resolve
          })
          return {
            getTracks: () => [
              {
                stop() {
                  f.releases++
                }
              }
            ]
          }
        }
        const c = (f.canvas = document.createElement('canvas'))
        c.width = c.height = bits.length * 5
        const x = c.getContext('2d')
        function draw() {
          x.fillStyle = 'white'
          x.fillRect(0, 0, c.width, c.height)
          if (f.mode === 'blank') return
          x.fillStyle = 'black'
          bits.forEach((row, y) =>
            row.forEach((b, i) => {
              if (b) x.fillRect(i * 5, y * 5, 5, 5)
            })
          )
        }
        const stream = c.captureStream(12)
        draw()
        f.draw = setInterval(draw, 90)
        f.track = stream.getVideoTracks()[0]
        return stream
      }
    }
    Object.defineProperty(navigator, 'mediaDevices', { value: media, configurable: true })
  }, pixels(code))
  await page.goto(url)
  const open = () => click('pair', main)
  const scan = () => click('scan', main)
  const upload = (file) => loc('#qr-file').setInputFiles(file)
  const mode = (s) =>
    page.evaluate((s) => {
      window.probe.mode = s
    }, s)
  const control = async (sel) => {
    const dims = await loc(sel).evaluate((el) => {
      const r = el.getBoundingClientRect()
      return (
        r.height >= 43.5 &&
        r.width >= 43.5 &&
        r.left >= 0 &&
        r.right <= innerWidth + 0.25 &&
        el.scrollWidth <= el.clientWidth + 1
      )
    })
    check(dims, 'Bedienfläche vollständig und mindestens 44 Pixel · ' + sel)
  }
  await open()
  for (const selector of ['#qr-camera', '#qr-upload', '#qr-show']) await control(selector)
  check(
    await page.evaluate(() => window.probe.opened === 0),
    'Keine Kamera beim Start oder Öffnen des Verbindungsdialogs'
  )
  await fill('link', code)
  await loc('#qr-show').click()
  await visible('#qr-display canvas')
  await checkText('#qr-target', 'station.qa.ts.net', 'Gerät beim Zeigen des QR-Codes erkennbar')
  check(
    await noSecret(page, code),
    'Beim Zeigen ausschließlich Bildpunkte, kein Link in URL, Markup oder Formular'
  )
  const png = await loc('#qr-display canvas').screenshot()
  await loc('#qr-hide').click()
  check(
    await loc('#qr-display canvas').evaluate((c) => c.width === 0 && c.height === 0),
    'Code nach Ausblenden gelöscht'
  )
  await upload({ name: 'Bild.png', mimeType: 'image/png', buffer: png })
  await visible('#f-name')
  await checkText(
    '#sheet',
    'station.qa.ts.net',
    'Angezeigten QR-Code aus dem echten Browserbild wieder eingelesen'
  )
  check(await noSecret(page, code), 'Nach der Erkennung kein Link im Ziel, Formular oder Webspeicher')
  await cancel()
  await open()
  await upload({ name: 'kein-bild.png', mimeType: 'image/png', buffer: Buffer.from('<svg></svg>') })
  await checkText('#feedback', 'PNG', 'Unpassender Dateiinhalt erkannt')
  await upload(await picture(page, 'https://example.invalid/'))
  await checkText('#feedback', 'keinen passenden', 'Fremden Code verworfen')
  await upload(await picture(page, fakeCode({ endpoint: 'ws://example.invalid' })))
  await checkText('#feedback', 'Tailscale', 'Ungeeignetes Netzwerk schon beim Scan gesperrt')
  await upload(await picture(page, fakeCode({ scope: 'mobile', pairedDeviceId: undefined })))
  await checkText('#feedback', 'Mobile', 'Unvollständige Mobilfreigabe gesperrt')
  await upload(await picture(page, code, { sideways: true, inset: true }))
  await checkText('#sheet', 'station.qa.ts.net', 'Kleiner gedrehter Code im vollständigen Screenshot')
  await cancel()
  for (const type of ['paste', 'drop']) {
    await open()
    const sample = await picture(page, code, { pitch: 4 })
    await loc('#f-link').evaluate(
      (el, { b64, type }) => {
        const file = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'Bild.png', {
          type: 'image/png'
        })
        const transfer = new DataTransfer()
        transfer.items.add(file)
        const event = new Event(type, { bubbles: true, cancelable: true })
        Object.defineProperty(event, type === 'paste' ? 'clipboardData' : 'dataTransfer', {
          value: transfer
        })
        el.dispatchEvent(event)
      },
      { b64: sample.buffer.toString('base64'), type }
    )
    await checkText('#sheet', 'station.qa.ts.net', 'QR-Bild über simuliertes Browserereignis ' + type)
    await cancel()
  }
  await scan()
  await checkText('#feedback', 'nicht erlaubt', 'Verweigerte Kamera mit Bildalternative')
  await mode('delay')
  await loc('#qr-camera').click()
  await visible('#qr-view')
  await cancel()
  await page.evaluate(() => window.probe.done())
  check(
    await page.evaluate(() => window.probe.releases === 1),
    'Spät erteilte Kamerafreigabe nach Abbruch beendet'
  )
  check(!(await loc('#dialog').isVisible()), 'Kein verspäteter Dialog')
  if (await page.evaluate(() => typeof document.createElement('canvas').captureStream === 'function')) {
    const stopped = async (label) => {
      await page.waitForFunction(() => window.probe.track?.readyState === 'ended', null, {
        timeout: 3500
      })
      check(
        await page.evaluate(() => {
          clearInterval(window.probe.draw)
          return !document.querySelector('#qr-view video')?.srcObject
        }),
        label
      )
    }
    await mode('blank')
    await scan()
    await checkText('#qr-note', 'ganzen', 'Kameravorschau mit synthetischer Leerspur')
    await loc('#qr-camera').click()
    await stopped('Kamera aus beendet die Spur')
    await loc('#qr-camera').click()
    await checkText('#qr-note', 'ganzen', 'Kamera erneut gestartet')
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
    })
    await stopped('Hintergrundereignis beendet die Kamera')
    await cancel()
    await mode('success')
    await scan()
    await checkText(
      '#sheet',
      'station.qa.ts.net',
      'Synthetische Videospur durch Kamera- und QR-Pipeline erkannt'
    )
    await stopped('Treffer beendet die Kamera')
    await cancel()
  }
  await delay(260)
  check(await page.evaluate(() => !window.probe.audio), 'Kamera immer ohne Ton angefragt')
  check(connections === 0 && external === 0, 'Kein Ziel vor Bestätigung kontaktiert, kein Upload')
  if (fixture) {
    const fresh = await browser.newPage({ viewport, offline: true })
    const camera = attach(fresh, report)
    let opened = 0
    fresh.on('websocket', () => opened++)
    await fresh.goto(url)
    await camera.click('scan', camera.main)
    await camera.checkText(
      '#sheet',
      'Orca Mobile',
      'Virtuelle Chromium-Kamera erkennt den QR-Code ohne API-Ersatz'
    )
    await camera.checkText('#sheet', 'station.qa.ts.net', 'Virtuelle Kamera liefert das erwartete Ziel')
    await camera.cancel()
    check(!opened, 'Virtuelle Kamera ohne Verbindungsversuch vor Bestätigung')
    camera.finish()
    await fresh.close()
  }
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
  await fixture?.close()
  await report?.save()
}
