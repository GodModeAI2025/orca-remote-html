import { WebRuntimeClient } from '../vendor/orca/src/renderer/src/web/runtime/client/web-runtime-client.ts'
import { pairedRuntimeConnectionFromOffer } from '../vendor/orca/src/shared/remote-runtime/pairing/paired-runtime-connection.ts'
import { checkConnection, openCredentials, keyId, updateDevice } from './pairing.js'
import { Notice, need, clean, reason, cancelError, uid, say } from './support.js'

import { WEB_RUNTIME_CLIENT_CAPABILITIES } from '../vendor/orca/src/shared/remote-runtime/protocol/web-runtime-client-capabilities.ts'
import {
  AGENT_LAUNCH_RUNTIME_CAPABILITY,
  AGENT_LAUNCH_PROMPT_UNCONFIRMED_RUNTIME_CAPABILITY
} from '../vendor/orca/src/shared/agent-launch/contracts/agent-launch-runtime-capability.ts'

// Orca's web bundle doesn't declare the v2 result union. This client handles both a
// structured chat and a terminal, and never retries an unconfirmed prompt.
for (const capability of [
  AGENT_LAUNCH_RUNTIME_CAPABILITY,
  AGENT_LAUNCH_PROMPT_UNCONFIRMED_RUNTIME_CAPABILITY
]) {
  if (!WEB_RUNTIME_CLIENT_CAPABILITIES.includes(capability))
    WEB_RUNTIME_CLIENT_CAPABILITIES.push(capability)
}

const reads = new Set([
  'status.get',
  'repo.list',
  'worktree.ps',
  'worktree.list',
  'agent.list',
  'agent.read',
  'agent.show',
  'terminal.list',
  'terminal.read',
  'bots.list',
  'bots.chats',
  'bots.asks',
  'bots.items.owner.list',
  'bots.items.owner.show',
  'git.status',
  'git.diff',
  'files.readDir',
  'files.read',
  'agentSession.currentRequests',
  'agentSession.options',
  'agentSession.modelCatalog',
  'agentSession.history',
  'session.tabs.list',
  'session.tabs.listAll'
])
const writes = new Set([
  'terminal.create',
  'terminal.rename',
  'terminal.close',
  'terminal.send',
  'worktree.set',
  'worktree.activate',
  'worktree.create',
  'repo.add',
  'agent.launch',
  'session.tabs.activate',
  'agentSession.setOption',
  'agentSession.send',
  'agentSession.respondToQuestion',
  'agentSession.respondToApproval',
  'agentSession.cancel',
  'files.writeIfUnchanged',
  'bots.items.owner.comment'
])
const uncertain =
  'Die Bestätigung fehlt. Die Aktion kann bereits ausgeführt sein. Prüfe das Ergebnis vor einer erneuten Eingabe.'
const disconnected =
  'Das Gerät ist nicht verbunden. Prüfe Tailscale und ob Orca auf dem Rechner geöffnet ist.'
const joinError =
  'Orca antwortet nicht. Prüfe die Zieladresse, die Tailscale-Verbindung und die Freigabe auf dem Rechner.'
const failCode = (err) =>
  String(err?.reason || err?.code || '')
    .toLowerCase()
    .replace(/^rpc_/, '')
function rpcError(err) {
  let code = failCode(err)
  if (!/^[a-z0-9._-]{1,60}$/i.test(code)) code = ''
  const msg = String(err?.message || '').toLowerCase()
  if (msg === 'agent_launch_unsupported')
    return new Notice(
      'Die Orca-Version auf diesem Rechner unterstützt diesen Startweg nicht. Öffne den Agenten direkt in Orca.',
      'unsupported'
    )
  if (msg.includes('unknown method') || msg.includes('not implemented')) code = 'method_not_found'
  if (/timed? out|timeout/.test(msg + ' ' + code))
    return new Notice(reason('request_timeout'), 'request_timeout')
  if (/stale|conflict|changed on disk|disk_precondition|signature|mismatch/.test(msg + ' ' + code))
    return new Notice(
      'Der Stand auf dem Rechner hat sich geändert. Lade die Daten neu, bevor du fortfährst.',
      'conflict'
    )
  if (/not permitted|forbidden|permission denied|not allowed|access denied/.test(msg + ' ' + code))
    code = 'permission_denied'
  if (/agent is not installed|not installed|not available on this host/.test(msg))
    return new Notice('Der gewählte Agent ist auf diesem Rechner nicht verfügbar.', 'agent_missing')
  if (/not (a )?git (repo|worktree)|not git|not a repository/.test(msg))
    return new Notice('In diesem Ordner ist kein Git-Repository verfügbar.', 'git')
  if (/already exists|duplicate name|already in use/.test(msg))
    return new Notice(
      'Dieser Name ist auf dem Gerät bereits vergeben. Wähle einen anderen.',
      'duplicate'
    )
  if (/too large|too big|exceeds/.test(msg))
    return new Notice(
      'Der Inhalt ist für diese Übertragung zu groß. Öffne ihn direkt auf dem Rechner.',
      'too_large'
    )
  if (/not writable|cannot write|read.only/.test(msg))
    return new Notice('Der Rechner lässt hier keine Eingaben zu.', 'read_only')
  if (/not found|no such file|enoent/.test(msg))
    return new Notice(
      'Der Eintrag ist auf dem Rechner nicht mehr vorhanden. Aktualisiere die Ansicht.',
      'not_found'
    )
  return new Notice(
    typeof reason(code) === 'string'
      ? reason(code)
      : 'Orca hat die Anfrage abgelehnt' + (code ? ' (' + code + ')' : '') + '.',
    code || 'refused'
  )
}
function explain(err, first) {
  if (err instanceof Notice) return err
  const code = failCode(err)
  if (typeof reason(code) === 'string') return new Notice(reason(code), code)
  if (err?.name === 'AbortError') return cancelError()
  if (/private key|device key|no usable/.test(String(err?.message).toLowerCase()))
    return new Notice(
      'Der lokale Geräteschlüssel ist nicht verfügbar. Verbinde das Gerät neu.',
      'keygone'
    )
  if (err?.name === 'SecurityError' || /insecure|mixed.content/i.test(err?.message || ''))
    return new Notice(
      'Der Browser blockiert die Verbindung. Erlaube den lokalen Netzwerkzugriff oder nutze eine sichere WSS-Adresse.',
      'mixed'
    )
  return new Notice(first ? joinError : disconnected, 'offline')
}
const invalidAuth = (code) =>
  ['unauthorized', 'device-revoked', 'device-downgraded', 'insecure-origin', 'keygone'].includes(code)
export function makeStatus(data) {
  need(
    data && typeof data.runtimeId === 'string' && data.runtimeId,
    'Orca meldet keine gültige Laufzeitkennung.',
    'runtime'
  )
  return {
    runtimeId: data.runtimeId,
    machineName: clean(data.machineName, 140),
    appVersion: clean(data.appVersion, 45),
    platform: clean(data.hostPlatform, 33),
    graphStatus: clean(data.graphStatus, 48),
    headless: !!data.headlessServer,
    liveTabCount: Number.isSafeInteger(data.liveTabCount) ? data.liveTabCount : null,
    agentSessionsHidden: data.agentSessionsHidden === true,
    features: new Set(
      Array.isArray(data.capabilities) ? data.capabilities.filter((k) => typeof k === 'string') : []
    )
  }
}
export class Remote {
  constructor(record, notify) {
    this.record = record
    this.notify = notify
    this.phase = 'idle'
    this.mode = 'session'
    this.client = null
    this.saved = false
    this.ever = false
    this.serial = 0
    this.epoch = 0
    this.message = ''
    this.timer = 0
    this.latency = 0
    this.status = null
    this.locked = true
  }
  get id() {
    return this.record.id
  }
  get ready() {
    return (
      this.phase === 'ready' &&
      this.client?.state === 'connected' &&
      this.client.connectionEpoch === this.epoch &&
      !this.aborter?.signal.aborted
    )
  }
  state(phase, message = '') {
    if (this.phase === phase && this.message === message) return
    this.phase = phase
    this.message = message
    if (phase !== 'ready') this.locked = true
    this.notify?.(this)
  }
  async connect({ offer = null, mode, capability }) {
    this.close('idle', false)
    this.capability = capability
    this.mode = mode || 'remember'
    this.saved = !offer
    const serial = this.serial,
      record = this.record
    this.aborter = new AbortController()
    this.state('joining')
    this.stamp = Date.now()
    this.epoch = 0
    this.ever = false
    this.problem = ''
    this.fault = ''
    this.checking = false
    this.lastCheck = 0
    try {
      checkConnection(record.endpoint)
      const connection = pairedRuntimeConnectionFromOffer({
        endpoint: record.endpoint,
        publicKeyB64: record.publicKeyB64,
        deviceToken: offer?.deviceToken ?? '',
        pairedDeviceId: offer?.pairedDeviceId
      })
      const credential = await openCredentials(record, offer, this.mode, capability, {
        paired: (save) => {
          connection.credential.deviceToken = ''
          if (this.serial !== serial) {
            if (save) void capability.store.remove(keyId(record)).catch(() => {})
            return
          }
          if (save) {
            try {
              updateDevice(record, { create: true })
              this.saved = true
            } catch {
              this.problem =
                'Der Schlüssel wurde registriert, die Geräteliste konnte nicht gespeichert werden. Der Zugriff endet mit dem Trennen.'
            }
          }
        },
        revoked: () => {
          if (this.serial !== serial) return
          this.failed(new Notice(reason('device-revoked'), 'device-revoked'))
        }
      })
      if (this.serial !== serial) throw cancelError()
      this.client = new WebRuntimeClient(connection, {
        credential,
        allowKeyMigration: true,
        reconnect: true,
        assertCurrent: () => {
          if (this.serial !== serial) throw cancelError()
        }
      })
      this.timer = window.setInterval(() => this.pulse(), 480)
      const status = await this.probe(true)
      if (this.serial !== serial) throw cancelError()
      if (!this.saved && this.mode === 'remember' && !this.problem)
        this.problem =
          'Der Rechner hat keinen dauerhaften Geräteschlüssel angenommen. Diese Verbindung gilt nur bis zum Trennen.'
      this.accept(status)
      return this
    } catch (error) {
      if (this.serial !== serial) throw cancelError()
      const problem = explain(error, true)
      this.failed(problem)
      throw problem
    }
  }
  accept(status) {
    this.status = status
    this.lastSeen = Date.now()
    this.epoch = this.client.connectionEpoch
    this.ever = true
    this.state('ready')
  }
  failed(problem) {
    this.fault = problem.code
    this.close('idle', false)
    this.state(invalidAuth(problem.code) ? 'blocked' : 'failed', problem.message)
  }
  async probe(first = false) {
    const start = performance.now(),
      serial = this.serial
    const out = await this.client.call(
      'status.get',
      {},
      { timeoutMs: first ? 15500 : 5500, signal: this.aborter.signal }
    )
    if (this.serial !== serial) throw cancelError()
    if (!out?.ok) throw rpcError(out?.error)
    const status = makeStatus(out.result)
    this.latency = Math.max(1, Math.round(performance.now() - start))
    this.lastCheck = Date.now()
    return status
  }
  async pulse(force = false) {
    const client = this.client,
      serial = this.serial
    if (!client) return
    if (client.state === 'auth-failed')
      return this.failed(new Notice(reason('unauthorized'), 'unauthorized'))
    if (!this.ever) return
    if (!this.ready && this.phase === 'ready') {
      this.stamp = Date.now()
      this.state('retry', 'Die Verbindung wird wiederhergestellt. Die Steuerung bleibt gesperrt.')
    }
    if (this.phase === 'retry' && Date.now() - this.stamp > 60000)
      return this.failed(new Notice(disconnected, 'offline'))
    if (
      client.state !== 'connected' ||
      this.checking ||
      (!force && this.ready && Date.now() - this.lastCheck < 30000)
    )
      return
    this.checking = true
    try {
      const status = await this.probe()
      if (this.serial !== serial) return
      if (this.ready && this.status?.runtimeId !== status.runtimeId)
        this.state('retry', 'Orca wurde neu gestartet.')
      this.accept(status)
      this.onPing?.()
    } catch (e) {
      if (serial !== this.serial) return
      const problem = explain(e, false)
      if (invalidAuth(problem.code)) this.failed(problem)
      else if (this.phase === 'ready') {
        this.stamp = Date.now()
        this.state('retry', problem.message)
      }
    } finally {
      if (serial === this.serial) this.checking = false
    }
  }
  close(phase = 'idle', notify = true) {
    ++this.serial
    this.locked = true
    this.epoch = 0
    this.status = null
    this.aborter?.abort()
    this.aborter = null
    clearInterval(this.timer)
    this.timer = 0
    this.client?.close()
    this.client = null
    this.ever = false
    if (this.mode === 'remember' && !this.saved && this.capability)
      void this.capability.store.remove(keyId(this.record)).catch(() => {})
    if (notify) this.state(phase)
    else this.phase = phase
  }
  async run(method, params, options, mutate) {
    need((mutate ? writes : reads).has(method), 'Diese Aktion ist für diese Oberfläche nicht verfügbar.')
    need(this.ready, disconnected, 'offline')
    if (mutate) need(!this.locked, 'Schalte die Steuerung für diesen Rechner zuerst frei.', 'locked')
    const serial = this.serial,
      epoch = this.epoch,
      client = this.client
    const guard = () => this.ready && this.serial === serial && this.epoch === epoch
    let sent = false
    try {
      const out = await client.call(method, params ?? {}, {
        signal: this.aborter.signal,
        expectedConnectionEpoch: epoch,
        timeoutMs: options?.timeout || 12000,
        onDispatched: () => {
          sent = true
        }
      })
      if (!guard() || (out?._meta?.runtimeId && out._meta.runtimeId !== this.status.runtimeId))
        throw cancelError()
      if (!out?.ok) throw rpcError(out?.error)
      return out.result
    } catch (error) {
      if (
        mutate &&
        sent &&
        (!(error instanceof Notice) ||
          [
            'cancelled',
            'request_timeout',
            'timeout',
            'offline',
            'connection_lost',
            'transport_error',
            'unknown_outcome'
          ].includes(error.code))
      )
        throw new Notice(this.record.name + ' · ' + uncertain, 'uncertain', true)
      const issue = explain(error, false)
      if (guard() && invalidAuth(issue.code)) this.failed(issue)
      throw issue
    }
  }
  read(method, params, options) {
    return this.run(method, params, options, false)
  }
  send(method, params, options) {
    return this.run(method, params, options, true)
  }
  async stream(terminal, callbacks, signal) {
    need(this.ready, disconnected)
    const serial = this.serial,
      epoch = this.epoch,
      id = 'html-' + uid()
    const check = () => !signal.aborted && this.ready && this.serial === serial && this.epoch === epoch
    const params = { terminal, client: { id, type: 'desktop' }, snapshotByteBudget: 256000 }
    const onError = () => {
      if (check()) callbacks.error?.()
    }
    try {
      const handle = await this.client.subscribe(
        'terminal.subscribe',
        params,
        {
          onResponse: (r) => {
            if (check()) {
              if (r.ok) callbacks.data(r.result)
              else onError()
            }
          },
          onError,
          onClose: onError,
          onTransportInterrupted: onError
        },
        {
          signal,
          timeoutMs: 10000,
          expectedEnvironmentRuntimeId: this.status.runtimeId,
          assertCurrent: () => {
            if (!check()) throw cancelError()
          },
          buildUnsubscribe: (_, requestId) => ({
            method: 'terminal.unsubscribe',
            params: { subscriptionId: terminal + ':' + id, client: { id }, requestId }
          })
        }
      )
      const stop = () => handle.unsubscribe()
      if (!check()) stop()
      else signal.addEventListener('abort', stop, { once: true })
      return stop
    } catch (error) {
      if (check()) throw new Notice(say(explain(error, false)), 'unavailable')
    }
  }
}
