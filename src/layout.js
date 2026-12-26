import { clean, hasSecrets, need, Notice } from './support.js'
import { commandKeys, defaults } from './tasten.js'

// A position belongs to a physical control, never to a particular chat or command.
export const slots = ['s0', 's1', 's2', 's3', 's4', 's5']
export const buttons = ['k0', 'k1', 'k2', 'k3', 'k4', 'mic']
export const pieces = [...slots, ...buttons, 'dial', 'stick', 'bank']
export const tones = {
  plain: 'Porzellan',
  ice: 'Eisblau',
  mint: 'Minze',
  sand: 'Honig',
  rose: 'Rosé',
  lilac: 'Flieder',
  ink: 'Graphit'
}
export const symbols = {
  Zap: 'Blitz',
  CircleCheck: 'Haken',
  CircleX: 'Kreuz',
  MessageSquarePlus: 'Neuer Chat',
  Mic: 'Mikrofon',
  Square: 'Stopp',
  SquareTerminal: 'Terminal',
  Code2: 'Code',
  GitBranch: 'Zweig',
  GitPullRequest: 'Änderung',
  Bot: 'Roboter',
  Brain: 'Denken',
  Sparkles: 'Funken',
  Star: 'Stern',
  Palette: 'Palette',
  Bell: 'Glocke',
  Pencil: 'Stift',
  Search: 'Suche',
  RefreshCw: 'Aktualisieren',
  SlidersHorizontal: 'Regler',
  Folder: 'Ordner',
  FileText: 'Text',
  Copy: 'Kopie',
  Pin: 'Stecknadel',
  Grid2X2: 'Raster',
  ListChecks: 'Aufgaben',
  BookOpen: 'Buch',
  Eye: 'Auge',
  ArrowRight: 'Weiter',
  CornerDownLeft: 'Eingabe',
  Clock3: 'Uhr',
  Waves: 'Wellen'
}

// Integer coordinates per 10,000 parts of the usable surface. No drift on resize.
export const unit = 10000
const clamp = (x, min, max) => Math.max(min, Math.min(max, Math.round(x)))
export function adjust([x, y, w, h], width, height, resize) {
  const minW = Math.min(unit, Math.ceil((44 * unit) / width))
  const minH = Math.min(unit, Math.ceil((44 * unit) / height))
  w = clamp(w, minW, resize ? unit - x : unit)
  h = clamp(h, minH, resize ? unit - y : unit)
  return [clamp(x, 0, unit - w), clamp(y, 0, unit - h), w, h]
}
export function collisions(boxes) {
  const overlaps = new Set()
  for (const [i, a] of pieces.entries()) {
    const [x, y, w, h] = boxes[a]
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j],
        [u, v, s, t] = boxes[b]
      if (x < u + s && u < x + w && y < v + t && v < y + h) overlaps.add(a).add(b)
    }
  }
  return overlaps
}
// Dropping near the centre of an occupied key swaps the two footprints.
export function drop(before, id, rect, [x, y]) {
  const to = pieces.find((k) => {
    const [a, b, c, d] = before[k]
    return k !== id && Math.abs(x - a - c / 2) < c * 0.36 && Math.abs(y - b - d / 2) < d * 0.36
  })
  return to ? { ...before, [id]: before[to], [to]: before[id] } : { ...before, [id]: rect }
}
export const automatic = () => ({ name: '', keys: [...defaults], caps: {} })
export function validName(name) {
  const value = clean(name, 41)
  need(
    value &&
      value.length <= 40 &&
      value === name.trim() &&
      !hasSecrets(value) &&
      value.toLowerCase() !== 'automatisch',
    'Gib dem Layout einen eigenen Namen mit höchstens 40 Zeichen. Verwende keine Zugangsdaten.'
  )
  return value
}
const invalid = 'Dieses Layout lässt sich nicht lesen.'
export function validateLayout(draft) {
  const item = { name: validName(draft?.name), keys: commandKeys(draft.keys), caps: {} }
  need(draft.caps && typeof draft.caps === 'object' && !Array.isArray(draft.caps), invalid)
  for (const [id, cap] of Object.entries(draft.caps)) {
    need(
      (slots.includes(id) || buttons.includes(id)) &&
        cap &&
        typeof cap.icon === 'string' &&
        (!cap.icon || Object.hasOwn(symbols, cap.icon)) &&
        typeof cap.tone === 'string' &&
        Object.hasOwn(tones, cap.tone) &&
        (!slots.includes(id) || cap.tone === 'plain'),
      invalid
    )
    item.caps[id] = { icon: cap.icon, tone: cap.tone }
  }
  for (const side of ['hoch', 'quer']) {
    const boxes = draft[side]
    if (boxes === undefined) continue
    need(boxes && typeof boxes === 'object' && Object.keys(boxes).length === pieces.length, invalid)
    const result = {}
    for (const id of pieces) {
      const rect = boxes[id]
      need(Array.isArray(rect) && rect.length === 4 && rect.every(Number.isInteger), invalid)
      const [x, y, w, h] = rect
      need(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= unit && y + h <= unit, invalid)
      result[id] = rect.slice()
    }
    need(
      !collisions(result).size,
      'Im ' +
        (side === 'hoch' ? 'Hochformat' : 'Querformat') +
        ' überlappen sich Tasten. Schiebe sie auseinander oder verkleinere sie.'
    )
    item[side] = result
  }
  return item
}

const format = 'orca-remote-html/layout-1'
export function layoutFile(layout) {
  return new Blob([JSON.stringify({ format, layout: validateLayout(layout) }, null, 2)], {
    type: 'application/json'
  })
}
export async function readLayoutFile(file) {
  need(file && file.size > 0 && file.size <= 16384, 'Wähle eine Layoutdatei mit höchstens 16 KiB.')
  let doc
  try {
    doc = JSON.parse(await file.text())
  } catch {
    throw new Notice(invalid)
  }
  need(doc?.format === format && Object.keys(doc).length === 2, invalid)
  const item = validateLayout(doc.layout)
  need(
    Object.keys(doc.layout).length === Object.keys(item).length &&
      Object.values(doc.layout.caps).every((cap) => Object.keys(cap).length === 2),
    invalid
  )
  return item
}
