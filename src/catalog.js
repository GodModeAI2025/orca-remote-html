import { chatPaneKeySessionId } from '../vendor/orca/src/shared/agent-session/view/chat-pane-address.ts'
import {
  unwrap,
  clean,
  leaf,
  arr,
  safeId,
  need,
  cancelError,
  Notice,
  say,
  bytes,
  uid
} from './support.js'

export const phaseName = (p) =>
  ({
    ready: 'Verbunden',
    idle: 'Getrennt',
    joining: 'Wird verbunden',
    retry: 'Unterbrochen',
    blocked: 'Zugriff fehlt',
    failed: 'Nicht erreichbar'
  })[p] || 'Getrennt'
export const label = (s) =>
  ({
    working: 'Arbeitet',
    waiting: 'Wartet',
    blocked: 'Eingabe nötig',
    permission: 'Freigabe nötig',
    active: 'Aktiv',
    inactive: 'Inaktiv',
    done: 'Fertig',
    idle: 'Bereit',
    running: 'Läuft',
    ready: 'Bereit',
    error: 'Fehler',
    sleeping: 'Ruht',
    closed: 'Beendet',
    failed: 'Fehler',
    connecting: 'Verbindet …'
  })[s] || 'Offen'
export const tone = (s) =>
  ['blocked', 'permission', 'waiting'].includes(s)
    ? 'warn'
    : ['active', 'working', 'running'].includes(s)
      ? 'blue'
      : ['done', 'ready'].includes(s)
        ? 'good'
        : ''
export const agentName = (s) =>
  ({ claude: 'Claude', codex: 'Codex', gemini: 'Gemini', opencode: 'OpenCode' })[s] ||
  clean(s, 45) ||
  'Agent'
export const wtName = (w) =>
  clean(w?.displayName) || clean(w?.branch) || clean(w?.name) || clean(leaf(w?.path)) || 'Arbeitsbereich'
export const repoName = (w) =>
  clean(typeof w?.repo === 'string' ? w.repo : w?.repo?.name) ||
  clean(w?.repoName) ||
  clean(leaf(w?.path)) ||
  'Projekt'
export const termTitle = (t) => clean(t.paneTitle) || clean(t.title) || 'Terminal'
export const agentTitle = (a) => clean(a.title) || agentName(a.agent)
export const errMsg = 'Dieser Eintrag ist inzwischen nicht mehr vorhanden. Aktualisiere die Übersicht.'
const selectId = (id) => {
  need(safeId(id), errMsg)
  return 'id:' + id
}
export const selectWorkspace = (w) => {
  need(w && !w.ambiguous, 'Wähle einen eindeutig zugeordneten Arbeitsbereich.')
  return selectId(w.id)
}
export const selectRepo = (r) => {
  need(r && !r.ambiguous, 'Wähle ein eindeutiges Projekt.')
  return selectId(r.id)
}
export const termParams = (t) => {
  need(t && safeId(t.handle) && !t.ambiguous, errMsg)
  return {
    terminal: t.handle,
    ...(safeId(t.incarnationId) ? { expectedIncarnationId: t.incarnationId } : {})
  }
}
export const agentId = (a) => {
  if (a.kind !== 'chat' || !safeId(a.paneKey)) return null
  const session = chatPaneKeySessionId(a.paneKey)
  return safeId(session) ? session : null
}
export const capable = (peer, feature) => peer.status?.features?.has(feature)
function unique(list, get) {
  const seen = new Set(),
    dupes = new Set()
  const next = list
    .filter((x) => x && safeId(get(x)))
    .map((x) => {
      const id = get(x)
      if (seen.has(id)) dupes.add(id)
      seen.add(id)
      return { ...x, id }
    })
  return next.map((x, i) =>
    dupes.has(x.id) ? { ...x, ambiguous: true, key: 'duplicate:' + i } : { ...x, key: 'r:' + x.id }
  )
}
export function normalize(data) {
  const repos = unique(unwrap(data.repos, 'repos', 'repositories'), (r) => r.repoId || r.id)
  const work = unique(
    unwrap(data.work, 'worktrees', 'workspaces', 'rows'),
    (w) => w.worktreeId || w.id
  ).map((w) => ({ ...w, repo: w.repo || repos.find((r) => r.id === w.repoId)?.name }))
  const agents = unique(unwrap(data.agents, 'agents'), (a) => a.paneKey || a.orcaSessionId)
    .map((a) => ({ ...a, session: agentId(a) }))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  // An explicit tab rename may not be reflected in the process title (notably on orcad).
  const tabTitles = new Map()
  const address = (t) => JSON.stringify([t.ptyId, t.incarnationId, t.leafId])
  for (const snapshot of unwrap(data.tabs, 'snapshots')) {
    for (const tab of arr(snapshot.tabs)) {
      if (
        tab.type !== 'terminal' ||
        !safeId(tab.ptyId) ||
        !safeId(tab.incarnationId) ||
        !safeId(tab.leafId) ||
        !clean(tab.customTitle)
      )
        continue
      const k = address(tab)
      tabTitles.set(k, tabTitles.has(k) ? null : tab.customTitle)
    }
  }
  const terms = unique(unwrap(data.terms, 'terminals'), (t) => t.handle).map((t) => {
    const title = tabTitles.get(address(t))
    return title ? { ...t, title } : t
  })
  const bots = unique(unwrap(data.bots, 'bots'), (b) => b.botId || b.id || b.slug)
  return {
    repos,
    work,
    agents,
    terms,
    bots,
    errors: data.errors || {},
    limited: !!(
      data.work?.truncated ||
      data.agents?.truncated ||
      data.terms?.truncated ||
      data.work?.hasMore
    ),
    stamp: Date.now()
  }
}
export const relativeTo = (list, w) => (w ? list.filter((x) => x.worktreeId === w.id) : list)
export const findOne = (list, key) => list?.find((x) => x.key === key)
export const findId = (list, id) => list?.find((x) => x.id === id && !x.ambiguous)
export async function collect(peer) {
  const epoch = peer.epoch,
    serial = peer.serial
  const reads = {
    tabs: () => peer.read('session.tabs.listAll', {}).catch(() => null),
    work: () =>
      peer.read('worktree.ps', { limit: 1000 }).catch((error) => {
        if (error?.code === 'offline' || !peer.ready) throw error
        return peer.read('worktree.list', { limit: 1000 })
      }),
    repos: () => peer.read('repo.list', {}),
    agents: () => peer.read('agent.list', {}),
    terms: () =>
      peer.read('terminal.list', { limit: 1000, includePreview: false, includeAttention: true }),
    bots: () => peer.read('bots.list', {})
  }
  const data = { errors: {} }
  await Promise.all(
    Object.entries(reads).map(async ([name, read]) => {
      try {
        data[name] = await read()
      } catch (err) {
        data.errors[name] = say(err)
      }
    })
  )
  if (!peer.ready || peer.epoch !== epoch || peer.serial !== serial) throw cancelError()
  return {
    ...normalize(data),
    hiddenSessions: peer.status?.agentSessionsHidden === true,
    canLaunch:
      peer.demo ||
      [
        'agent.launch.v2',
        'agent.launch.surface.v1',
        'agent.launch.prompt-carry.v1',
        'agent.launch.replay.v1'
      ].every((s) => capable(peer, s))
  }
}
export function checkMutation(peer) {
  const { serial, epoch, status } = peer
  need(!peer.locked && peer.ready, 'Die Steuerung ist gesperrt.', 'locked')
  const ticket = peer.permit
  return () => {
    if (
      peer.epoch !== epoch ||
      peer.serial !== serial ||
      !peer.ready ||
      peer.locked ||
      !ticket ||
      peer.permit !== ticket ||
      status?.runtimeId !== peer.status?.runtimeId
    )
      throw cancelError()
  }
}
export function validTitle(value) {
  const t = clean(value, 97)
  need(t && t === value.trim() && t.length <= 96, 'Verwende einen Namen mit höchstens 96 Zeichen.')
  return t
}
export function branchName(raw) {
  const s = raw.trim()
  need(
    /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$/.test(s) &&
      !s.includes('..') &&
      !s.includes('//') &&
      !/(\/\.|\/-|\.lock(?:\/|$)|[/.]$)/.test(s),
    'Verwende einen gültigen Namen mit Buchstaben, Zahlen, Punkt, Bindestrich, Schrägstrich oder Unterstrich.'
  )
  return s
}
export function absolutePath(raw) {
  const s = raw.trim()
  need(
    s === clean(raw, 4000) &&
      /^(?:\/[^\s/]|[A-Za-z]:[\\/][^\s\\/])/.test(s) &&
      !/(?:^|[\\/])\.\.?(?:[\\/]|$)/.test(s),
    'Gib den vollständigen Pfad zum Projekt auf dem Zielrechner an.'
  )
  return s
}
export function verifyText(s, max = 65536) {
  need(typeof s === 'string' && s.trim(), 'Gib zuerst einen Text ein.')
  need(
    !/[\0\x1b\x7f]/u.test(s) && bytes(s) <= max,
    'Die Eingabe enthält Steuerzeichen oder ist zu lang.'
  )
  return s
}
export function newLaunchId() {
  return Date.now() + '-' + uid().replaceAll('-', '')
}
export function markLocked(peer) {
  if (peer) {
    peer.locked = true
    peer.permit = null
  }
}
export function authorize(peer) {
  need(peer.ready, 'Keine aktive Verbindung.')
  peer.locked = false
  peer.permit = uid()
}
export async function checkTerm(peer, term, guard) {
  const rows = unwrap(
    await peer.read('terminal.list', {
      handles: [term.handle],
      requireFreshPtyLiveness: true,
      includePreview: false
    }),
    'terminals'
  ).filter((t) => t?.handle === term.handle)
  guard()
  const found = rows[0]
  need(
    rows.length === 1 &&
      term.worktreeId === found.worktreeId &&
      (!term.ptyId || term.ptyId === found.ptyId) &&
      (!term.incarnationId || term.incarnationId === found.incarnationId),
    'Das Terminal wurde geschlossen oder neu gestartet. Wähle das Ziel erneut.',
    'conflict'
  )
  return found
}
export function checkSend(out) {
  const result = out?.send ?? out
  if (result?.writeSettlement?.outcome === 'unverifiable')
    throw new Notice(
      'Die Übergabe ist nicht bestätigt. Prüfe das Terminal. Eingabe nicht automatisch wiederholen.',
      'uncertain',
      true
    )
  if (result?.accepted === false || result?.writeSettlement?.outcome === 'refused')
    throw new Notice(
      'Orca hat die Eingabe abgelehnt. Prüfe, ob das Terminal noch Eingaben annimmt.',
      'refused'
    )
  if (result?.accepted !== true || result?.writeSettlement?.outcome !== 'accepted')
    throw new Notice(
      'Die Eingabe wurde nicht eindeutig bestätigt. Prüfe die Ausgabe, bevor du sie wiederholst.',
      'uncertain',
      true
    )
  return result
}
