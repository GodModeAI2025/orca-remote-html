// Check the evidence shipped with this version, independently of Playwright and Orca.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const dir = path.join(root, 'docs/belege')
const json = async (name) => JSON.parse(await readFile(path.join(dir, name), 'utf8'))
const sha256 = createHash('sha256')
  .update(await readFile(path.join(root, 'index.html')))
  .digest('hex')
const summary = await json('index.json')
assert.equal(summary.sha256, sha256)
assert.equal(summary.pass, true)
assert.equal(summary.live, true)
assert.deepEqual(summary.failed, [])
const matrix = {
  browser: { desktop: 'bedienung', schmal: 'bedienung', mobil: 'bedienung' },
  state: { schmal: 'speicher' },
  keyboard: { desktop: 'tasten', mobil: 'tasten' },
  deck: { desktop: 'tastenfeld', mobil: 'tastenfeld' },
  arrange: { desktop: 'layouts', mobil: 'layouts' },
  layout: { breiten: 'layout' },
  qr: { desktop: 'qr', schmal: 'qr' },
  'qr-live': { mobil: 'qr-live' },
  pairing: { mobil: 'einladung' },
  live: { desktop: 'runtime', mobil: 'runtime' },
  chat: { mobil: 'chat' },
  restart: { desktop: 'neustart' },
  network: { desktop: 'netz', mobil: 'netz-datei' }
}
const engines = ['chrome', 'webkit', 'firefox']
const expected = new Map()
for (const engine of engines)
  for (const [suite, profiles] of Object.entries(matrix))
    for (const [profile, stem] of Object.entries(profiles))
      expected.set([engine, suite, profile].join('/'), profile + '/' + stem + '-' + engine + '.json')
assert.equal(summary.total, expected.size)
assert.equal(summary.reports.length, expected.size)
const versions = new Map()
const total = {
  browser: 0,
  testnetz: 0,
  terminal: 0,
  axe: 0,
  symbols: 0,
  geometry: 0,
  buttons: 0,
  contrast: 0,
  buttonLabels: 0
}
const read = async (file, engine) => {
  const d = await json(file)
  assert.equal(d.sha256, sha256, file)
  assert.equal(d.engine, engine, file)
  assert.ok(d.version, file)
  if (versions.has(engine)) assert.equal(d.version, versions.get(engine), file)
  else versions.set(engine, d.version)
  assert.deepEqual(d.errors, [], file)
  assert.ok(d.checks.length && d.checks.every((c) => c.ok === true && c.title?.trim()), file)
  assert.ok(Date.parse(d.finished) >= Date.parse(d.started), file)
  return d
}
for (const [i, r] of summary.reports.entries()) {
  const key = [r.engine, r.suite, r.profile].join('/')
  assert.equal(r.number, i + 1)
  assert.ok(expected.has(key), key)
  assert.equal(r.file, expected.get(key))
  expected.delete(key)
  const d = await read(r.file, r.engine)
  assert.equal(r.version, d.version)
  assert.equal(r.checks, d.checks.length)
  total.browser += r.checks
  if (r.suite === 'browser') {
    assert.equal(new Set(d.accessibility.map((a) => a.name)).size, 14)
    for (const a of d.accessibility) {
      assert.deepEqual(a.violations, [])
      for (const rule of a.incomplete) {
        // The decorative engraving is hidden from readers. Labels over gradients
        // and the level key are also measured separately in tests/contrast.mjs.
        assert.ok(
          (a.name === 'Start' && rule === 'color-contrast') ||
            (['Terminal', 'Tasten', 'Tasten und Chat'].includes(a.name) &&
              ['color-contrast', 'label-content-name-mismatch'].includes(rule)),
          rule
        )
      }
      total.axe++
    }
    assert.equal(new Set(d.symbols.map((s) => s.key)).size, 5)
    for (const s of d.symbols) {
      assert.ok(s.ratio >= 4.5 && s.opaque && s.name.startsWith(s.text))
      total.symbols++
    }
  }
  if (r.suite === 'arrange') {
    assert.equal(new Set(d.audits.map((a) => a.name)).size, 4)
    for (const a of d.audits) {
      assert.deepEqual(a.violations, [])
      total.axe++
    }
  }
  if (r.suite === 'layout') {
    assert.deepEqual(d.problems, [])
    const measurements = d.checks.filter((c) => Number.isSafeInteger(c.controls))
    assert.equal(measurements.length, 202)
    assert.equal(
      measurements.reduce((n, c) => n + c.controls, 0),
      d.controls
    )
    total.geometry += measurements.length
    total.buttons += d.controls
  }
}
assert.equal(expected.size, 0)
assert.equal(summary.checks, total.browser)
for (const engine of engines) {
  const contrast = await read('kontrast/kontrast-' + engine + '.json', engine)
  assert.equal(contrast.samples.length, 8)
  for (const sample of contrast.samples) {
    assert.equal(sample.values.length, 25)
    assert.ok(sample.values.every((v) => v.ratio >= 4.5 && v.pixels > 0))
    total.buttonLabels += sample.values.length
  }
  total.contrast += contrast.checks.length
  const d = await read('testnetz/testnetz-' + engine + '.json', engine)
  const m = d.transport
  assert.ok(m.separateNodes && m.testRelay && m.connections > 0 && m.unexpected === 0)
  for (const k of [
    'applicationSent',
    'applicationReceived',
    'clientSent',
    'clientReceived',
    'hostSent',
    'hostReceived'
  ])
    assert.ok(m[k] > 100, k)
  assert.equal(d.checks.length, 16)
  total.testnetz += d.checks.length
  const pty = await read('terminal/signale-' + engine + '.json', engine)
  assert.equal(pty.checks.length, 27)
  assert.deepEqual(
    pty.signals.map((k) => k.key),
    ['left', 'right', 'up', 'down', 'esc', 'backspace', 'tab', 'enter', 'ctrlc']
  )
  assert.deepEqual(
    pty.signals.map((k) => k.received),
    ['1b5b44', '1b5b43', '1b5b41', '1b5b42', '1b', '7f', '09', '0d', '03']
  )
  assert.ok(pty.signals.every((k) => k.received === k.expected))
  total.terminal += pty.checks.length
}
console.log('HTML', sha256)
console.log('Profile', Object.fromEntries(versions))
console.log('Belegte Prüfungen', total)
