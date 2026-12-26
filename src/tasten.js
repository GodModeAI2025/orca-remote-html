import { chatPaneKey } from '../vendor/orca/src/shared/agent-session/view/chat-pane-address.ts'
import { arr, clean, hasSecrets, need, safeId, unwrap } from './support.js'
import { label, newLaunchId, normalize, selectWorkspace, verifyText } from './catalog.js'

export const presets = [
  ['Stand', 'Fasse den aktuellen Stand zusammen. Was ist geprüft und was steht noch aus?'],
  ['Testen', 'Führe die passenden lokalen Tests aus und zeige mir die Ergebnisse.'],
  [
    'Prüfen',
    'Prüfe die letzten Änderungen auf Fehler und nenne konkrete Fundstellen. Ändere noch nichts.'
  ],
  [
    'Fehlersuche',
    'Grenze den Fehler ein. Beschreibe, wie er sich reproduzieren lässt und was ihn verursacht.'
  ]
]
export const direction = ['oben', 'rechts', 'unten', 'links']
// Safari can report (0, 0) when a touch ends. Keep the last measured point.
export const releasePoint = (event, last) =>
  event.pointerType === 'touch' && event.clientX === 0 && event.clientY === 0 ? last : event
// From the hub, keep the one-handed swipe. On the rim, follow the arc across ±180°.
export function dialMotion(x, y, radius) {
  const distance = Math.hypot(x, y)
  if (distance < radius * 0.55 || distance > radius * 1.15)
    return (dx, dy) => 1.8 * (Math.abs(dx) > Math.abs(dy) ? dx : -dy)
  let angle = 0,
    a = x,
    b = y
  return (dx, dy) => {
    const u = x + dx,
      v = y + dy
    if (Math.hypot(u, v) < radius * 0.24) {
      a = b = angle = 0
      return 0
    }
    if (a || b) angle += (Math.atan2(a * v - b * u, a * u + b * v) * 180) / Math.PI
    a = u
    b = v
    return angle
  }
}
export const commands = {
  actions: ['Vorlagen', 'Zap'],
  allow: ['Erlauben', 'CircleCheck'],
  reject: ['Ablehnen', 'CircleX'],
  start: ['Neuer Chat', 'MessageSquarePlus'],
  stop: ['Stopp', 'Square'],
  full: ['In Orca zeigen', 'Monitor'],
  assign: ['Belegen', 'Pin'],
  write: ['Schreiben', 'Pencil'],
  next: ['Weiter', 'ArrowRight'],
  sync: ['Aktualisieren', 'RefreshCw']
}
export const defaults = ['actions', 'allow', 'reject', 'start', 'stop']
export function commandKeys(keys) {
  need(
    Array.isArray(keys) &&
      keys.length === defaults.length &&
      new Set(keys).size === keys.length &&
      keys.every((k) => typeof k === 'string' && Object.hasOwn(commands, k)),
    'Wähle für jede Taste eine andere Aktion.'
  )
  return keys.slice()
}
export function settings(values) {
  const keys = commandKeys(defaults.map((_, i) => values['key' + i]))
  const texts = presets.map((_, i) => {
    const name = clean(values['name' + i], 19),
      text = verifyText(values['text' + i], 4000).trim()
    need(
      name && name === values['name' + i].trim() && name.length <= 18,
      'Gib jeder Vorlage einen Namen mit höchstens 18 Zeichen.'
    )
    need(!hasSecrets(text), 'Ein Orca-Zugang gehört nicht in eine Vorlage.')
    return [name, text]
  })
  return { keys, texts }
}
export const states = {
  ready: 'Bereit',
  working: 'Arbeitet',
  done: 'Fertig',
  waiting: 'Eingabe',
  error: 'Fehler'
}
export function light(agent) {
  const value = agent?.state
  if (['working', 'running', 'active', 'thinking'].includes(value)) return 'working'
  if (['done', 'complete', 'completed'].includes(value)) return 'done'
  if (['waiting', 'blocked', 'permission', 'needs_input', 'needs-input'].includes(value))
    return 'waiting'
  if (['failed', 'error'].includes(value)) return 'error'
  return 'ready'
}
export const stateName = (a) => (a ? label(a.state) : 'Frei')

// A title or a list position can change while a key is being pressed.
export const binding = (a) => JSON.stringify([a.id, a.session, a.worktreeId, a.orcaSessionId, a.kind])
export const assignable = (a) =>
  !a.ambiguous && safeId(a.id) && (safeId(a.session) || safeId(a.orcaSessionId))
export const bank = (i) => Math.floor(i / 6)
export const code = (i) => 'ABC'[bank(i)] + ((i % 6) + 1)
export function makeDeck(agents) {
  const slots = Array(18).fill(null)
  const ordered = agents
    .filter(assignable)
    .sort((a, b) => Number(light(b) === 'waiting') - Number(light(a) === 'waiting'))
  ordered.slice(0, slots.length).forEach((a, i) => {
    slots[i] = binding(a)
  })
  return { slots, selected: 0, keys: defaults, texts: presets, custom: false }
}
export function assign(deck, i, id) {
  need(Number.isInteger(i) && i >= 0 && i < deck.slots.length, 'Wähle eine Taste.')
  const from = id ? deck.slots.indexOf(id) : -1
  if (from >= 0) deck.slots[from] = deck.slots[i]
  deck.slots[i] = id
  deck.custom = true
}
export function readAgents(result) {
  need(
    Array.isArray(result) || Array.isArray(result?.agents),
    'Die Chatliste lässt sich gerade nicht lesen.'
  )
  return normalize({ agents: unwrap(result, 'agents') }).agents.filter(assignable)
}
const sameChat = (tab, a) =>
  tab?.type === 'agent-session' &&
  safeId(a.session) &&
  tab.sessionId === a.session &&
  tab.agent === a.agent
// A chat launched without a prompt only appears in agent.list after its first message.
export async function currentAgents(peer, previous) {
  const raw = await peer.read('agent.list', {})
  const rows = readAgents(raw)
  const empty = previous.filter(
    (a) =>
      a.newTab &&
      !unwrap(raw, 'agents').some(
        (x) => x?.paneKey === a.paneKey || x?.orcaSessionId === a.orcaSessionId
      )
  )
  if (empty.length) {
    const frames = unwrap(await peer.read('session.tabs.listAll', {}), 'snapshots')
    for (const a of empty) {
      const matches = frames
        .filter((f) => f?.worktree === a.worktreeId)
        .flatMap((f) => arr(f.tabs))
        .filter((t) => sameChat(t, a))
      if (matches.length === 1 && safeId(matches[0].id)) rows.push(a)
    }
  }
  return rows
}
export async function verifyAgent(peer, agent) {
  const rows = await currentAgents(peer, [agent])
  const current = rows.find((a) => binding(a) === binding(agent))
  need(
    current && current.agent === agent.agent,
    'Die Sitzung hat sich geändert. Aktualisiere das Tastenfeld.'
  )
  return rows
}
export async function emptyChat(peer, agent, guard) {
  const before = await verifyAgent(peer, agent)
  guard()
  const result = await peer.send(
    'agent.launch',
    {
      agent: agent.agent,
      operationId: newLaunchId(),
      target: { kind: 'existing', worktree: selectWorkspace({ id: agent.worktreeId }) },
      surface: 'chat',
      presentation: 'background'
    },
    { timeout: 60000 }
  )
  guard()
  const message = 'Prüfe den neuen Chat in Orca, bevor du erneut startest.'
  const session = result?.outcome?.sessionId
  need(
    result?.outcome?.kind === 'structured' &&
      safeId(session) &&
      result.worktreeId === agent.worktreeId &&
      !result.warning &&
      !before.some((a) => a.session === session),
    message
  )
  const [next] = readAgents([
    {
      kind: 'chat',
      agent: agent.agent,
      worktreeId: agent.worktreeId,
      workspace: agent.workspace,
      title: 'Neuer Chat',
      paneKey: chatPaneKey(session),
      orcaSessionId: session,
      newTab: true
    }
  ])
  return next
}

// Orca gives each client its own tab selection. Only an explicit host target moves the desktop.
export async function focusAgent(peer, agent, guard) {
  const worktree = selectWorkspace({ id: agent.worktreeId })
  const [frame, terminal] = await Promise.all([
    peer.read('session.tabs.list', { worktree }),
    agent.kind === 'terminal'
      ? peer.read('terminal.list', { worktree, includePreview: false, requireFreshPtyLiveness: true })
      : null,
    verifyAgent(peer, agent)
  ])
  guard()
  const missing = 'Dieser Tab ist nicht mehr eindeutig verfügbar. Prüfe die Belegung in Orca.'
  const terms = unwrap(terminal, 'terminals').filter(
    (t) => t?.worktreeId === agent.worktreeId && safeId(agent.paneKey) && t.paneKey === agent.paneKey
  )
  const matches = (t) =>
    agent.kind === 'chat'
      ? sameChat(t, agent)
      : agent.kind === 'terminal' &&
        t?.type === 'terminal' &&
        terms.length === 1 &&
        safeId(t.ptyId) &&
        safeId(t.incarnationId) &&
        safeId(t.leafId) &&
        t.ptyId === terms[0].ptyId &&
        t.incarnationId === terms[0].incarnationId &&
        t.leafId === terms[0].leafId
  const tabs = arr(frame?.tabs).filter(matches)
  const tab = tabs[0]
  need(
    frame?.worktree === agent.worktreeId &&
      tabs.length === 1 &&
      safeId(tab.id) &&
      frame.tabs.filter((t) => t?.id === tab.id).length === 1,
    missing
  )
  const folder = agent.worktreeId.startsWith('folder:')
  if (!peer.status?.headless && !folder) {
    const workspace = await peer.send('worktree.activate', { worktree, navigation: 'host' })
    guard()
    need(
      workspace?.activated &&
        workspace.worktreeId === agent.worktreeId &&
        workspace.hostWindow === 'requested',
      'Orca hat die Anzeige des Arbeitsbereichs am Rechner nicht bestätigt.'
    )
  }
  const reply = await peer.send('session.tabs.activate', {
    worktree,
    tabId: tab.id,
    ...(tab.type === 'terminal' ? { leafId: tab.leafId } : {}),
    navigation: 'host',
    intent: 'user'
  })
  guard()
  const confirmed = arr(reply?.tabs).filter((t) => t?.id === tab.id)
  need(
    reply?.worktree === agent.worktreeId &&
      reply.activeTabId === tab.id &&
      confirmed.length === 1 &&
      matches(confirmed[0]),
    'Orca hat die Tabwahl nicht eindeutig bestätigt. Prüfe den Rechner.'
  )
  if (peer.status?.headless) return 'Ziel gewählt · Server ohne Fenster'
  if (folder) return 'Ordnerchat gewählt · Ordner am Rechner öffnen'
}
export function levels(options) {
  const model = options?.current?.model
  if (
    !safeId(model) ||
    model.length > 256 ||
    options.modelsKnown === false ||
    options.current.fallbackModel
  )
    return null
  const rows = arr(options.models).filter((x) => x?.id === model)
  if (rows.length !== 1 || rows[0].effortsKnown === false || rows[0].runningOnly) return null
  const choices = arr(rows[0].efforts).map((x) => x?.value)
  if (
    !choices.length ||
    choices.length > 15 ||
    new Set(choices).size !== choices.length ||
    choices.some((x) => !safeId(x) || x !== clean(x, 64))
  )
    return null
  const value = options.current.effort || rows[0].defaultEffort
  return { model, choices, value: choices.includes(value) ? value : '' }
}
export const effortLabel = (v) =>
  new Map([
    ['minimal', 'Minimal'],
    ['low', 'Niedrig'],
    ['medium', 'Mittel'],
    ['high', 'Hoch'],
    ['xhigh', 'Sehr hoch'],
    ['max', 'Maximum'],
    ['none', 'Aus']
  ]).get(v) ||
  v ||
  'Standard'
export function verifyLevel(menu, choice) {
  need(
    menu &&
      menu.model === choice.model &&
      menu.value === choice.previous &&
      menu.choices.includes(choice.effort),
    'Das Modell oder die verfügbaren Stufen haben sich geändert. Prüfe das Drehrad erneut.'
  )
}
