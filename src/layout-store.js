import { need, Notice } from './support.js'
import { automatic, validateLayout } from './layout.js'

const storageKey = 'orcaRemote.layouts.1'
const full =
  'Der Browser kann das Layout nicht speichern. Prüfe den freien Speicher und die Website-Einstellungen.'
const stale =
  'Die Layouts wurden in einem anderen Tab geändert. Öffne „Layouts“ oder speichere unter einem neuen Namen.'
const broken = 'Die gespeicherten Layouts sind beschädigt. Du kannst sie unter „Layouts“ zurücksetzen.'
const limit = 512 * 1024

export function readLayouts() {
  let raw
  const empty = { items: [], active: '', revision: 0 }
  try {
    raw = localStorage.getItem(storageKey)
    if (raw === null) return { ...empty, raw }
    need(raw.length <= limit, broken)
    const { items, active, revision } = JSON.parse(raw)
    need(Array.isArray(items) && Number.isSafeInteger(revision) && revision > 0, broken)
    const valid = items.map(validateLayout)
    need(
      new Set(valid.map((item) => item.name.toLowerCase())).size === valid.length &&
        (active === '' || valid.some((x) => x.name === active)),
      broken
    )
    return { raw, items: valid, active, revision }
  } catch {
    return { ...empty, raw, error: raw === undefined ? full : broken }
  }
}
export const selectedLayout = (store) => store.items.find((x) => x.name === store.active) ?? automatic()

// Serialize the read/compare/write even when two windows save at the same time.
export async function writeLayouts(store, change, live) {
  function write() {
    need(live(), 'Diese Ansicht ist geschlossen.')
    const next = readLayouts()
    need(!next.error || change.reset, next.error, 'storage')
    need(
      next.raw === store.raw ||
        (change.save &&
          !next.items.some((x) => x.name.toLowerCase() === change.save.name.toLowerCase()) &&
          !store.items.some((x) => x.name.toLowerCase() === change.save.name.toLowerCase())),
      stale
    )
    if (change.reset) {
      need(next.error && typeof next.raw === 'string', stale)
      localStorage.removeItem(storageKey)
      need(localStorage.getItem(storageKey) === null, full)
      return readLayouts()
    }
    if (change.save) {
      const item = validateLayout(change.save)
      const i = next.items.findIndex((x) => x.name.toLowerCase() === item.name.toLowerCase())
      need(
        i < 0 || next.items[i].name === change.replace,
        'Dieser Name ist schon vergeben. Wähle einen anderen.'
      )
      next.items[i < 0 ? next.items.length : i] = item
      next.active = item.name
    } else if (change.remove) {
      next.items = next.items.filter((x) => x.name !== change.remove)
      if (next.active === change.remove) next.active = ''
    } else {
      need(change.active === '' || next.items.some((x) => x.name === change.active), stale)
      next.active = change.active
    }
    const raw = JSON.stringify({ revision: next.revision + 1, active: next.active, items: next.items })
    need(raw.length <= limit && Number.isSafeInteger(next.revision + 1), full)
    localStorage.setItem(storageKey, raw)
    need(localStorage.getItem(storageKey) === raw, full)
    return { ...next, raw, revision: next.revision + 1 }
  }
  // Return conflicts through the lock. A rejected callback can also surface as a page error.
  const attempt = () => {
    try {
      return write()
    } catch (error) {
      return error instanceof Notice ? error : new Notice(full, 'storage')
    }
  }
  const saved = navigator.locks
    ? await navigator.locks.request(storageKey, attempt).catch(() => new Notice(full))
    : attempt()
  if (saved instanceof Notice) throw saved
  return saved
}
