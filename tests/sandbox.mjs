// Opt-in integration helper. Only temporary local profiles, data and processes owned by this test.
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, mkdir, writeFile, rm, copyFile, chmod, symlink } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export async function loopbackPort() {
  const listener = createServer()
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve))
  const port = listener.address().port
  await new Promise((resolve) => listener.close(resolve))
  return port
}
export function expectedVersion(host) {
  const version =
    process.env.ORH_VERSION ||
    execFileSync(process.env.ORCA_CLI_COMMAND, ['--version'], {
      cwd: host.dir,
      env: host.env,
      timeout: 10000,
      encoding: 'utf8'
    }).trim()
  if (!/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(version))
    throw Error('Set ORH_VERSION to the Orca release under test.')
  return version
}
export const safeError = (err) =>
  String(err?.message || err || '')
    .replace(/(?:orca|http|https|ws|wss):\/\/\S+|eyJ\S+|\b[A-Za-z0-9+/_=-]{25,}/gi, '[privat]')
    .replace(/\/(?:Users|private|var|tmp)\/\S+/g, '[Pfad]')
    .split('\n')
    .slice(0, 3)
    .join(' ')
    .slice(0, 270)
function parseLink(text) {
  // Keep all stdout, join links and credentials in memory only.
  const found = text.match(/orca:\/\/pair[?#][a-zA-Z0-9_-]+=[A-Za-z0-9_=-]{64,}/)
  return found?.[0]
}
export async function station({
  advertise,
  withProject = false,
  alias = 'Kiesel',
  fixture = false
} = {}) {
  const command = process.env.ORCA_CLI_COMMAND
  if (!command || !path.isAbsolute(command) || process.platform === 'win32')
    throw Error('Use an absolute ORCA_CLI_COMMAND for the isolated POSIX test.')
  const base = await mkdtemp('/tmp/ORH-')
  const port = await loopbackPort()
  const home = base + '/home',
    dir = base + '/' + alias,
    profile = base + '/p'
  for (const folder of [dir, profile, home, base + '/tmp', dir + '/src'])
    await mkdir(folder, { mode: 0o700 })
  const env = {
    PATH: path.dirname(process.execPath) + ':/usr/bin:/bin:/usr/sbin:/sbin',
    HOME: home,
    USER: 'local-orca-test',
    LOGNAME: 'local-orca-test',
    TMPDIR: base + '/tmp',
    SHELL: '/bin/bash',
    LANG: 'en_US.UTF-8',
    TERM: 'xterm-256color',
    CI: '1',
    XDG_CONFIG_HOME: home + '/.config',
    XDG_CACHE_HOME: home + '/.cache',
    ORCA_USER_DATA_PATH: profile,
    ORCA_SERVE_RUNTIME: 'orcad',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0'
  }
  if (fixture) {
    const bin = home + '/.local/bin'
    await mkdir(bin, { recursive: true, mode: 0o700 })
    await mkdir(home + '/.codex', { mode: 0o700 })
    await symlink(process.execPath, bin + '/node')
    await copyFile(new URL('./provider-fixture.mjs', import.meta.url), bin + '/codex')
    await chmod(bin + '/codex', 0o700)
    env.CODEX_HOME = home + '/.codex'
    env.PATH = bin + ':/usr/bin:/bin:/usr/sbin:/sbin'
    if (
      execFileSync('codex', ['--version'], { env, cwd: home }).toString().trim() !== 'codex-cli 0.158.0'
    )
      throw Error('Missing local fixture')
  }
  const git = (...args) =>
    execFileSync('/usr/bin/git', args, { cwd: dir, env, stdio: 'pipe' }).toString()
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Local Fixture')
  git('config', 'user.email', 'fixture@example.invalid')
  await writeFile(dir + '/README.md', '# ' + alias + '\r\nVorgabe 1\r\n')
  await writeFile(dir + '/src/demo.txt', 'Ausgangstext\n')
  await writeFile(dir + '/.gitignore', '.local-only\n')
  git('add', '--', 'README.md', 'src/demo.txt', '.gitignore')
  git('commit', '-qm', 'Lokale Testdaten')
  await writeFile(dir + '/README.md', '# ' + alias + '\r\nVorgabe 2\r\n')
  await writeFile(dir + '/src/demo.txt', 'Neuer Inhalt\n')
  git('add', '--', 'src/demo.txt')
  await writeFile(dir + '/Idee.txt', 'Mehrsprachige Grüße <em>nur Text</em>\n')
  let server,
    stdout = '',
    stderr = '',
    disposed = false
  const stop = async () => {
    if (!server) return
    const p = server
    server = null
    const signal = (s) => {
      if (p.pid && p.exitCode === null && p.signalCode === null)
        try {
          process.kill(-p.pid, s)
        } catch {}
    }
    signal('SIGINT')
    for (let i = 0; i < 55 && p.exitCode === null && p.signalCode === null; i++) await delay(60)
    signal('SIGTERM')
    await delay(110)
    signal('SIGKILL')
    stdout = ''
    stderr = ''
  }
  const close = async () => {
    if (disposed) return
    disposed = true
    await stop()
    if (/^\/tmp\/ORH-[\w-]{6}$/.test(base))
      await rm(base, { recursive: true, force: true, maxRetries: 4 })
  }
  const start = async () => {
    if (disposed || server) throw Error('Sandbox not open')
    const address = typeof advertise === 'function' ? advertise(port) : advertise
    const args = [
      'serve',
      '--bind',
      '127.0.0.1',
      '--port',
      String(port),
      '--pairing-address',
      address || '127.0.0.1',
      '--refuse-public',
      '--json'
    ]
    if (withProject) args.push('--project-root', dir)
    const p = (server = spawn(command, args, {
      cwd: home,
      env,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe']
    }))
    p.stdout.setEncoding('utf8').on('data', (s) => {
      stdout = (stdout + s).slice(-200000)
    })
    p.stderr.setEncoding('utf8').on('data', (s) => {
      stderr = (stderr + s).slice(-50000)
    })
    p.on('error', () => {
      stderr = 'Orca CLI not executable'
    })
    for (let i = 0; i < 350; i++) {
      await delay(90)
      if (p.exitCode !== null || p.signalCode) break
      const link = parseLink(stdout)
      if (link) {
        if (!/127\.0\.0\.1/.test(stdout)) throw Error('No loopback confirmation from test host')
        stderr = ''
        stdout = ''
        return link
      }
    }
    const problem = 'Sandbox: ' + p.exitCode + ' ' + safeError(stderr || stdout)
    throw new Error(problem)
  }
  try {
    const link = await start()
    return { link, dir, port, base, profile, close, start, stop, git, env }
  } catch (err) {
    await close()
    throw err
  }
}
