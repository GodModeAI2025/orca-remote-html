// Public contracts and invariants only. No network, remote client or real credentials needed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const bridge = path.resolve(root, 'src/bridge.js')
const tests = await build({
  absWorkingDir: root,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  write: false,
  bundle: true,
  alias: {
    '@/lib/base64-bytes': path.resolve(root, 'vendor/orca/src/renderer/src/lib/base64-bytes.ts'),
    '@/i18n/i18n': bridge,
    '@/attention/orca-window-foreground-focus': bridge
  },
  stdin: {
    resolveDir: root,
    contents:
      "import './src/config.js'\nexport { chatPaneKey } from './vendor/orca/src/shared/agent-session/view/chat-pane-address.ts'\n" +
      [
        'support',
        'catalog',
        'pairing',
        'remote',
        'file-policy',
        'task-policy',
        'messages',
        'tasten',
        'layout',
        'layout-store'
      ]
        .map((m) => "export * from './src/" + m + ".js'")
        .join('\n')
  }
})
const ui = await import(
  'data:text/javascript;base64,' + Buffer.from(tests.outputFiles[0].contents).toString('base64')
)
const key = Buffer.alloc(32, 14).toString('base64')
const server = 'ws://100.64.10.17:6768'
test('Drehrad folgt Wischrichtung und Kreisbogen auch über die Winkelgrenze', () => {
  const swipe = ui.dialMotion(0, 0, 50)
  assert.ok(swipe(0, -30) > 0 && swipe(-30, 0) < 0)
  const arc = ui.dialMotion(0, -40, 50)
  assert.equal(arc(40, 40), 90)
  assert.equal(arc(0, 80), 180)
  assert.equal(arc(-40, 40), 270)
  assert.equal(arc(0, 0), 360)
  assert.equal(arc(0, 40), 0)
  const reverse = ui.dialMotion(-40, 0, 50)
  assert.equal(reverse(40, 40), -90)
  assert.ok(reverse(0, -3) > 0 && reverse(0, 3) < 0)
})
const code = (extra = {}) =>
  Buffer.from(
    JSON.stringify({
      v: 2,
      scope: 'runtime',
      endpoint: server,
      deviceToken: 'synthetic-fixture-only',
      publicKeyB64: key,
      ...extra
    })
  ).toString('base64url')
const orca = 'orca://pair?code='
const loc = (protocol) => ({ protocol, hostname: 'station.qa.ts.net' })
const codeError = (expected) => (err) => err instanceof ui.Notice && err.code === expected
test('Eine lokal ausführbare Seite mit genau einem Skript und passender Inhaltsrichtlinie', async () => {
  const html = await readFile(path.resolve(root, 'index.html'), 'utf8')
  const tags = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))
  assert.equal(tags.length, 1)
  assert.equal(tags[0][1], '')
  const digest = createHash('sha256').update(tags[0][2]).digest('base64')
  assert.ok(html.includes("script-src 'sha256-" + digest + "'"))
  for (const rule of [
    "default-src 'none'",
    'connect-src ws: wss:',
    "form-action 'none'",
    "object-src 'none'",
    "base-uri 'none'"
  ])
    assert.ok(html.includes(rule))
  assert.doesNotMatch(
    html.slice(0, html.indexOf('<script>')),
    /<(?:link|script|img|iframe|form)\b[^>]+(?:src|href|action)=["'](?:https?:)?\/\//i
  )
})
test('Die einzelne HTML-Datei bleibt beim Textabruf frei von Terminal-Steuerbytes', async () => {
  const html = await readFile(path.resolve(root, 'index.html'))
  const invalid = html.filter((byte) => (byte < 32 && byte !== 10 && byte !== 9) || byte === 127)
  assert.equal(invalid.length, 0)
  // CLI text output also reformats JSON-style escapes for C0 and C1 control characters.
  assert.doesNotMatch(html.toString('utf8'), /\\u00(?:0[0-8be-f]|1[0-9a-f]|[89][0-9a-f])/i)
  assert.deepEqual(Buffer.from(html.toString('utf8')), html)
})
test('Adressen am Tailscale-Rand, IPv6, MagicDNS und lokale Testrechner', () => {
  for (const a of [
    'ws://100.64.0.0:80',
    'wss://100.127.255.255:65535',
    'ws://[fd7a:115c:a1e0::3]',
    'ws://localhost:6768',
    'ws://[::1]:12',
    'ws://127.0.0.1:1',
    'wss://station.qa.ts.net',
    'wss://A-b.q.ts.net/abc-2/'
  ])
    assert.ok(ui.address(a).type)
  assert.equal(ui.address('wss://a.b.ts.net').port, '443')
  assert.equal(ui.nativeUrl('wss://a.b.ts.net/orca/'), 'https://a.b.ts.net/orca/web-index.html')
})
test('Öffentliche, verschleierte und mehrdeutige Endpunkte ablehnen', () => {
  for (const invalid of [
    '100.63.255.255',
    '100.128.0.0',
    '192.0.2.3',
    '[::2]',
    '[fe80::a]',
    'example.com',
    'x.ts.net',
    'ts.net',
    'station.qa.ts.net.invalid',
    'bad..ts.net',
    'station.qa.ts.net@localhost',
    'me:p@100.64.5.1',
    '127.1',
    '0x7f000001',
    '127.0.0.01',
    '127.0.0.1:0',
    '127.0.0.1:65536',
    '127.0.0.1:',
    'localhost?#',
    'localhost/../x',
    '127.0.0.1//a',
    'localhost/x?token=something',
    'localhost%00',
    'localhost:222\\path',
    'localhost//'
  ])
    assert.throws(() => ui.address('ws://' + invalid), ui.Notice)
  for (const x of ['http://localhost', 'ssh://localhost', 'file:///', 'javascript:void(0)', 42])
    assert.throws(() => ui.address(x), ui.Notice)
})
test('Sichere Seiten öffnen nur geschützte Verbindungen ins Tailnet', () => {
  for (const p of ['https:', 'file:'])
    assert.ok(ui.checkConnection('wss://office.qa.ts.net', loc(p)).tls)
  assert.throws(() => ui.checkConnection(server, loc('https:')), codeError('mixed'))
  assert.throws(() => ui.checkConnection(server, loc('http:')), codeError('origin'))
  assert.ok(ui.checkConnection(server, loc('file:')))
  assert.ok(ui.checkConnection(server, { protocol: 'http:', hostname: '127.0.0.1' }))
})
test('Eingaben aus Orca, Weblink und Code ergeben dasselbe Ziel', () => {
  for (const s of [
    code(),
    orca + code(),
    'orca://pair#' + code(),
    ui.nativeUrl(server) + '#pairing=' + encodeURIComponent(orca + code())
  ]) {
    const offer = ui.parseAccess(' ' + s + '\n')
    assert.equal(offer.endpoint, server + '/')
    assert.equal(offer.publicKeyB64, key)
    assert.equal(offer.scope, 'runtime')
  }
})
test('Eine direkte Mobile-Einladung behält ihre eigene Gerätekennung und den gebundenen Schlüssel', () => {
  const mobile = code({ scope: 'mobile', pairedDeviceId: 'phone-123' })
  for (const raw of [
    mobile,
    orca + mobile,
    'orca://pair#' + mobile,
    ui.nativeUrl(server) + '#pairing=' + mobile
  ]) {
    const offer = ui.parseAccess(raw)
    assert.equal(offer.scope, 'mobile')
    assert.equal(offer.pairedDeviceId, 'phone-123')
    assert.equal(offer.publicKeyB64, key)
    assert.equal(offer.endpoint, server + '/')
  }
})
test('Separater WSS-Zugang nur für ein passendes WS-Ziel von einer HTTPS-Seite', () => {
  const proxy = 'wss://station.qa.ts.net'
  assert.equal(ui.privateProxy(proxy, server, loc('https:')).url, proxy + '/')
  for (const alt of [
    'ws://station.qa.ts.net',
    'wss://127.0.0.1',
    'wss://site.invalid',
    'wss://station.qa.ts.net/?key=123',
    'wss://100.64.10.17'
  ])
    assert.throws(() => ui.privateProxy(alt, server, loc('https:')), ui.Notice)
  for (const source of ['ws://localhost:9000', 'ws://another.qa.ts.net', proxy])
    assert.throws(() => ui.privateProxy(proxy, source, loc('https:')), ui.Notice)
  assert.throws(() => ui.privateProxy(proxy, server, loc('file:')), ui.Notice)
})
test('Unvollständige Mobile-Codes, ungeeignete und übergroße Einladungen verwerfen', () => {
  for (const x of [
    code({ v: 1 }),
    code({ scope: 'mobile' }),
    code({ scope: 'mobile', pairedDeviceId: 'wrong path' }),
    code({ scope: 'mobile', pairedDeviceId: 'a'.repeat(129) }),
    code({ scope: 'mobile', pairedDeviceId: 'dev1', endpoint: 'relay://example.invalid' }),
    code({ scope: 'other' }),
    code({ scope: undefined }),
    code({ deviceToken: '' }),
    code({ publicKeyB64: 'bad' }),
    code({ deviceToken: 'a b' }),
    code({ endpoint: 'ws://example.invalid' }),
    'a'.repeat(ui.MAX_INPUT + 1),
    orca + 'nichts',
    orca + code() + '&again=1',
    orca + code() + '#anchor',
    'orca://pairing?code=' + code(),
    'http://localhost/web-index.html#pairing=' + code(),
    'http://100.64.10.17:6768/other#pairing=' + code()
  ]) {
    assert.throws(() => ui.parseAccess(x), ui.Notice)
  }
})

test('Gerätenamen bleiben erkennbar und eindeutig', () => {
  assert.equal(ui.checkAlias(' Düne '), 'Düne')
  for (const v of ['', '/tmp', 'a'.repeat(49), 'Nord\u202EWest', '<b>', 'Nord/West', 'NORD'])
    assert.throws(() => ui.checkAlias(v, [{ name: 'Nord', id: '1' }]), ui.Notice)
  for (const x of [code(), orca + code(), JSON.stringify({ deviceToken: 'test' }), '#pairing=' + code()])
    assert.equal(ui.hasSecrets(x), true)
  assert.ok(!ui.hasSecrets('Normale Nachricht mit Umlauten.'))
})
test('Datensatz enthält keine Zugangsdaten und verbindet Identität und Adresse', () => {
  const values = new Map(),
    storage = { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  try {
    const row = ui.newRecord(ui.parseAccess(code()), 'Lokale Probe')
    ui.updateDevice({ ...row, deviceToken: 'NICHT SPEICHERN' }, { create: true })
    assert.deepEqual(ui.loadDevices(), [row])
    assert.doesNotMatch(storage.getItem(ui.CONFIG), /deviceToken|NICHT SPEICHERN|orca:\/\//)
    assert.throws(() => ui.updateDevice({ ...row, revision: row.revision + 1 }), ui.Notice)
    assert.throws(() => ui.updateDevice({ ...row, endpoint: 'ws://localhost:3/' }), ui.Notice)
    assert.throws(
      () => ui.updateDevice({ ...row, id: ui.uid(), name: 'Anders' }, { create: true }),
      ui.Notice
    )
    ui.updateDevice({ ...row, name: 'Umbenannt' })
    assert.equal(ui.loadDevices()[0].name, 'Umbenannt')
    ui.updateDevice(row, { remove: true })
    assert.deepEqual(ui.loadDevices(), [])
    storage.setItem(ui.CONFIG, 'nicht lesbar')
    assert.throws(() => ui.loadDevices(), codeError('store'))
    assert.equal(storage.getItem(ui.CONFIG), 'nicht lesbar')
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }
})
test('Die Freigabe endet dauerhaft bei Sperre, Hostwechsel oder Wiederverbindung', () => {
  for (const change of [
    (p) => p.serial++,
    (p) => p.epoch++,
    (p) => {
      p.status = { runtimeId: 'andere' }
    },
    (p) => {
      p.ready = false
    },
    (p) => {
      ui.markLocked(p)
      ui.authorize(p)
    }
  ]) {
    const p = { serial: 2, epoch: 1, status: { runtimeId: 'test' }, ready: true, locked: true }
    assert.throws(() => ui.checkMutation(p), codeError('locked'))
    ui.authorize(p)
    const guard = ui.checkMutation(p)
    guard()
    change(p)
    assert.throws(guard, codeError('cancelled'))
  }
})
test('Gleiche Anzeigenamen oder doppelte Kennungen führen nicht zum falschen Terminal', async () => {
  const base = {
    handle: 'h',
    worktreeId: 'repo',
    title: 'Gleich',
    incarnationId: 'einmal',
    ptyId: 'p1',
    leafId: 'L'
  }
  const p = { read: async () => ({ terminals: [base] }) }
  assert.equal(await ui.checkTerm(p, base, () => {}), base)
  for (const change of [
    { worktreeId: 'andere' },
    { ptyId: 'p2' },
    { incarnationId: 'erneuert' },
    { handle: 'x' }
  ]) {
    await assert.rejects(
      ui.checkTerm(p, { ...base, ...change }, () => {}),
      codeError('conflict')
    )
  }
  const same = ui.normalize({ terms: [base, { ...base, ptyId: 'erneuert' }] })
  assert.ok(same.terms.every((t) => t.ambiguous))
  assert.throws(() => ui.termParams(same.terms[0]), ui.Notice)
  const one = ui.normalize({
    terms: [base],
    tabs: { snapshots: [{ tabs: [{ ...base, type: 'terminal', customTitle: 'Nordlicht' }] }] }
  })
  assert.equal(ui.termTitle(one.terms[0]), 'Nordlicht')
})
test('Orca muss die tatsächliche Übergabe an das Terminal bestätigen', () => {
  assert.ok(ui.checkSend({ send: { accepted: true, writeSettlement: { outcome: 'accepted' } } }))
  for (const send of [
    null,
    { accepted: true },
    { accepted: true, writeSettlement: { outcome: 'unverifiable' } }
  ])
    assert.throws(() => ui.checkSend({ send }), codeError('uncertain'))
  assert.throws(() => ui.checkSend({ accepted: false }), codeError('refused'))
})
function peerWith(call) {
  const p = new ui.Remote({ id: 'test', name: 'Probe' })
  p.aborter = new AbortController()
  p.phase = 'ready'
  p.epoch = 3
  p.client = { state: 'connected', connectionEpoch: 3, call }
  p.status = { runtimeId: 'runtime' }
  return p
}
test('Nur zugelassene Methoden, Schreiben nur mit Freigabe', async () => {
  let count = 0
  const p = peerWith(async (_name, _params, { expectedConnectionEpoch }) => {
    count++
    assert.equal(expectedConnectionEpoch, 3)
    return { ok: true, result: { done: true } }
  })
  await assert.rejects(p.read('terminal.send', {}), ui.Notice)
  await assert.rejects(p.send('terminal.send', {}), codeError('locked'))
  ui.authorize(p)
  await assert.rejects(p.send('status.get', {}), ui.Notice)
  await assert.rejects(p.send('unknown', {}), ui.Notice)
  assert.equal(count, 0)
  assert.deepEqual(await p.read('repo.list'), { done: true })
  assert.deepEqual(await p.send('terminal.send'), { done: true })
  assert.equal(count, 2)
})
test('Kein automatischer zweiter Versuch bei fehlender oder veralteter Bestätigung', async () => {
  for (const fail of [
    () => {
      throw Error('offline')
    },
    () => ({ ok: false, error: { code: 'timeout' } }),
    () => ({ ok: true, _meta: { runtimeId: 'unbekannt' } })
  ]) {
    let count = 0
    const p = peerWith(async (_cmd, _params, { onDispatched }) => {
      count++
      onDispatched()
      return fail()
    })
    ui.authorize(p)
    await assert.rejects(p.send('agentSession.cancel', {}), codeError('uncertain'))
    assert.equal(count, 1)
  }
})
test('Legitime Serverablehnung ist von Verbindungsabriss zu unterscheiden', async () => {
  const p = peerWith(async (_cmd, _params, { onDispatched }) => {
    onDispatched()
    return { ok: false, error: { code: 'permission_denied' } }
  })
  ui.authorize(p)
  await assert.rejects(p.send('agent.launch'), codeError('permission_denied'))
  assert.throws(
    () => ui.resultMessage({ ok: false, refusal: { code: 'stale_session' } }),
    codeError('refused')
  )
  assert.throws(() => ui.resultMessage({}), codeError('uncertain'))
})
test('Nachrichten und Antworten verwenden Orcas jeweilige Vorgangsbezeichnung', () => {
  const fields = { expectedRevision: 3, itemId: 'q', optionId: 'o1' }
  for (const [method, kind] of [
    ['send', 'send'],
    ['cancel', 'cancel'],
    ['respondToQuestion', 'respondTo:question'],
    ['respondToApproval', 'respondTo:approval']
  ]) {
    const id = 'example-session'
    const { envelope } = ui.envelope(id, 4, 'agentSession.' + method, fields, 1700000000500)
    const digest = createHash('sha256')
      .update(JSON.stringify({ fields, method: 'agentSession.' + kind, sessionId: id }))
      .digest('hex')
    assert.equal(envelope.payloadFingerprint, digest)
    assert.match(envelope.clientOperationId, /^1700000000500-[0-9a-f]{32}$/)
    assert.equal(envelope.expectedRuntimeFence, 4)
  }
  assert.throws(() => ui.envelope('test', 0, 'agentSession.send', {}), ui.Notice)
})
test('Pfade bleiben innerhalb des Projekts, geschützte Dateien und Binärdaten gesperrt', () => {
  assert.ok(ui.allowedFile('test/Idee mit Platz.md'))
  for (const s of [
    '../abc',
    '/anderes',
    'test/..',
    './status',
    'test//Datei',
    'Abc\\demo',
    'a\u0000b',
    'test/.env.dev',
    'test/.git/config',
    '.ssh/id_ed25519',
    'keys/test.p12',
    '.kube/config',
    'a.mp4',
    'bild.jpeg',
    '.npmrc',
    'token.txt',
    'secret.json'
  ])
    assert.equal(ui.allowedFile(s), false, s)
  assert.equal(ui.absolutePath(' /Pfad mit Leerzeichen/Projekt '), '/Pfad mit Leerzeichen/Projekt')
  assert.equal(ui.absolutePath('C:\\Repos\\Kiesel'), 'C:\\Repos\\Kiesel')
  assert.throws(() => ui.absolutePath('/test/../anderes'), ui.Notice)
  for (const s of [
    '.branch',
    '--option',
    'unsafe/../x',
    'foo/.hidden',
    'bad name',
    'z/',
    '.lock',
    'foo.lock'
  ])
    assert.throws(() => ui.branchName(s), ui.Notice)
})
test('CRLF, UTF-8 und Dateigrößen werden beachtet', () => {
  assert.equal(ui.diskContent('A\r\n', 'B\nC\n'), 'B\r\nC\r\n')
  assert.equal(ui.diskContent('A\n', 'B\r\n'), 'B\n')
  assert.equal(ui.editable({ content: 'Äö\n', byteLength: 5 }), true)
  for (const info of [
    { content: 'X\nY\r\n' },
    { content: 'X\r' },
    { content: 'X', truncated: true },
    { content: 'Ä', byteLength: 1 },
    { content: '\uFEFFx' },
    { content: '\0' },
    { content: 'ü'.repeat(132000) }
  ])
    assert.equal(ui.editable(info), false)
  assert.equal(ui.sourceText('a\u202eb'), 'a⟦U+202E⟧b')
  assert.equal(ui.e('<h1>x & "y"'), '&lt;h1&gt;x &amp; &quot;y&quot;')
})
test('Bot-Rückfragen bleiben an genau einen Bot, eine Nummer und eine Kennung gebunden', () => {
  const x = {
    uid: 'a',
    number: 1,
    owner: { botId: 'bot' },
    version: 1,
    status: 'needs_you',
    question: { eventId: 'e4', text: 'Farbe?' }
  }
  assert.ok(ui.matchesJob(x, structuredClone(x), 'bot'))
  for (const change of [
    { uid: 'b' },
    { number: 2 },
    { owner: { botId: 'other' } },
    { number: '1' },
    { owner: null }
  ]) {
    assert.ok(!ui.matchesJob(x, { ...x, ...change }, 'bot'))
  }
  assert.ok(!ui.matchesJob(x, x, 'other'))
  assert.ok(!ui.matchesJob({}, undefined, ''))
})
test('Nur eine aktuelle, darstellbare Frage mit Empfangsbestätigung ist beantwortbar', () => {
  const scopes = ['bots.item-comment-request-id.v1', 'bots.item-comment-question-id.v1']
  const both = new Set(scopes),
    q = { eventId: 'e4', text: 'Farbe?' }
  const item = { uid: 'a', version: 7, question: q, status: 'needs_you' }
  assert.equal(ui.questionOf(item, both), q)
  assert.equal(ui.questionOf({ ...item, waitingAsk: 'e4' }, both), q)
  for (const scope of scopes) assert.equal(ui.questionOf(item, new Set([scope])), null)
  for (const changed of [
    { status: 'working' },
    { waitingAsk: 'e3' },
    { version: null },
    { question: null },
    ...[{ text: ' ' }, { eventId: 'fremd' }, { images: [{}] }].map((d) => ({ question: { ...q, ...d } }))
  ]) {
    assert.equal(ui.questionOf({ ...item, ...changed }, both), null)
  }
})
test('Lesemodus deckt alle schreibenden Oberflächenfunktionen ab', async () => {
  const p = peerWith(() => {
    throw Error('Unerwartete Übertragung')
  })
  for (const name of [
    'repo.add',
    'worktree.create',
    'worktree.set',
    'worktree.activate',
    'agent.launch',
    'session.tabs.activate',
    'agentSession.setOption',
    'agentSession.send',
    'agentSession.respondToQuestion',
    'agentSession.respondToApproval',
    'agentSession.cancel',
    'bots.items.owner.comment',
    'files.writeIfUnchanged',
    'terminal.create',
    'terminal.rename',
    'terminal.send',
    'terminal.close'
  ]) {
    await assert.rejects(p.send(name, {}), codeError('locked'))
    await assert.rejects(p.read(name, {}), ui.Notice)
  }
})

test('Ein fehlender Endpunkt auf Touch behält den letzten gemessenen Punkt', () => {
  const last = { clientX: 343, clientY: 130 }
  const end = { pointerType: 'touch', clientX: 0, clientY: 0 }
  assert.equal(ui.releasePoint(end, last), last)
  for (const changed of [{ pointerType: 'mouse' }, { clientY: 3 }, { clientX: 1 }]) {
    const point = { ...end, ...changed }
    assert.equal(ui.releasePoint(point, last), point)
  }
})
test('Chattaste richtet den Wechsel nur an den Host und wartet auf die richtige Sitzung', async () => {
  const raw = {
    kind: 'chat',
    agent: 'codex',
    paneKey: ui.chatPaneKey('abc'),
    orcaSessionId: '123',
    worktreeId: 'w'
  }
  const [agent] = ui.readAgents([raw])
  const tab = { id: 'tab-2', sessionId: 'abc', type: 'agent-session', agent: 'codex' }
  const snapshot = { worktree: 'w', tabs: [{ ...tab, id: 'tab-1', sessionId: 'def' }, tab] }
  const writes = []
  let latest = raw,
    frame = snapshot,
    active = 'tab-2'
  const peer = {
    async read(method, params) {
      if (method === 'agent.list') return [latest]
      assert.equal(method, 'session.tabs.list')
      assert.deepEqual(params, { worktree: 'id:w' })
      return frame
    },
    async send(method, params) {
      writes.push([method, params])
      if (method === 'worktree.activate')
        return { worktreeId: 'w', activated: true, hostWindow: 'requested' }
      return { ...frame, activeTabId: active }
    }
  }
  const tap = (guard = () => {}) => ui.focusAgent(peer, agent, guard)
  await tap()
  assert.deepEqual(writes, [
    ['worktree.activate', { worktree: 'id:w', navigation: 'host' }],
    ['session.tabs.activate', { worktree: 'id:w', tabId: 'tab-2', navigation: 'host', intent: 'user' }]
  ])
  for (const change of [{ worktreeId: 'z' }, { orcaSessionId: 'nachfolger' }, { agent: 'claude' }]) {
    latest = { ...raw, ...change }
    await assert.rejects(tap(), ui.Notice)
  }
  latest = raw
  for (const change of [
    { worktree: 'z' },
    { tabs: [tab, tab] },
    { tabs: [] },
    { tabs: [{ ...tab, agent: 'claude' }] }
  ]) {
    frame = { ...snapshot, ...change }
    await assert.rejects(tap(), ui.Notice)
  }
  frame = snapshot
  await assert.rejects(
    tap(() => {
      throw ui.cancelError()
    }),
    codeError('cancelled')
  )
  assert.equal(writes.length, 2)
  active = 'tab-1'
  await assert.rejects(tap(), ui.Notice)
  assert.equal(writes.length, 4)
  let step = 0
  await assert.rejects(
    tap(() => {
      if (++step === 2) throw ui.cancelError()
    }),
    codeError('cancelled')
  )
  assert.equal(writes.length, 5)
  assert.equal(writes.at(-1)[0], 'worktree.activate')
  peer.status = { headless: true }
  active = 'tab-2'
  await tap()
  assert.equal(writes.length, 6)
  assert.equal(writes.at(-1)[0], 'session.tabs.activate')
})
test('Terminaltaste folgt nur dem eindeutigen, aktuell bestätigten Terminal', async () => {
  const raw = {
    kind: 'terminal',
    agent: 'claude',
    paneKey: 'pane',
    orcaSessionId: 't1',
    worktreeId: 'folder:p'
  }
  const [agent] = ui.readAgents([raw])
  const target = { type: 'terminal', id: 'tab', ptyId: 'pty', incarnationId: 'inc', leafId: 'leaf' }
  const term = { ...target, worktreeId: raw.worktreeId, paneKey: raw.paneKey }
  const frame = { worktree: raw.worktreeId, tabs: [target] }
  let terms = [term],
    count = 0
  const peer = {
    async read(name, params) {
      if (name === 'agent.list') return [raw]
      if (name === 'session.tabs.list') return frame
      assert.equal(name, 'terminal.list')
      assert.equal(params.requireFreshPtyLiveness, true)
      return { terminals: terms }
    },
    async send(name, params) {
      assert.equal(name, 'session.tabs.activate')
      assert.deepEqual(params, {
        worktree: 'id:folder:p',
        tabId: 'tab',
        leafId: 'leaf',
        navigation: 'host',
        intent: 'user'
      })
      count++
      return { ...frame, activeTabId: 'tab' }
    }
  }
  const tap = () => ui.focusAgent(peer, agent, () => {})
  assert.match(await tap(), /Ordner/)
  for (const key of ['ptyId', 'incarnationId', 'leafId', 'paneKey', 'worktreeId']) {
    terms = [{ ...term, [key]: 'anders' }]
    await assert.rejects(tap(), ui.Notice)
  }
  terms = [term, term]
  await assert.rejects(tap(), ui.Notice)
  assert.equal(count, 1)
})
test('Ein leerer Chat bekommt nur mit bestätigtem Tab ein Ziel und keinen Auftrag', async () => {
  const raw = {
    kind: 'chat',
    agent: 'codex',
    paneKey: ui.chatPaneKey('old'),
    orcaSessionId: 'old',
    worktreeId: 'w'
  }
  const [source] = ui.readAgents([raw])
  const tab = { type: 'agent-session', id: 't2', sessionId: 'new', agent: 'codex' }
  let tabs = [tab],
    rows = [raw],
    id = 'new'
  const peer = {
    async read(name) {
      if (name === 'agent.list') return rows
      assert.equal(name, 'session.tabs.listAll')
      return { snapshots: [{ worktree: 'w', tabs }] }
    },
    async send(name, p) {
      assert.equal(name, 'agent.launch')
      assert.equal('prompt' in p, false)
      assert.equal(p.agent, 'codex')
      assert.equal(p.surface, 'chat')
      assert.deepEqual(p.target, { kind: 'existing', worktree: 'id:w' })
      return { worktreeId: 'w', outcome: { kind: 'structured', sessionId: id } }
    }
  }
  const create = () => ui.emptyChat(peer, source, () => {})
  const next = await create()
  await ui.verifyAgent(peer, next)
  for (tabs of [[], [tab, tab], [{ ...tab, agent: 'claude' }], [{ ...tab, sessionId: 'old' }]])
    await assert.rejects(ui.verifyAgent(peer, next), ui.Notice)
  tabs = [tab]
  rows = [raw, { ...raw, paneKey: ui.chatPaneKey('new'), orcaSessionId: 'new', title: 'Aktiv' }]
  const list = await ui.currentAgents(peer, [next])
  assert.equal(list.length, 2)
  assert.equal(ui.binding(list[1]), ui.binding(next))
  assert.equal(list[1].title, 'Aktiv')
  rows[1].worktreeId = 'x'
  await assert.rejects(ui.verifyAgent(peer, next), ui.Notice)
  id = 'old'
  await assert.rejects(create(), ui.Notice)
})
test('Tasten bleiben bei ihrer Sitzung, auch bei gleicher Überschrift, neuer Reihenfolge oder doppelter ID', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({
    id: 'r' + i,
    session: 's' + i,
    title: 'Projekt',
    worktreeId: 'p1',
    kind: 'chat',
    state: i === 19 ? 'blocked' : 'working'
  }))
  const pad = ui.makeDeck([{ ...rows[4], ambiguous: true }, ...rows])
  assert.equal(pad.slots.length, 18)
  assert.equal(pad.slots[0], ui.binding(rows[19]))
  assert.equal(pad.slots[0], ui.binding({ ...rows[19], title: 'Jetzt anders' }))
  assert.notEqual(pad.slots[0], ui.binding({ ...rows[19], session: 'anders' }))
  assert.notEqual(pad.slots[0], ui.binding({ ...rows[19], worktreeId: 'p2' }))
  ui.assign(pad, 17, ui.binding(rows[19]))
  assert.equal(ui.code(17), 'C6')
  assert.equal(pad.slots[0], ui.binding(rows[16]))
  assert.equal(pad.slots[17], ui.binding(rows[19]))
  ui.assign(pad, 17, null)
  assert.equal(pad.slots[17], null)
  assert.throws(() => ui.assign(pad, -1, null), ui.Notice)
  const session = { orcaSessionId: 'one', kind: 'terminal' }
  assert.equal(ui.readAgents({ agents: [session, session] }).length, 0)
  assert.equal(ui.readAgents([session]).length, 1)
  assert.throws(() => ui.readAgents({}), ui.Notice)
})
test('Das Rad sendet nur ausdrücklich gewählte und noch verfügbare Modelloptionen', () => {
  const row = { id: 'host-model', efforts: [{ value: 'low' }, { value: 'high' }], defaultEffort: 'low' }
  const current = { model: row.id }
  const listing = { models: [row], current }
  const menu = ui.levels(listing),
    choice = { ...current, effort: 'high', previous: 'low' }
  assert.equal(menu.value, 'low')
  assert.throws(() => ui.verifyLevel({ ...menu, value: 'high' }, choice), ui.Notice)
  assert.doesNotThrow(() => ui.verifyLevel(menu, choice))
  for (const changed of [
    { modelsKnown: false },
    { current: { model: 'other' } },
    { current: { ...current, fallbackModel: 'other' } },
    { models: [row, row] },
    ...[
      { effortsKnown: false },
      { runningOnly: true },
      { efforts: [] },
      { efforts: [{ value: 'x\n' }] },
      { efforts: [{ value: 'low' }, { value: 'low' }] }
    ].map((extra) => ({ models: [{ ...row, ...extra }] }))
  ]) {
    const m = ui.levels({ ...listing, ...changed })
    assert.equal(m, null)
    assert.throws(() => ui.verifyLevel(m, choice), ui.Notice)
  }
  assert.throws(() => ui.verifyLevel({ ...menu, model: 'other' }, choice), ui.Notice)
  assert.throws(() => ui.verifyLevel({ ...menu, choices: ['low'] }, choice), ui.Notice)
})
test('Makros bleiben Text und akzeptieren keine Zugangsdaten oder mehrfach belegten Befehle', () => {
  const values = {}
  ui.defaults.forEach((v, i) => (values['key' + i] = v))
  ui.presets.forEach(([n, t], i) => {
    values['name' + i] = n
    values['text' + i] = t
  })
  assert.deepEqual(ui.settings(values), { keys: ui.defaults, texts: ui.presets })
  for (const changed of [
    { key0: '__proto__' },
    { key0: 'stop' },
    { name2: ' ' },
    { name1: 'a'.repeat(19) },
    { text1: ' ' },
    { text1: 'orca://pair?code=test' },
    { text2: '🌱'.repeat(1500) }
  ])
    assert.throws(() => ui.settings({ ...values, ...changed }), ui.Notice)
})

const arrangement = () =>
  Object.fromEntries(
    ui.pieces.map((id, i) => [id, [(i % 5) * 2000, Math.floor(i / 5) * 3100, 1900, 3000]])
  )
test('Alle 15 Tasten bewegen sich frei, bleiben im Feld und tauschen auf Wunsch ihre Plätze', () => {
  const boxes = arrangement()
  assert.equal(Object.keys(boxes).length, 15)
  assert.equal(ui.collisions(boxes).size, 0)
  const free = ui.drop(boxes, 's0', [20, 31, 1512, 1480], [800, 770])
  assert.deepEqual(free.s0, [20, 31, 1512, 1480])
  const moved = ui.drop(free, 's0', [2400, 600, 1512, 1480], [3000, 1500])
  assert.deepEqual(moved.s1, free.s0)
  assert.deepEqual(moved.s0, boxes.s1)
  assert.equal(ui.collisions(moved).size, 0)
  assert.deepEqual(ui.adjust([-30, 9999, 20, 2], 1000, 500), [0, 9120, 440, 880])
  assert.deepEqual(ui.adjust([1400, 3000, 10000, 9200], 1000, 500, true), [1400, 3000, 8600, 7000])
  assert.deepEqual(boxes.s0, [0, 0, 1900, 3000])
})
test('Nur Anordnungen, Kappen, Namen und erlaubte Befehle gelangen ins Layout', () => {
  const base = {
    name: 'Mobil',
    keys: ui.defaults,
    caps: { k0: { icon: 'Brain', tone: 'ice' } },
    hoch: arrangement()
  }
  const privateData = { deviceToken: 'privat', slots: ['privat'], texts: ['privat'], draft: 'privat' }
  assert.deepEqual(
    ui.validateLayout({ ...base, ...privateData, caps: { k0: { ...base.caps.k0, ...privateData } } }),
    base
  )
  assert.equal(Object.keys(ui.symbols).length, 32)
  for (const bad of [
    { name: '' },
    { name: 'orca://pair?code=test' },
    { name: 'a'.repeat(41) },
    { keys: ['__proto__', ...ui.defaults.slice(1)] },
    { keys: Array(5).fill('start') },
    { caps: { k0: { icon: 'constructor', tone: 'plain' } } },
    { caps: { s0: { icon: 'Eye', tone: 'mint' } } },
    { caps: { bank: { icon: 'Eye', tone: 'plain' } } },
    { caps: { k0: { icon: 'Bot', tone: '" onload=1' } } },
    { hoch: {} },
    ...[
      [0, 0, -1, 50],
      [10000, 0, 50, 5],
      [0, 0.4, 10, 10],
      [0, 0, 0, 1],
      [0, 1, 1, Infinity],
      base.hoch.s1
    ].map((s0) => ({ hoch: { ...base.hoch, s0 } }))
  ])
    assert.throws(() => ui.validateLayout({ ...base, ...bad }), ui.Notice)
})
test('Layoutkonflikte erhalten den fremden Stand und lassen Platz für eine eigene Kopie', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map([['orcaRemote.devices.1', 'Geräte']])
  const store = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k)
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store })
  try {
    const a = ui.readLayouts(),
      save = { ...ui.automatic(), name: 'Reise', quer: arrangement() }
    const b = await ui.writeLayouts(a, { save }, () => true)
    assert.deepEqual(ui.selectedLayout(b), save)
    assert.equal(b.revision, 1)
    await assert.rejects(
      ui.writeLayouts(a, { save, replace: 'Reise' }, () => true),
      /anderen Tab/
    )
    await assert.rejects(
      ui.writeLayouts(b, { remove: 'Reise' }, () => false),
      /geschlossen/
    )
    const c = await ui.writeLayouts(a, { save: { ...save, name: 'Andere' } }, () => true)
    assert.deepEqual(
      c.items.map((x) => x.name),
      ['Reise', 'Andere']
    )
    await assert.rejects(
      ui.writeLayouts(c, { save: { ...save, name: 'reise' } }, () => true),
      /vergeben/
    )
    await assert.rejects(
      ui.writeLayouts(b, { remove: 'Reise' }, () => true),
      /anderen Tab/
    )
    const d = await ui.writeLayouts(c, { remove: 'Andere' }, () => true)
    assert.equal(ui.selectedLayout(d).name, '')
    assert.equal(d.items.length, 1)
    store.setItem('orcaRemote.layouts.1', '{')
    const bad = ui.readLayouts()
    assert.match(bad.error, /beschädigt/)
    await assert.rejects(
      ui.writeLayouts(bad, { save }, () => true),
      /beschädigt/
    )
    assert.equal(store.getItem('orcaRemote.layouts.1'), '{')
    assert.equal((await ui.writeLayouts(bad, { reset: true }, () => true)).items.length, 0)
    assert.equal(store.getItem('orcaRemote.devices.1'), 'Geräte')
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }
})

test('Layoutdateien behalten nur das geprüfte Schema und werden vor dem Lesen begrenzt', async () => {
  const x = {
    name: 'Atelier',
    keys: ui.defaults,
    caps: { s0: { icon: 'Star', tone: 'plain' } },
    quer: arrangement()
  }
  const file = ui.layoutFile({ ...x, deviceToken: 'privat' })
  assert.deepEqual(await ui.readLayoutFile(file), x)
  await assert.rejects(ui.readLayoutFile({ size: 16385, text: () => assert.fail('zu groß') }), /16 KiB/)
  const original = JSON.parse(await file.text())
  for (const content of [
    null,
    {},
    [],
    { ...original, format: 'fremd' },
    { ...original, token: 'aus' },
    { ...original, layout: { ...x, keys: ['start'] } },
    { ...original, layout: { ...x, deviceToken: 'aus' } },
    { ...original, layout: { ...x, caps: { s0: { ...x.caps.s0, code: 'aus' } } } }
  ]) {
    await assert.rejects(ui.readLayoutFile(new Blob([JSON.stringify(content)])), ui.Notice)
  }
})
