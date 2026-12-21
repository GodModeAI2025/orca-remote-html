// Extra end-to-end check for the packaged terminal character constants.
// The key reader runs only in the throwaway PTY that this test creates.
import { readFile, writeFile, symlink } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { station, safeError } from './sandbox.mjs'
import { launch, makeProof, kit, viewport, attach, url } from './driver.mjs'

const readKeys = `
const fs=require('node:fs')
if(!process.stdin.isTTY)throw Error('PTY required')
process.stdin.setRawMode(true)
process.stdout.write('Bereit-137\\r\\n')
process.stdin.on('data',bytes=>{
 fs.appendFileSync('eingang.bin',bytes)
 process.stdout.write('Gelesen-'+bytes.toString('hex')+'\\r\\n')
 if(bytes.includes(3)) {
  process.stdin.setRawMode(false)
  process.stdin.pause()
  process.exitCode=0
 }
})
`
let browser, host, report, driver
try {
  browser = await launch(kit)
  report = await makeProof('signale', browser.version())
  const { data, check } = report
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600 })
  const page = await ctx.newPage()
  driver = attach(page, report)
  const {
    loc,
    dlg,
    main,
    click,
    fill,
    submit,
    checkText,
    cancel,
    visible,
    pair,
    pathTo,
    eventually,
    finish
  } = driver
  host = await station()
  await writeFile(host.dir + '/tasten.cjs', readKeys)
  await symlink(process.execPath, host.dir + '/test-node')
  await page.goto(url)
  await pair(host.link, 'Testgerät', false)
  await pathTo(host.dir)
  await click('new-terminal', main)
  await fill('title', 'Sonderzeichen')
  await submit()
  await checkText('#term-light', 'Live', 'Echte PTY am Testrechner', 20000)
  await loc('#command').fill('./test-node tasten.cjs')
  await click('term-run')
  await submit()
  await checkText('#xterm', 'Bereit-137', 'Ausgabe des aktiven Zeichenempfängers in xterm', 18000)
  await click('term-plain')
  await checkText('#plain', 'Bereit-137', 'Textansicht behält die Ausgabe')
  const received = async () =>
    readFile(host.dir + '/eingang.bin').then(
      (b) => b.toString('hex'),
      (err) => {
        if (err.code === 'ENOENT') return ''
        throw err
      }
    )
  let expected = ''
  data.signals = []
  const press = async (key) => {
    const btn = loc('[data-do="term-key"][data-key="' + key + '"]')
    if (viewport.width < 600) await btn.tap()
    else await btn.click()
  }
  for (const [key, hex] of [
    ['left', '1b5b44'],
    ['right', '1b5b43'],
    ['up', '1b5b41'],
    ['down', '1b5b42'],
    ['esc', '1b'],
    ['backspace', '7f'],
    ['tab', '09'],
    ['enter', '0d'],
    ['ctrlc', '03']
  ]) {
    const confirm = key === 'ctrlc' || key === 'enter'
    if (confirm) {
      await press(key)
      await visible('#dialog[open]')
      await cancel()
      await delay(240)
      check((await received()) === expected, 'Beim Abbruch bleibt das Ziel unverändert · ' + key)
    }
    await press(key)
    if (confirm) await submit()
    expected += hex
    const ok = await eventually(async () => (await received()).length >= expected.length, 5000)
    const actual = await received()
    data.signals.push({
      key,
      expected: hex,
      received: actual.slice(expected.length - hex.length, expected.length + 8)
    })
    check(ok && actual === expected, 'Genau die erwarteten Eingabebytes · ' + key)
    await checkText('#plain', 'Gelesen-' + hex, 'Antwort der PTY über den Ausgabekanal · ' + key)
  }
  await delay(300)
  check((await received()) === expected, 'Keine verspätete oder doppelte Eingabe')
  await click('term-menu')
  await click('term-kill', dlg)
  await submit()
  await visible('main:not([aria-busy]) [data-do=new-terminal]', 20000)
  check(true, 'Testterminal geschlossen')
  finish()
  console.log('OK', kit, data.checks.length)
} catch (err) {
  if (driver) await driver.fail(err)
  else {
    console.error(safeError(err))
    process.exitCode = 1
  }
} finally {
  await browser?.close().catch(() => {})
  await host?.close()
  await report?.save()
}
