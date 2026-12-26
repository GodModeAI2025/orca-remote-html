import { readFile, writeFile } from 'node:fs/promises'
import { station, safeError, expectedVersion } from './sandbox.mjs'
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'

let host, browser, proof, driver
try {
  browser = await launch(kit)
  proof = await makeProof('runtime', browser.version())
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
    row,
    choose,
    submit,
    fill,
    visible,
    checkText,
    eventually,
    cancel,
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
    traffic.add(new URL(ws.url()).hostname)
  })
  host = await station()
  await page.goto(url)
  await pair(host.link)
  const version = expectedVersion(host)
  await checkText(
    'main.overview .eyebrow',
    'Orca ' + version,
    'Gekoppelter Orca-Server meldet ' + version
  )
  check(!(await unlocked()), 'Steuerung standardmäßig gesperrt')
  const credentials = await page.evaluate(async () => {
    const keys = Object.keys(localStorage),
      meta = JSON.parse(localStorage.getItem('orcaRemote.devices.1') || '[]')
    return {
      count: meta.length,
      keys: meta[0] ? Object.keys(meta[0]).sort() : [],
      serialized: keys.map((k) => localStorage.getItem(k)).join(' ')
    }
  })
  check(
    credentials.count === 1 && credentials.keys.join() === 'endpoint,id,name,publicKeyB64,revision',
    'Nur Metadaten in der Geräteliste'
  )
  check(
    !credentials.serialized.includes(host.link.slice(-36)) &&
      !credentials.serialized.includes('deviceToken') &&
      !credentials.serialized.includes('orca://pair'),
    'Keine Zugangslinks in localStorage'
  )
  await click('toggle')
  await cancel()
  check(!(await unlocked()), 'Freigabe mit Escape verworfen')
  await pathTo(host.dir)
  await checkText('.workspace', 'Kiesel', 'Eigenes Testprojekt über die UI eingebunden')
  await click('git', main)
  await checkText('#gitbox', 'src/demo.txt', 'Vorgemerkte Datei')
  await checkText('#gitbox', 'README.md', 'Lokale Änderungen')
  await checkText('#gitbox', 'Idee.txt', 'Neue Datei')
  await choose('show-diff', 'README.md')
  await checkText('#difference', 'Vorgabe 2', 'Remote-Diff enthält neue Zeile')
  await checkText('#difference', 'Vorgabe 1', 'Remote-Diff enthält alte Zeile')
  await click('read-file')
  await checkText('.source', 'Vorgabe 2', 'Aktueller Inhalt auf dem Rechner')
  await click('edit-file')
  await loc('#editor').fill('# Kiesel\nNeu Δä\n')
  await click('save-file')
  await cancel()
  check(
    (await readFile(host.dir + '/README.md', 'utf8')).endsWith('Vorgabe 2\r\n'),
    'Abbruch verändert die Datei nicht'
  )
  await click('save-file')
  await submit()
  await checkText('.source', 'Neu Δä', 'Bearbeitung zurückgelesen')
  check(
    (await readFile(host.dir + '/README.md', 'utf8')) === '# Kiesel\r\nNeu Δä\r\n',
    'UTF-8 und CRLF bytegenau erhalten'
  )
  await click('edit-file')
  await loc('#editor').fill('Entwurf\n')
  await writeFile(host.dir + '/README.md', 'Parallelstand\n')
  await click('save-file')
  await submit()
  await checkText('#main .hint', 'andere Fassung', 'Konflikt erkannt')
  check(
    (await loc('#editor').inputValue()) === 'Entwurf\n' &&
      (await readFile(host.dir + '/README.md', 'utf8')) === 'Parallelstand\n',
    'Parallele Änderung und Entwurf erhalten'
  )
  await click('discard')
  await submit()
  await checkText('.source', 'Parallelstand', 'Entwurf verworfen')
  await click('file-back')
  await click('tree', main)
  await choose('entry', 'src')
  await choose('entry', 'demo.txt')
  await checkText('.source', 'Neuer Inhalt', 'Unterordner und eingebundene Textdatei gelesen')
  await click('file-back')
  await choose('dir', 'Projekt')
  await choose('entry', 'Idee.txt')
  await checkText('.source', '<em>nur Text</em>', 'Dateiinhalt als Text')
  check(!(await loc('.source em').count()), 'Kein HTML aus einer Remote-Datei ausgeführt')
  await view('work')
  await choose('workspace', 'Kiesel')
  await click('pin')
  await visible('main [data-do=pin][aria-label="Lösen"]')
  check(true, 'Arbeitsbereich angeheftet')
  await click('update-work')
  await fill('name', 'Fjord')
  await fill('text', 'Ein lokaler Test')
  await submit()
  await checkText('.workspace h1', 'Fjord', 'Bereich umbenannt')
  await checkText('.workspace', 'Ein lokaler Test', 'Notiz auf dem Server gelesen')
  await click('new-terminal')
  await fill('title', 'Testkonsole')
  await submit()
  await visible('#console', 30000)
  await checkText('#term-light', 'Live', 'Echter Terminalstream', 15000)
  await click('term-plain')
  const run = async (text) => {
    await loc('#command').fill(text)
    await click('term-run')
    await submit()
  }
  await loc('#command').fill("printf 'nur-test\\n' >> zaehler.txt")
  await click('term-run')
  await cancel()
  check(
    !(await readFile(host.dir + '/zaehler.txt').then(
      () => true,
      () => false
    )),
    'Abgebrochene Terminaleingabe sendet nichts'
  )
  await run("printf 'nur-test\\n' >> zaehler.txt && printf 'Hallo-%s\\n' ORCA")
  await checkText('#plain', 'Hallo-ORCA', 'Shell-Ausgabe im Browser', 18000)
  check(
    (await readFile(host.dir + '/zaehler.txt', 'utf8')) === 'nur-test\n',
    'Shell-Befehl exakt einmal und im gewählten Ordner ausgeführt'
  )
  check(
    await eventually(async () => !(await loc('#command').inputValue())),
    'Bestätigte Eingabe aus dem Entwurf entfernt'
  )
  await loc('#command').fill("printf 'Zeile-%s\\n' ZWEI")
  await click('term-type')
  await submit()
  check(
    await eventually(async () => !(await loc('#command').inputValue())),
    'Nur tippen durch Orca bestätigt'
  )
  check(!(await loc('#plain').innerText()).includes('Zeile-ZWEI'), 'Nur tippen ohne voreiliges Enter')
  await loc('button[data-do=term-key][data-key=enter]').click()
  await submit()
  await checkText('#plain', 'Zeile-ZWEI', 'Separate Eingabetaste')
  await click('term-menu')
  await click('term-title', dlg)
  await fill('title', 'Nord-Test')
  await submit()
  await checkText('#console .subline', 'Nord-Test', 'Terminal umbenannt')
  await click('term-menu')
  await click('term-kill', dlg)
  await cancel()
  check(await loc('#console').isVisible(), 'Schließen abgebrochen')
  await click('term-menu')
  await click('term-kill', dlg)
  await submit()
  await visible('main:not([aria-busy]) [data-do=new-terminal]', 20000)
  check(!(await row('terminal', 'Nord-Test').count()), 'Testterminal geschlossen')
  await view('work')
  await choose('workspace', 'Fjord')
  await click('create-work')
  await fill('name', 'projektprobe')
  await submit()
  check(
    await eventually(
      async () => host.git('worktree', 'list', '--porcelain').includes('projektprobe'),
      30000
    ),
    'Arbeitsbereich erscheint physisch in Git'
  )
  await view('work')
  await checkText('#rows', 'projektprobe', 'Neuer Arbeitsbereich in Orca', 18000)
  await page.reload()
  await visible('.device-card')
  check(
    (await loc('.device-card').innerText()).includes('Getrennt'),
    'Nach Neustart kein automatischer Verbindungsaufbau'
  )
  await click('choose', main)
  await visible('main.deck .keyboard', 22000)
  await view('overview')
  await checkText('main', 'Fjord', 'Neuverbindung mit gespeichertem Schlüssel', 22000)
  check(!(await unlocked()), 'Gemerktes Gerät startet im Lesemodus')
  await allow()
  await loc('#bar [data-do=system-info]').click()
  await click('disconnect', dlg)
  await submit()
  await visible('main .device-card')
  await click('choose', main)
  await visible('main.deck .keyboard', 22000)
  await view('overview')
  await checkText('main', 'Fjord', 'Explizites Trennen und Wiederverbinden', 22000)
  await loc('#bar [data-do=system-info]').click()
  await click('forget', dlg)
  await submit()
  await visible('.hero')
  check(
    await page.evaluate(() => JSON.parse(localStorage.getItem('orcaRemote.devices.1')).length === 0),
    'Gekoppeltes Gerät lokal entfernt'
  )
  check(traffic.size === 1 && traffic.has('127.0.0.1'), 'Nur Verbindung zum lokalen Testprofil')
  if (issues.length) console.log(issues.slice(0, 2))
  finish()
  console.log('OK', kit, data.checks.length)
} catch (error) {
  if (driver) await driver.fail(error)
  else {
    console.log(safeError(error))
    process.exitCode = 1
  }
} finally {
  await browser?.close()
  await host?.close()
  await proof?.save()
}
