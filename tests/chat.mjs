// Real orcad, synthetic local app-server. No user sessions or online model.
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { station, safeError } from './sandbox.mjs'
import { attach, makeProof, launch, url, viewport, kit } from './driver.mjs'

let host, browser, proof, driver
const events = async () =>
  !host
    ? []
    : (await readFile(host.base + '/home/provider.jsonl', 'utf8').catch(() => ''))
        .split('\n')
        .filter(Boolean)
        .map((s) => JSON.parse(s))
try {
  browser = await launch(kit)
  proof = await makeProof('chat', browser.version())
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
    main,
    click,
    choose,
    submit,
    field,
    fill,
    visible,
    checkText,
    eventually,
    cancel,
    pair,
    pathTo,
    issues,
    finish
  } = driver
  host = await station({ fixture: true })
  await page.goto(url)
  await pair(host.link, 'Nord', false)
  await pathTo(host.dir)
  await click('launch', main)
  await fill('text', 'Lokale Testaufgabe')
  await submit()
  await checkText('#feedback', 'Bestätige', 'Keine Bearbeitung ohne Bestätigung')
  check(!(await events()).length, 'Keine Übergabe an das lokale Testprogramm vor Zustimmung')
  await field('confirm').check()
  await submit()
  await checkText(
    '#timeline',
    'Lokale Antwort Nummer 1',
    'Orca liefert die Meldung des lokalen Testprogramms',
    35000
  )
  check(
    (await events()).filter((x) => x.input === 'Lokale Testaufgabe').length === 1,
    'Eine Übergabe an den simulierten Anbieter'
  )
  const ask = async (text, n) => {
    await visible('main #chat-input')
    await loc('#chat-input').fill(text)
    await click('chat-send')
    await checkText('#timeline', 'Lokale Antwort Nummer ' + n, 'Antwort auf ' + text, 16000)
    check(
      (await events()).filter((x) => x.input === text).length === 1,
      'Genau einmal erhalten · ' + text
    )
    await delay(120)
  }
  const decisions = async () => (await events()).filter((x) => x.decision).map((x) => x.decision)
  await ask('TESTFREIGABE', 2)
  await checkText('#requests', 'pwd', 'Konkreter Befehl vor Freigabe erkennbar')
  await choose('answer', 'Einmal ablehnen')
  await cancel()
  check(!(await decisions()).length, 'Abgebrochene Freigabe sendet keine Entscheidung')
  await choose('answer', 'Einmal ablehnen')
  await submit()
  check(
    await eventually(async () => (await decisions())[0]?.decision === 'decline'),
    'Ablehnung erreicht genau die Testanfrage'
  )
  await ask('TESTFRAGE', 3)
  await choose('answer', 'Hochformat')
  await submit()
  check(
    await eventually(
      async () => (await decisions())[1]?.answers?.pick?.answers?.join() === 'Hochformat — Mobil'
    ),
    'Konkrete Auswahl an die richtige Frage'
  )
  await ask('TESTFREIGABE2', 4)
  await choose('answer', 'Einmal erlauben')
  await checkText('#sheet', 'pwd', 'Befehl auch im Bestätigungsdialog sichtbar')
  await submit()
  check(
    await eventually(async () => (await decisions())[2]?.decision === 'accept'),
    'Einmalige Zusage erreicht genau die lokale Testanfrage'
  )
  await ask('TESTSTOPP', 5)
  await click('stop-turn')
  await cancel()
  check(!(await events()).some((x) => x.stop), 'Stopp verworfen')
  await click('stop-turn')
  await submit()
  check(
    await eventually(async () => (await events()).filter((x) => x.stop).length === 1),
    'Laufenden Testauftrag angehalten'
  )
  await ask('Fortsetzen', 6)
  await click('chat-back')
  await visible('main.workspace')
  await click('chat', main)
  await checkText('#timeline', 'Lokale Antwort Nummer 6', 'Verlauf nach erneutem Öffnen', 16000)
  await driver.view('deck')
  await visible('.seat .slot[aria-pressed=true]:not(.free)', 16000)
  await click('pad-show')
  await checkText(
    '#pad-reader #timeline',
    'Lokale Antwort Nummer 6',
    'Sitzung auf der ersten Chattaste',
    16000
  )
  await checkText('#dial-label', 'Chat wechseln', 'Ohne Anbieter-Liste wechselt das Drehrad den Chat')
  await loc('#dial-label').click()
  await click('pad-load')
  await checkText('#dial-label', 'Denkstufe', 'Gemeldete Stufen des Testmodells', 15000)
  await field('level').selectOption('high')
  await submit()
  await checkText('#dial-label', 'Hoch', 'Orca meldet die Denkstufe vor einer weiteren Nachricht zurück')
  await click('pad-fold')
  await loc('.encoder').press('ArrowDown')
  await checkText('#dial-label', 'Mittel', 'Drehen setzt die Stufe direkt in Orca')
  check(
    (await loc('.desk.focus').isVisible()) && !(await driver.dlg.isVisible()),
    'Drehen behält das Tastenfeld'
  )
  await loc('.encoder').press('ArrowUp')
  await checkText('#dial-label', 'Hoch', 'Das Rad stellt die Stufe wieder her')
  check((await events()).filter((x) => x.input).length === 6, 'Drehen schickt keine Nachricht')
  await click('pad-show')
  await click('pad-layout')
  await click('save-layout')
  await fill('layoutName', 'Studio')
  await click('apply-panel')
  await driver.dlg.waitFor({ state: 'hidden' })
  await checkText('#dial-label', 'Hoch', 'Bestätigte Stufe bleibt beim Layoutwechsel am selben Chat')
  check(
    !/high|effort|TESTFREIGABE/.test(
      await page.evaluate(() => localStorage.getItem('orcaRemote.layouts.1'))
    ),
    'Stufe und Eingaben fehlen in der Layoutsicherung'
  )
  await ask('TESTFREIGABE3', 7)
  const changed = (await events()).find((x) => x.input === 'TESTFREIGABE3')
  check(changed.effort === 'high', 'Stufe hoch erreicht den lokalen Anbieter')
  await checkText('#dial-label', 'Denkstufe', 'Wirksame Stufe bleibt sichtbar')
  await checkText('#dial-label', 'Hoch', 'Wirksame Denkstufe neu vom Host gelesen')
  await choose('pad-command', 'Erlauben')
  await checkText('#sheet', 'pwd', 'Befehl vor Freigabe über die Taste lesbar')
  await cancel()
  check((await decisions()).length === 3, 'Tastendruck und Abbruch senden keine Freigabe')
  await choose('pad-command', 'Ablehnen')
  await submit()
  check(
    await eventually(async () => (await decisions())[3]?.decision === 'decline'),
    'Ablehnen per Befehlstaste'
  )
  await ask('TESTFREIGABE4', 8)
  await choose('pad-command', 'Erlauben')
  await submit()
  check(
    await eventually(async () => (await decisions())[4]?.decision === 'accept'),
    'Einmal erlauben per Befehlstaste'
  )
  await ask('TESTSTOPP2', 9)
  await choose('pad-command', 'Stopp')
  await cancel()
  check((await events()).filter((x) => x.stop).length === 1, 'Stopp-Taste wartet auf Bestätigung')
  await choose('pad-command', 'Stopp')
  await submit()
  check(
    await eventually(async () => (await events()).filter((x) => x.stop).length === 2),
    'Stopp-Taste unterbricht genau den laufenden Auftrag'
  )
  await ask('Auf dem Tastenfeld fortsetzen', 10)
  check(
    (await events()).find((x) => x.input === 'Auf dem Tastenfeld fortsetzen')?.effort === 'high',
    'Host hält die Denkstufe für den Chat fest'
  )
  await click('pad-fold')
  await choose('pad-command', 'Neuer Chat')
  await checkText('.selected-chat', 'A2', 'Neuer Chat auf der nächsten freien Taste', 16000)
  await visible('.stick:enabled')
  check(
    (await loc('.desk.focus').isVisible()) &&
      !(await driver.dlg.isVisible()) &&
      (await events()).filter((x) => x.input).length === 10,
    'Neuer Chat ohne Auftrag und ohne Ansichtswechsel'
  )
  await loc('.stick').press('ArrowRight')
  await visible('#pad-strip #chat-input')
  const prompt = await loc('#chat-input').inputValue()
  check(
    prompt.includes('lokalen Tests') && (await events()).filter((x) => x.input).length === 10,
    'Vorlage wartet auf bewusste Übergabe'
  )
  await click('chat-send')
  check(
    await eventually(async () => (await events()).filter((x) => x.input === prompt).length === 1),
    'Vorlage genau einmal im neuen Chat empfangen'
  )
  await loc('#pad-strip').waitFor({ state: 'hidden' })
  await loc('#seat-0 button').click()
  await checkText('.selected-chat', 'A1', 'Ursprünglicher Chat über Taste wieder aktiv', 16000)
  await loc('#host-result').filter({ hasText: 'A1' }).waitFor({ state: 'attached' })
  await loc('#host-result').evaluate((n) => (n.textContent = ''))
  await loc('#seat-0 button').click()
  check(
    (await eventually(() => loc('#host-result').evaluate((n) => n.textContent.startsWith('A1')))) &&
      (await loc('.desk.focus').isVisible()) &&
      !(await loc('#timeline').isVisible()),
    'Erneutes Antippen bleibt auf den Tasten'
  )
  await click('pad-show')
  await checkText('#timeline', 'Lokale Antwort Nummer 10', 'Alter Verlauf unverändert')
  check(
    !(await loc('#timeline').textContent()).includes(prompt),
    'Nachricht ging ausschließlich an den neuen Chat'
  )
  if (issues.length) console.log(issues.slice(0, 2))
  finish()
  console.log('OK', kit, data.checks.length)
} catch (err) {
  if (driver) {
    await driver.fail(err)
    console.log(
      'Fixture inputs',
      (await events()).map((x) => (x.input ? 'input' : x.decision ? 'decision' : 'other')).join(',')
    )
  } else {
    console.log(safeError(err))
    process.exitCode = 1
  }
} finally {
  await browser?.close()
  await host?.close()
  await proof?.save()
}
