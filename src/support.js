// UI text, names and identifiers. Never put a server-supplied string into live HTML.
export const $ = (selector, node = document) => node.querySelector(selector)
export const $$ = (selector, node = document) => Array.from(node.querySelectorAll(selector))
export const e = (value) =>
  String(value ?? '').replace(
    /[<>"'&]/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k]
  )
export const clean = (v, n = 240) =>
  typeof v === 'string'
    ? v
        .replace(/[\x00-\x1F\x7F\u061C\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu, ' ')
        .trim()
        .slice(0, n)
    : ''
export const trim = (v, n = 128) => {
  const s = clean(v, n + 1)
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}
export const arr = (val) => (Array.isArray(val) ? val : [])
export const unwrap = (o, ...keys) =>
  Array.isArray(o) ? o : (keys.map((k) => o?.[k]).find(Array.isArray) ?? [])
export const safeId = (x) =>
  typeof x === 'string' && x.length > 0 && x.length < 16385 && !/[\x00-\x1F\x7F]/u.test(x)
export const uid = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
export const str = (v, fallback = '') => (typeof v === 'string' ? v : fallback)
export const match = (s, q) =>
  String(s).toLocaleLowerCase('de-DE').includes(q.trim().toLocaleLowerCase('de-DE'))
export const dirname = (path) => path.split('/').slice(0, -1).join('/')
export const leaf = (path) => str(path).split(/[\\/]/).at(-1) || ''
export function safePart(p) {
  return safeId(p) && !/[\\/:]/.test(p) && p !== '.' && p !== '..' && p !== '.git'
}
export function safePath(path, allowRoot = false) {
  return (allowRoot && path === '') || (safeId(path) && path.split('/').every(safePart))
}
export const hasSecrets = (s) =>
  /(?:orca:\/\/pair[?#]|(?:^|[#?&\s])(?:pairing|pair|code)=[A-Za-z0-9+/=_-]{60,}|"(?:deviceToken|privateKey)"\s*:|(?:^|\s)eyJ[A-Z0-9+/_-]{95,}={0,2}(?:\s|$))/i.test(
    s
  )
export class Notice extends Error {
  constructor(message, code = 'user', uncertain = false) {
    super(message)
    this.name = 'Notice'
    this.code = code
    this.uncertain = uncertain
  }
}
export const need = (v, msg, code) => {
  if (!v) throw new Notice(msg, code)
  return v
}
export const say = (error) =>
  error instanceof Notice
    ? error.message
    : 'Das hat nicht geklappt. Prüfe Gerät und Verbindung und öffne die Ansicht erneut.'
export const cancelError = () =>
  new Notice('Die Ansicht hat sich geändert. Bitte wähle das Ziel erneut.', 'cancelled')
export const pause = (ms) => new Promise((r) => setTimeout(r, ms))
export function shortDate(ms, withTime = true) {
  const d = new Date(ms || NaN)
  if (!Number.isFinite(+d)) return '–'
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
  }).format(d)
}
export const clock = (d) =>
  d
    ? new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '–'
export function since(v) {
  if (!v || !Number.isFinite(+new Date(v))) return ''
  const s = Math.floor((Date.now() - new Date(v)) / 1000)
  if (s < 60) return 'gerade eben'
  if (s < 3600) return 'vor ' + Math.floor(s / 60) + ' Min.'
  if (s < 86400) return 'vor ' + Math.floor(s / 3600) + ' Std.'
  return shortDate(v, false)
}
export function niceBytes(n) {
  return n >= 1048576
    ? (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB'
    : n >= 1024
      ? Math.ceil(n / 1024) + ' KB'
      : n >= 0
        ? n + ' B'
        : '–'
}
export const bytes = (s) => new TextEncoder().encode(s).length
export function reason(code) {
  return {
    unauthorized:
      'Dieser Zugriff wurde abgelehnt. Erstelle auf dem Rechner einen neuen Orca-Zugangslink.',
    'device-revoked':
      'Der Rechner hat diese Kopplung widerrufen. Du kannst einen neuen Zugangslink verwenden.',
    'device-downgraded':
      'Der Rechner unterstützt den gespeicherten Geräteschlüssel nicht mehr. Aktualisiere Orca.',
    'insecure-origin': 'Öffne die lokale HTML-Datei oder verwende HTTPS im Tailnet.',
    permission_denied: 'Dein gekoppeltes Gerät hat für diese Aktion keine Berechtigung.',
    method_not_found: 'Diese Funktion wird auf dem Rechner nicht angeboten. Prüfe die Orca-Version.',
    unsupported_method: 'Diese Orca-Version bietet diese Funktion nicht an.',
    invalid_params:
      'Der Rechner konnte die Eingabe nicht verarbeiten. Prüfe die Auswahl und die Orca-Version.',
    agent_unknown: 'Die Agentensitzung ist auf dem Rechner nicht mehr offen.',
    agent_no_transcript: 'Für diesen Agenten ist noch kein Verlauf verfügbar.',
    agent_unavailable: 'Der Agent ist derzeit nicht erreichbar.',
    terminal_not_found: 'Dieses Terminal ist nicht mehr verfügbar.',
    file_not_found: 'Die Datei ist inzwischen nicht mehr vorhanden.',
    worktree_not_found: 'Der Arbeitsbereich ist nicht mehr auf dem Rechner vorhanden.',
    request_timeout: 'Der Rechner hat nicht rechtzeitig geantwortet.',
    unavailable: 'Der Rechner ist gerade nicht verfügbar.',
    stale_worktree: 'Der Arbeitsbereich wurde auf dem Rechner geändert. Lade ihn erneut.'
  }[code]
}
