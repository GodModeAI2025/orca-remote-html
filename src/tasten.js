import { arr, clean, hasSecrets, need, safeId, unwrap } from './support.js'
import { label, normalize, verifyText } from './catalog.js'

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
  full: ['Chat öffnen', 'Maximize2'],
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
export function sendLevel(menu, choice) {
  if (!choice) return {}
  need(
    menu && menu.model === choice.model && menu.choices.includes(choice.effort),
    'Das Modell oder die verfügbaren Stufen haben sich geändert. Prüfe das Drehrad erneut.'
  )
  return { options: { model: menu.model, effort: choice.effort } }
}
