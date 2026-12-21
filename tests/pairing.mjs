// Local browser only. Chromium maps the exact synthetic MagicDNS name to loopback.
import { setTimeout as delay } from 'node:timers/promises'
import { station, safeError } from './sandbox.mjs'
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'
import { loopback } from './loopback.mjs'

let wire, host, browser, proof, driver
const code = (endpoint, scope = 'runtime') =>
  Buffer.from(
    JSON.stringify({
      v: 2,
      scope,
      endpoint,
      deviceToken: 'unusable-example',
      publicKeyB64: Buffer.alloc(32, 23).toString('base64')
    })
  ).toString('base64url')
try {
  const chrome = ['chrome', 'chromium'].includes(kit)
  wire = await loopback(chrome)
  browser = await launch(kit, wire.flags)
  proof = await makeProof('einladung', browser.version())
  const { data, check } = proof
  const ctx = await browser.newContext({
    viewport,
    acceptDownloads: false,
    hasTouch: viewport.width < 600
  })
  const page = await ctx.newPage()
  driver = attach(page, proof)
  const {
    loc,
    dlg,
    main,
    click,
    submit,
    field,
    fill,
    visible,
    checkText,
    cancel,
    unlocked,
    pair,
    finish
  } = driver
  const traffic = new Set()
  page.on('websocket', (ws) => {
    traffic.add(new URL(ws.url()).host)
  })
  await page.goto(wire.origin)
  const start = async (v) => {
    if (!(await dlg.isVisible())) await click('pair', main)
    await fill('link', v)
    check(
      (await field('link').getAttribute('type')) === 'password',
      'Zugangslink beim Einfügen verdeckt'
    )
    await submit()
  }
  await start(code('wss://public.example.invalid/'))
  await checkText('#feedback', 'Tailscale', 'Ungeeignete Adresse abgewiesen')
  await start(code('wss://station.qa.ts.net', 'mobile'))
  await checkText('#feedback', 'Mobile', 'Mobile Linkart getrennt erklärt')
  if (chrome) {
    await start(code('ws://100.64.10.17:6768/'))
    await checkText('#sheet', 'WSS', 'HTTPS erklärt die nötige WSS-Zieladresse vor dem Öffnen')
    await fill('secure', 'wss://public.example.invalid/')
    await submit()
    await checkText('#feedback', 'Tailscale', 'Der alternative Zugang bleibt auf das Tailnet begrenzt')
  }
  await cancel()
  for (const [endpoint, expect] of [
    ['wss://station.qa.ts.net', 'MagicDNS'],
    ['wss://[fd7a:115c:a1e0::3]', 'Tailscale IPv6'],
    ['wss://100.127.255.255:6768', '100.127.255.255']
  ]) {
    await start('orca://pair?code=' + code(endpoint))
    await checkText('#sheet', expect, 'Bestätigung zeigt ' + expect)
    check(
      !(await loc('#f-link').count()) && !(await dlg.innerText()).includes('unusable-example'),
      'Geheimer Link aus dem ersten Formular entfernt'
    )
    await cancel()
  }
  await delay(350)
  check(traffic.size === 0, 'Keine Verbindungen von abgewiesenen oder abgebrochenen Eingaben')
  const alias = chrome ? 'station.qa.ts.net' : '127.0.0.1'
  host = await station({ advertise: (port) => 'ws://' + alias + ':' + port })
  await page.goto(url)
  await pair(host.link, 'Probegerät', false)
  check(
    traffic.size === 1 && traffic.has(alias + ':' + host.port),
    'Dateistart mit privatem WS-Zugang über die isolierte Testadresse'
  )
  check(!(await unlocked()), 'Neue Kopplung gesperrt')
  const secret = await page.evaluate(() => {
    const text = document.documentElement.innerHTML
    return {
      meta: localStorage.getItem('orcaRemote.devices.1'),
      urls: location.hash + location.search,
      markup: text.includes('orca://pair?code=eyJ'),
      input: !!document.querySelector('#f-link')
    }
  })
  check(
    !secret.meta && !secret.urls && !secret.markup && !secret.input,
    'Sitzungslink aus Seite, URL und Geräteliste ferngehalten'
  )
  await click('devices')
  await click('pair', dlg)
  await fill('link', host.link)
  await submit()
  await checkText('#feedback', 'bereits', 'Vorhandenes Gerät erkannt, keine zweite Kopplung')
  await cancel()
  await loc('#bar [data-do=system-info]').click()
  await click('disconnect', dlg)
  await submit()
  await visible('.hero')
  check(!(await loc('.device-card').count()), 'Nur für die Sitzung gekoppelte Station entfernt')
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
  await host?.close()
  await proof?.save()
}
