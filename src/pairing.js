import { parseWebPairingInput } from '../vendor/orca/src/renderer/src/web/pairing/web-pairing.ts'
import { detectWebDeviceKeySupport } from '../vendor/orca/src/renderer/src/web/runtime/security/web-device-key.ts'
import {
  createIndexedDbWebDeviceKeyStore,
  createMemoryWebDeviceKeyStore,
  webDeviceKeyId
} from '../vendor/orca/src/renderer/src/web/runtime/security/web-device-key-store.ts'
import {
  createWebRuntimeCredentialSource,
  MIGRATED_DEVICE_TOKEN_PREFIX
} from '../vendor/orca/src/renderer/src/web/runtime/security/web-runtime-credential-source.ts'
import { need, clean, Notice, uid, hasSecrets } from './support.js'

export const MAX_INPUT = 132096
export const CONFIG = 'orcaRemote.devices.1'
const OLD = 'Die gespeicherte Kopplung ist nicht mehr verfügbar. Erstelle einen neuen Zugangslink.'
const BAD =
  'Das ist kein vollständiger Orca-Zugangslink. Kopiere in Orca den Link für ein anderes Gerät.'
const BAD_ADDRESS =
  'Verwende einen Tailscale-Link mit 100.64–100.127, Tailscale-IPv6 oder einem vollständigen .ts.net-Namen. Für Tests am selben Rechner geht auch localhost.'
const NAME_BAD =
  'Gib diesem Rechner einen kurzen, eindeutigen Namen. Verwende dafür keinen Code oder Link.'
export function hostType(hostname) {
  const h = hostname.toLowerCase()
  if (h === 'localhost' || h === '[::1]' || h === '127.0.0.1') return 'Lokal'
  const ipv4 = h.split('.')
  if (
    /^100\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h) &&
    ipv4.every((x) => Number(x) <= 255 && String(Number(x)) === x) &&
    +ipv4[1] >= 64 &&
    +ipv4[1] <= 127
  )
    return 'Tailscale'
  if (/^\[fd7a:115c:a1e0:[0-9a-f:]+\]$/.test(h)) return 'Tailscale IPv6'
  if (h.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}ts\.net$/.test(h))
    return 'MagicDNS'
  return null
}
export function address(value) {
  need(typeof value === 'string' && value.length <= 512, BAD_ADDRESS)
  let u
  try {
    u = new URL(value)
  } catch {
    throw new Notice(BAD_ADDRESS)
  }
  const type = hostType(u.hostname)
  // Avoid surprising URL coercions like shortened IPv4, a dangling colon, or encoded host labels.
  const authority = /^wss?:\/\/(\[[a-fA-F:\d]+\]|[\w.-]+)(?::([1-9]\d{0,4}))?(?:\/|$)/.exec(value)
  need(
    authority &&
      (type === 'Tailscale IPv6' || u.hostname === '[::1]'
        ? authority[1].startsWith('[')
        : authority[1].toLowerCase() === u.hostname),
    BAD_ADDRESS
  )
  need(
    type &&
      /^wss?:\/\//.test(value) &&
      ['ws:', 'wss:'].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash,
    BAD_ADDRESS
  )
  need(
    !/[\s\\?#%@"'<>\x00-\x1f]/u.test(value) &&
      !value.includes('..') &&
      !value.includes('/./') &&
      u.pathname.length <= 160 &&
      /^\/[\w./-]*$/.test(u.pathname) &&
      !u.pathname.includes('//'),
    BAD_ADDRESS
  )
  need(!u.port || Number(u.port) > 0, BAD_ADDRESS)
  return {
    url: u.href,
    type,
    host: u.host,
    hostName: u.hostname,
    port: u.port || (u.protocol === 'wss:' ? '443' : '80'),
    tls: u.protocol === 'wss:',
    display: u.host + (u.pathname !== '/' ? u.pathname : '')
  }
}
export function originOK(loc = location) {
  if (loc.protocol === 'file:' || loc.protocol === 'https:') return true
  return loc.protocol === 'http:' && hostType(loc.hostname) === 'Lokal'
}
export function checkConnection(endpoint, loc = location) {
  const a = address(endpoint)
  need(
    originOK(loc),
    'Öffne die heruntergeladene HTML-Datei lokal oder verwende HTTPS im eigenen Tailnet.',
    'origin'
  )
  need(
    !(loc.protocol === 'https:' && !a.tls && a.type !== 'Lokal'),
    'Diese HTTPS-Seite braucht einen sicheren WSS-Zielzugang. Erstelle auf dem Rechner einen passenden Link oder öffne die HTML-Datei lokal.',
    'mixed'
  )
  return a
}
// An HTTPS page cannot dial an unencrypted remote WebSocket. Accept only the
// user's explicitly configured Tailnet TLS endpoint, never a URL from a QR extension.
export function privateProxy(value, original, loc = location) {
  const target = address(original)
  need(
    loc.protocol === 'https:' && !target.tls && target.type !== 'Lokal',
    'Für diesen Zugang ist keine alternative WSS-Adresse vorgesehen.'
  )
  const server = address(String(value || '').trim())
  need(
    server.type === 'MagicDNS' && server.tls,
    'Verwende die eingerichtete WSS-Adresse im eigenen Tailnet, zum Beispiel wss://rechner.team.ts.net.'
  )
  if (target.type === 'MagicDNS')
    need(target.hostName === server.hostName, 'Der Rechnername muss mit dem im QR-Code übereinstimmen.')
  return server
}
export function nativeUrl(endpoint) {
  const a = address(endpoint)
  const u = new URL(a.url)
  u.protocol = a.tls ? 'https:' : 'http:'
  u.pathname = u.pathname.replace(/\/$/, '') + '/web-index.html'
  return u.href
}
export function validKey(value) {
  try {
    return (
      typeof value === 'string' &&
      value.length === 44 &&
      atob(value).length === 32 &&
      btoa(atob(value)) === value
    )
  } catch {
    return false
  }
}
export function parseAccess(raw) {
  let value = String(raw || '').trim(),
    outer = null
  need(value && value.length <= MAX_INPUT, BAD)
  if (/^https?:\/\//i.test(value)) {
    try {
      outer = new URL(value)
      const params = new URLSearchParams(outer.hash.slice(1))
      need(
        params.size === 1 &&
          params.has('pairing') &&
          !outer.search &&
          !outer.username &&
          !outer.password,
        BAD
      )
      value = params.get('pairing')
    } catch {
      throw new Notice(BAD)
    }
  }
  need(value && !/\s/u.test(value), BAD)
  if (/^orca:/i.test(value)) {
    let u
    try {
      u = new URL(value)
    } catch {
      throw new Notice(BAD)
    }
    need(
      !u.username &&
        !u.password &&
        !u.port &&
        ((u.searchParams.size === 1 && u.searchParams.has('code') && !u.hash) || (!u.search && u.hash)),
      BAD
    )
  }
  const offer = parseWebPairingInput(value)
  need(
    offer &&
      validKey(offer.publicKeyB64) &&
      offer.deviceToken.length <= 65536 &&
      !/[\s\x00-\x1f]/.test(offer.deviceToken) &&
      !offer.deviceToken.startsWith(MIGRATED_DEVICE_TOKEN_PREFIX),
    BAD
  )
  need(
    offer.scope === 'runtime' || offer.scope === 'mobile',
    'Dieser Code enthält keine eindeutige Orca-Freigabe. Erstelle einen neuen Zugang in Orca.'
  )
  // Orca's direct mobile offers identify the paired device. No scope conversion
  // or relay fallback. The host remains the authority for every operation.
  if (offer.scope === 'mobile') {
    need(
      /^[A-Za-z0-9._:-]{1,128}$/.test(offer.pairedDeviceId || ''),
      'Die Mobile-Einladung enthält keine gültige Gerätekennung. Zeige in Orca einen neuen QR-Code an.'
    )
    need(
      /^wss?:\/\//.test(offer.endpoint),
      'Dieser Mobile-Code hat kein direktes Ziel. Wähle in Orca die Tailscale-Adresse für eine lokale Verbindung ohne Relay.'
    )
  }
  const a = address(offer.endpoint)
  if (outer)
    need(
      outer.origin === new URL(nativeUrl(a.url)).origin &&
        outer.pathname === new URL(nativeUrl(a.url)).pathname,
      'Webadresse und Gerät im Link stimmen nicht überein. Kopiere den ursprünglichen Orca-Zugangslink.'
    )
  return { ...offer, endpoint: a.url }
}
export function checkAlias(value, known = [], except = '') {
  const label = clean(value, 49)
  need(
    label &&
      label === value.trim() &&
      label.length <= 48 &&
      !hasSecrets(label) &&
      !/[:/\\<>]/.test(label),
    NAME_BAD
  )
  need(
    !known.some(
      (r) => r.id !== except && r.name.localeCompare(label, 'de', { sensitivity: 'base' }) === 0
    ),
    'Diesen Namen verwendet bereits ein anderer Rechner. Wähle einen eigenen Namen.'
  )
  return label
}
export function proposeName(offer, names) {
  const a = address(offer.endpoint)
  const n =
    a.type === 'MagicDNS' ? a.hostName.split('.')[0] : a.type === 'Lokal' ? 'Lokaler Rechner' : 'Rechner'
  let label = n.slice(0, 39),
    i = 1
  while (names.some((r) => r.name.toLowerCase() === label.toLowerCase()))
    label = n.slice(0, 39) + ' ' + ++i
  return label
}
export async function identity(key) {
  const bin = Uint8Array.from(atob(key), (ch) => ch.charCodeAt(0))
  if (!crypto.subtle) return { label: 'Öffentlicher Schlüssel', text: key }
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', bin))
  return {
    label: 'Fingerabdruck · SHA-256',
    text: [...bytes]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .match(/.{4}/g)
      .join(' ')
  }
}
export async function probeStore() {
  let store,
    db = false,
    local = false,
    support
  try {
    const k = CONFIG + '.probe.' + uid()
    localStorage.setItem(k, '1')
    local = localStorage.getItem(k) === '1'
    localStorage.removeItem(k)
  } catch {}
  try {
    store = createIndexedDbWebDeviceKeyStore(indexedDB)
    const id = 'orcaRemote-probe-' + uid()
    await store.get(id)
    db = true
    support = await detectWebDeviceKeySupport({
      isSecureContext: window.isSecureContext,
      crypto: window.crypto,
      indexedDB: window.indexedDB
    })
    if (local && support === 'persistent') {
      const k = await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify'])
      const value = {
        id,
        state: 'pending',
        privateKey: k.privateKey,
        publicKeyB64: btoa(
          String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)))
        )
      }
      try {
        need(await store.add(value), OLD)
        const saved = await store.get(id)
        need(saved?.privateKey?.type === 'private' && !saved.privateKey.extractable, OLD)
        const sample = new TextEncoder().encode('Orca Remote HTML · lokale Speicherprüfung')
        const signature = await crypto.subtle.sign('Ed25519', saved.privateKey, sample)
        need(await crypto.subtle.verify('Ed25519', k.publicKey, signature, sample), OLD)
      } finally {
        await store.remove(id)
      }
    }
  } catch {
    support = 'session-no-ed25519'
  }
  return {
    store: store || createMemoryWebDeviceKeyStore(),
    persistent: db && local && support === 'persistent',
    db,
    local,
    support
  }
}
const validId = (s) => typeof s === 'string' && /^[a-f0-9-]{32,40}$/.test(s)
export function sanitizeRecord(r) {
  need(
    validId(r?.id) && validKey(r.publicKeyB64) && Number.isSafeInteger(r.revision) && r.revision > 0,
    OLD
  )
  return {
    id: r.id,
    name: checkAlias(r.name),
    endpoint: address(r.endpoint).url,
    publicKeyB64: r.publicKeyB64,
    revision: r.revision
  }
}
export function loadDevices() {
  let raw
  try {
    raw = localStorage.getItem(CONFIG)
  } catch {
    return []
  }
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    need(Array.isArray(arr) && arr.length <= 100, OLD)
    const records = arr.map(sanitizeRecord)
    need(
      new Set(records.map((x) => x.id)).size === records.length &&
        new Set(records.map((x) => x.publicKeyB64)).size === records.length,
      OLD
    )
    for (const entry of records) checkAlias(entry.name, records, entry.id)
    return records
  } catch {
    throw new Notice(
      'Die lokale Geräteliste lässt sich nicht lesen. Sie bleibt bis zum bewussten Zurücksetzen unverändert.',
      'store'
    )
  }
}
export function updateDevice(record, { remove = false, create = false } = {}) {
  const row = sanitizeRecord(record)
  let list = loadDevices()
  const old = list.find((x) => x.id === row.id)
  if (!create && !remove) need(old, OLD)
  const index = old ? list.indexOf(old) : -1
  if (old)
    need(
      !create &&
        old.publicKeyB64 === row.publicKeyB64 &&
        old.revision === row.revision &&
        old.endpoint === row.endpoint,
      OLD
    )
  list = list.filter((x) => x.id !== row.id)
  if (!remove) {
    need(list.length < 100, 'In diesem Browser sind schon 100 Geräte gespeichert.')
    checkAlias(row.name, list)
    need(
      !list.some((x) => x.publicKeyB64 === row.publicKeyB64),
      'Für diesen Orca-Server ist bereits eine Kopplung gespeichert.'
    )
    if (old) list.splice(index, 0, row)
    else list.push(row)
  }
  try {
    const s = JSON.stringify(list)
    localStorage.setItem(CONFIG, s)
    need(localStorage.getItem(CONFIG) === s, OLD)
  } catch {
    throw new Notice(
      'Die Geräteliste konnte nicht gespeichert werden. Prüfe den lokalen Browserspeicher.',
      'store'
    )
  }
  return list
}
export function keyId(r) {
  return webDeviceKeyId(r.publicKeyB64, 'orca-remote-html:' + r.id)
}
export function newRecord(offer, name) {
  return sanitizeRecord({
    id: uid(),
    publicKeyB64: offer.publicKeyB64,
    endpoint: offer.endpoint,
    name,
    revision: Date.now()
  })
}
export async function openCredentials(record, offer, mode, capability, callbacks) {
  const save = mode === 'remember'
  const reconnect = !offer
  need(
    !save || capability.persistent,
    'Der Browser kann für diesen Zugriff keinen Geräteschlüssel speichern. Verwende eine einmalige Verbindung.'
  )
  const store = save ? capability.store : createMemoryWebDeviceKeyStore()
  if (reconnect) {
    need(save, OLD)
    const k = await store.get(keyId(record))
    need(
      k?.state === 'active' &&
        k.pairingRevision === record.revision &&
        k.deviceId &&
        k.privateKey?.extractable === false,
      OLD,
      'keygone'
    )
  }
  const environment = {
    environmentId: 'orca-remote-html:' + record.id,
    hostPublicKeyB64: record.publicKeyB64,
    pairingRevision: record.revision,
    deviceToken: offer?.deviceToken ?? MIGRATED_DEVICE_TOKEN_PREFIX + 'local',
    storage: save ? 'persisted' : 'session'
  }
  const credential = createWebRuntimeCredentialSource({
    environment,
    store,
    subtle: save ? crypto.subtle : null,
    support: save ? 'persistent' : 'session-no-ed25519',
    forgetStoredToken: () => {
      environment.deviceToken = MIGRATED_DEVICE_TOKEN_PREFIX + 'local'
      callbacks.paired(save)
    },
    forgetPairing: () => callbacks.revoked()
  })
  return credential
}

// Recovery is offered only for a corrupt list. Other Orca clients can use
// the same underlying database, so never clear an object store or database.
function broken(raw) {
  if (!raw || localStorage.getItem(CONFIG) !== raw) return false
  try {
    loadDevices()
    return false
  } catch (error) {
    return error?.code === 'store'
  }
}
export async function resetBrokenDevices(raw, cap) {
  const revised = 'Die Liste hat sich zwischenzeitlich geändert. Öffne sie erneut.'
  need(broken(raw), revised)
  need(
    cap?.db,
    'Der lokale Schlüsselspeicher ist nicht verfügbar. Versuche es nach einem Neustart des Browsers erneut.'
  )
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('orca-web-device-keys', 1)
    req.onerror = req.onblocked = () =>
      reject(
        new Notice('Der Schlüsselspeicher ist blockiert. Schließe andere geöffnete Fenster dieser App.')
      )
    req.onupgradeneeded = () => req.transaction.abort()
    req.onsuccess = () => resolve(req.result)
  })
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('keys', 'readwrite')
      const keys = tx.objectStore('keys')
      const req = keys.getAllKeys()
      tx.onabort = () =>
        reject(new Notice('Die Liste konnte nicht zurückgesetzt werden. Prüfe den lokalen Speicher.'))
      tx.oncomplete = resolve
      req.onsuccess = () => {
        if (!broken(raw)) return tx.abort()
        for (const id of req.result) {
          if (typeof id !== 'string') continue
          const parts = id.split('|orca-remote-html:')
          if (parts.length === 2 && validKey(parts[0]) && validId(parts[1])) keys.delete(id)
        }
      }
    })
    need(broken(raw), revised)
    localStorage.removeItem(CONFIG)
  } finally {
    db.close()
  }
}
