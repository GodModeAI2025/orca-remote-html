// Reproducible matrix. Only --live starts local servers. Each case uses a fresh browser profile.
import { spawn } from 'node:child_process'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const root = fileURLToPath(new URL('../', import.meta.url))
const live = process.argv.includes('--live')
const engines = process.argv.slice(2).filter((s) => s !== '--live')
if (!engines.length) engines.push('chromium', 'webkit', 'firefox')
if (
  engines.some((e) => !['chromium', 'chrome', 'webkit', 'firefox'].includes(e)) ||
  new Set(engines).size !== engines.length
)
  throw Error('Use chromium, chrome, webkit or firefox once each.')
if (live && (!path.isAbsolute(process.env.ORCA_CLI_COMMAND || '') || process.platform === 'win32'))
  throw Error('Use an absolute ORCA_CLI_COMMAND path on a POSIX host.')
if (engines.includes('chrome') && !path.isAbsolute(process.env.CHROME || ''))
  throw Error('Set CHROME to the full executable path.')
const sha256 = createHash('sha256')
  .update(await readFile(path.join(root, 'index.html')))
  .digest('hex')
const out = path.resolve(
  process.env.ORH_REPORT || path.join(root, 'artifacts', new Date().toISOString().replaceAll(':', '-'))
)
const parallel = Math.min(3, Math.max(1, Number(process.env.ORH_WORKERS) || 2))
const schedule = [],
  reports = [],
  failed = []
const names = {
  browser: 'bedienung',
  live: 'runtime',
  chat: 'chat',
  network: 'netz',
  restart: 'neustart',
  pairing: 'einladung',
  layout: 'layout',
  qr: 'qr',
  'qr-live': 'qr-live',
  keyboard: 'tasten',
  deck: 'tastenfeld',
  arrange: 'layouts',
  state: 'speicher'
}
const add = (suite, engine, profile, width = 1376, height = 896, dark = false, local = false) => {
  const file = (local ? 'netz-datei' : names[suite]) + '-' + engine + '.json'
  schedule.push({
    suite,
    engine,
    profile,
    width,
    height,
    dark,
    local,
    file,
    number: schedule.length + 1
  })
}
for (const engine of engines) {
  add('browser', engine, 'desktop')
  add('browser', engine, 'schmal', 320, 760, true)
  add('browser', engine, 'mobil', 390, 844)
  add('state', engine, 'schmal', 320, 760)
  add('keyboard', engine, 'desktop')
  add('keyboard', engine, 'mobil', 390, 844)
  add('deck', engine, 'desktop')
  add('deck', engine, 'mobil', 390, 844)
  add('arrange', engine, 'desktop')
  add('arrange', engine, 'mobil', 390, 844)
  add('layout', engine, 'breiten')
  add('qr', engine, 'desktop')
  add('qr', engine, 'schmal', 320, 760, true)
}
if (live) {
  for (const engine of engines) {
    add('pairing', engine, 'mobil', 390, 844)
    add('qr-live', engine, 'mobil', 390, 844)
    add('live', engine, 'desktop')
    add('live', engine, 'mobil', 390, 844)
    add('chat', engine, 'mobil', 390, 844)
    add('restart', engine, 'desktop')
  }
  // Each of these cases owns two isolated Orca servers.
  for (const engine of engines) {
    add('network', engine, 'desktop')
    add('network', engine, 'mobil', 390, 844, false, true)
  }
}
const total = schedule.length
const execute = async (run) => {
  const { suite, engine, profile, width, height, dark, local, file, number } = run
  const label = number + '/' + total + ' ' + [engine, profile, suite].join(' · ')
  const env = {
    ...process.env,
    ORH_REPORT: path.join(out, profile),
    WIDTH: String(width),
    HEIGHT: String(height),
    DARK: dark ? '1' : '0'
  }
  delete env.ORH_FILE
  delete env.FROM_FILE
  delete env.SHOTS
  if (local) env.FROM_FILE = '1'
  if (suite === 'browser' && process.env.ORH_SCREENSHOTS === '1') env.SHOTS = path.join(out, 'bilder')
  await mkdir(env.ORH_REPORT, { recursive: true })
  const t0 = Date.now()
  const result = await new Promise((ok, fail) => {
    const child = spawn(process.execPath, ['tests/' + suite + '.mjs', engine], {
      env,
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let log = ''
    const collect = (chunk) => {
      log = (log + chunk.toString()).slice(-1800)
    }
    child.stdout.on('data', collect)
    child.stderr.on('data', collect)
    child.on('error', fail)
    child.on('exit', (code) => ok({ code, log }))
  })
  if (result.code !== 0) throw Error(label + ' · ' + result.log)
  const data = JSON.parse(await readFile(path.join(env.ORH_REPORT, file), 'utf8'))
  if (
    data.sha256 !== sha256 ||
    data.engine !== engine ||
    data.errors?.length ||
    !data.checks?.length ||
    data.checks.some((c) => c.ok !== true) ||
    Date.parse(data.started) < t0 - 1000
  )
    throw Error(label + ' · Ungültiger oder veralteter Nachweis')
  reports.push({
    number,
    engine,
    version: data.version,
    profile,
    suite,
    file: profile + '/' + file,
    checks: data.checks.length
  })
  console.log(label + ' · ' + data.checks.length + ' OK')
}
async function worker() {
  for (let next; (next = schedule.shift());) {
    try {
      await execute(next)
    } catch (e) {
      failed.push(next.number)
      console.error(String(e.message).slice(0, 1150))
    }
  }
}
await Promise.all(Array.from({ length: parallel }, worker))
reports.sort((a, b) => a.number - b.number)
const checks = reports.reduce((c, r) => c + r.checks, 0)
const pass = reports.length === total && !failed.length
await writeFile(
  path.join(out, 'index.json'),
  JSON.stringify({ sha256, live, pass, total, checks, failed, reports }, null, 2) + '\n'
)
console.log(reports.length + '/' + total + ' Läufe mit ' + checks + ' Prüfungen · ' + sha256)
if (!pass) process.exitCode = 1
