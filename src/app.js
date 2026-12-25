import './config.js'
import './bridge.js'
import { $, e, need, say, cancelError, shortDate } from './support.js'
import { Remote } from './remote.js'
import { Drafts } from './drafts.js'
import { Demo } from './demo.js'
import {
  probeStore,
  identity,
  resetBrokenDevices,
  loadDevices,
  updateDevice,
  keyId,
  checkAlias,
  CONFIG,
  address
} from './pairing.js'
import { phaseName, collect, markLocked, authorize, checkMutation } from './catalog.js'
import {
  ic,
  dot,
  btn,
  ib,
  patch,
  key,
  head,
  busy,
  section,
  hint,
  facts,
  isSheet,
  sheet,
  confirmAction,
  dismiss,
  input,
  toast,
  displayError,
  githubLink,
  formError,
  errorState
} from './ui.js'
import { welcome, help, privacy, diagnostics, pairing } from './welcome.js'
import { tabs, renderView, currentTab, osName } from './views.js'

const main = $('#main'),
  systems = $('#systems'),
  bar = $('#bar'),
  foot = $('#foot')
const models = new Map()
const idle = 15 * 60 * 1000,
  limit = 9000
let selected = null,
  route = { view: 'home' },
  scene = 0,
  killers = [],
  viewActions = new Map(),
  startupWarning = '',
  lastAction = Date.now()
const current = () => models.get(selected)
const peerList = () => Array.from(models.values(), (x) => x.peer)
const records = () => peerList().map((p) => p.record)
function distinguishDemo() {
  const actual = peerList().filter((p) => !p.demo)
  for (const p of peerList().filter((p) => p.demo)) {
    let name = p.status.machineName,
      i = 1
    while (actual.some((a) => a.record.name.localeCompare(name, 'de', { sensitivity: 'base' }) === 0))
      name = p.status.machineName + ' · Demo ' + i++
    p.record.name = name
  }
}
const add = (peer) => {
  const m = {
    peer,
    filters: {},
    drafts: new Drafts(),
    data: null,
    attempt: 0,
    stamp: null,
    lastRefresh: 0,
    lastRoute: { view: 'deck' },
    cachedEpoch: 0
  }
  peer.onPing = () => {
    if (current() === m) bars()
  }
  models.set(peer.id, m)
  return m
}
const harmless = () => ({ persistent: false, db: false, local: false })
let capability
const same = (m, serial, epoch) =>
  models.get(m.peer.id) === m && m.peer.ready && m.peer.serial === serial && m.peer.epoch === epoch
function clearModel(m, hard = true) {
  m.attempt++
  m.pending = null
  m.catalogWrite = null
  m.data = null
  m.cachedEpoch = 0
  m.stamp = null
  m.lastRefresh = 0
  markLocked(m.peer)
  if (hard) {
    m.drafts.clear()
    m.filters = {}
    m.lastRoute = { view: 'deck' }
    m.deck = null
  }
}
function cleanup() {
  ++scene
  for (const end of killers)
    try {
      end()
    } catch {}
  killers = []
  viewActions = new Map()
}
function leaveAll() {
  dismiss()
  cleanup()
  for (const m of [...models.values()]) {
    clearModel(m)
    m.peer.close('idle', false)
    if (!m.peer.saved) models.delete(m.peer.id)
  }
  route = { view: 'home' }
  selected = null
  $('#urgent').replaceChildren()
  $('#soon').replaceChildren()
  toast('')
  render()
}
function activeCount() {
  return peerList().filter((p) => p.phase !== 'idle').length
}
function handleIdle() {
  if (activeCount() && Date.now() - lastAction >= idle) {
    leaveAll()
    toast('Nach 15 Minuten ohne Eingabe wurden alle Verbindungen getrennt.')
    return true
  }
  return false
}
function noteActivity(event) {
  if (!event.isTrusted) return
  if (handleIdle()) {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  lastAction = Date.now()
  if (
    $('#soon').childElementCount &&
    !(event.target instanceof Element && event.target.closest('#soon'))
  )
    $('#soon').replaceChildren()
}
for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input'])
  document.addEventListener(type, noteActivity, { capture: true, passive: false })
function notify(peer) {
  const model = models.get(peer.id)
  if (!model || peer !== model.peer) return
  const active = model === current()
  if (!peer.ready) {
    clearModel(model, !['retry', 'failed', 'joining'].includes(peer.phase))
    if (active) dismiss()
  } else if (model.cachedEpoch !== peer.epoch) {
    clearModel(model, false)
    model.cachedEpoch = peer.epoch
  }
  if (active) render()
  else bars()
}
function preload(record) {
  const p = new Remote(record, notify)
  p.saved = true
  p.mode = 'remember'
  return add(p)
}
function loadKnown() {
  let known
  try {
    known = loadDevices()
    startupWarning = ''
  } catch (error) {
    startupWarning = say(error)
    known = []
  }
  for (const r of known) {
    const m = models.get(r.id)
    if (
      m?.peer.saved &&
      m.peer.record.revision === r.revision &&
      m.peer.record.endpoint === r.endpoint &&
      m.peer.record.publicKeyB64 === r.publicKeyB64
    ) {
      if (m.peer.record.name !== r.name) {
        markLocked(m.peer)
        if (current() === m) dismiss()
        m.peer.record = r
      }
      continue
    }
    if (m) {
      m.peer.close('idle', false)
      clearModel(m)
      if (current() === m) dismiss()
    }
    preload(r)
  }
  for (const m of [...models.values()])
    if (m.peer.saved && !known.some((r) => r.id === m.peer.id)) {
      if (m === current()) {
        dismiss()
        selected = null
        route = { view: 'home' }
      }
      m.peer.close('idle', false)
      clearModel(m)
      models.delete(m.peer.id)
    }
}
async function reload(m = current(), force = false) {
  if (!m || !m.peer.ready) return
  const { peer } = m,
    { serial, epoch } = peer
  if (m.pending && !force) return m.pending
  const attempt = ++m.attempt
  const pump = async () => {
    // Git can materialize a folder before Orca has registered its metadata.
    // A refresh while changing views must observe the acknowledged catalog.
    if (m.catalogWrite) await m.catalogWrite.catch(() => {})
    if (!same(m, serial, epoch) || attempt !== m.attempt) throw cancelError()
    const ready = await collect(peer)
    if (!same(m, serial, epoch) || attempt !== m.attempt) throw cancelError()
    m.data = ready
    m.cachedEpoch = epoch
    m.lastRefresh = Date.now()
    return ready
  }
  const task = pump()
  m.pending = task
  try {
    return await task
  } finally {
    if (m.pending === task) m.pending = null
  }
}
function connectStatus(peer) {
  if (peer.demo) return 'Demo · lokal'
  if (peer.ready && peer.latency) return phaseName(peer.phase) + ' · ' + peer.latency + ' ms'
  return phaseName(peer.phase)
}
function hostLine(peer) {
  return `<span class="row-content"><strong dir="auto">${e(peer.record.name)}</strong><small>${dot(peer.demo ? 'demo' : peer.phase)}${e(peer.demo ? 'Demo' : phaseName(peer.phase))}</small></span>`
}
function peerRows() {
  return peerList()
    .map(
      (p) =>
        `<div class="system ${p.id === selected ? 'current' : ''}"><button data-do="choose" type="button" ${key(p.id)} class="machine" ${p.id === selected ? 'aria-current="true"' : ''}>${ic(p.demo ? 'Monitor' : p.status?.headless ? 'Server' : 'Laptop', 21)}${hostLine(p)}</button>${ib('system-info', 'Details zu ' + p.record.name, 'Ellipsis', p.id)}</div>`
    )
    .join('')
}
function nav(wide) {
  return tabs
    .map(([name, t, icon]) => {
      const title = wide ? t : { overview: 'Start', terms: 'Terminal' }[name] || t
      return `<button data-do="view" data-key="${name}" aria-label="${e(title)}" type="button" ${currentTab(route) === name ? 'aria-current="page"' : ''}>${ic(icon, wide ? 19 : 22)}<span>${e(title)}</span></button>`
    })
    .join('')
}
function bars() {
  distinguishDemo()
  const m = current(),
    p = m?.peer,
    ready = !!p?.ready
  const all = peerList()
  document.title = p ? p.record.name + ' · Orca Remote' : 'Orca Remote'
  $('#app').classList.toggle('has-device', !!p)
  $('#app').classList.toggle('opening', !all.length)
  $('#app').classList.toggle('has-tabs', ready)
  $('#app').classList.toggle('custom', !!p && !p.locked)
  $('#add').hidden = !all.length
  patch(
    systems,
    all.length
      ? `<span class="eyebrow">Rechner</span>${peerRows()}`
      : `<div class="rail-welcome"><div class="eyebrow">Dein Tailnet</div>${btn('home', 'Erste Schritte', 'Waves', 'nav-start', undefined, 'aria-current="page"')}${btn('demo', 'Demo öffnen', 'CirclePlay', 'nav-start')}</div>`
  )
  patch($('#wide-actions'), ready ? nav(true) : '')
  patch($('#narrow-actions'), ready ? nav(false) : '')
  patch(
    foot,
    `<div class="rail-links">${btn('diagnostics', 'Browser prüfen', 'Activity', 'text')}${btn('help', 'Verbindungshilfe', 'CircleHelp', 'text')}${btn('privacy', 'Datenschutz & Lizenzen', 'ShieldCheck', 'text')}</div>`
  )
  const deviceSwitcher = p
    ? `<button class="switch" type="button" data-do="devices" title="Rechner wechseln">${dot(p.demo ? 'demo' : p.phase)}<span class="row-content"><strong dir="auto">${e(p.record.name)}</strong><small id="network-status">${e(connectStatus(p))}</small></span>${ic('ChevronDown', 16)}<span class="sr-only">Rechner wechseln</span></button>`
    : `<button class="brand narrow" data-do="home"><img src="${e($('.brand img').getAttribute('src'))}" width="32" height="32" alt="">Orca <strong>Remote</strong></button><span class="wide bar-title">${ic('Network', 19)} Private Verbindung</span>`
  const lockBtn = ready
    ? `<button type="button" class="mode-btn ${p.locked ? '' : 'active'}" data-do="toggle" aria-label="${p.locked ? 'Lesemodus, Steuerung erlauben' : 'Steuerung sperren'}" title="${p.locked ? 'Steuerung erlauben' : 'Steuerung sperren'}">${ic(p.locked ? 'LockKeyhole' : 'LockKeyholeOpen', 17)}<span>${p.locked ? 'Lesemodus' : 'Steuerung'}</span></button>`
    : ''
  const controls = p
    ? lockBtn +
      (ready ? ib('refresh', 'Aktualisieren', 'RefreshCw', undefined, '', 'wide') : '') +
      ib('system-info', 'Rechner verwalten', 'Ellipsis', p.id) +
      (p.phase !== 'idle' ? ib('disconnect', 'Trennen', 'Power', p.id, '', 'wide danger') : '')
    : ib('diagnostics', 'Browser prüfen', 'Activity') + ib('help', 'Verbindungshilfe', 'CircleHelp')
  const padNav = ready
    ? `<nav class="pad-nav" aria-label="Orca">${ib('view', 'Zur Übersicht', 'LayoutDashboard', 'overview')}</nav>`
    : ''
  const screen =
    ready && document.fullscreenEnabled
      ? document.fullscreenElement
        ? ib('fullscreen', 'Vollbild beenden', 'Minimize2')
        : ib('fullscreen', 'Vollbild', 'Maximize2', undefined, '', 'pad-expand')
      : ''
  patch(
    bar,
    padNav +
      deviceSwitcher +
      `<div class="tools">${controls}${ready ? ib('pad-help', 'Bedienung', 'Keyboard', undefined, '', 'pad-guide') : ''}${screen}${githubLink()}</div>`
  )
  const header = $('#notice')
  const message = startupWarning
    ? '<div class="repair">' +
      hint(startupWarning, 'warn') +
      btn('repair-list', 'Liste zurücksetzen', null, 'quiet danger') +
      '</div>'
    : p?.problem
      ? hint(p.problem, 'warn')
      : ''
  patch(
    header,
    message +
      (p?.demo
        ? `<div class="demo-strip">${ic('CirclePlay', 16)}<span>Demo · keine echte Verbindung</span>${btn('end-demo', 'Demo beenden', null, 'text')}</div>`
        : '')
  )
}
function renderHome() {
  if (!models.size) return welcome()
  return (
    head('Deine Rechner', btn('pair', 'Rechner verbinden', 'Plus', 'primary'), 'Orca Remote') +
    `<div class="device-grid">${peerList()
      .map(
        (p) => `<div class="device-card">${hostLine(p)}
   <code dir="ltr">${p.demo ? 'Lokale Beispieldaten' : e(address(p.record.endpoint).display)}</code>
   <div class="buttons">${btn('choose', p.ready ? 'Öffnen' : p.saved ? 'Verbinden' : 'Anzeigen', p.ready ? 'ArrowRight' : 'Link2', 'quiet', p.id)}${ib('system-info', 'Details zu ' + p.record.name, 'Info', p.id)}</div>
  </div>`
      )
      .join('')}</div>
  <div class="buttons">${peerList().some((p) => p.demo) ? btn('end-demo', 'Demo beenden', 'Power') : btn('demo', 'Demo ausprobieren', 'CirclePlay')}${activeCount() ? btn('disconnect-all', 'Alle trennen', 'Unplug', 'text danger') : ''}</div>
  ${section('So funktioniert es', instructionsHome())}`
  )
}
function instructionsHome() {
  return `<p>Gespeicherte Geräte verbindest du einzeln. Für weitere Rechner erzeugst du jeweils einen eigenen Zugangslink. Jede Verbindung startet im Lesemodus.</p><div class="buttons">${btn('help', 'Anleitung', 'BookOpen', 'quiet')}${btn('privacy', 'Datenschutz & Lizenzen', 'ShieldCheck', 'text')}</div>`
}
function draftsAction(id) {
  const count = models.get(id)?.drafts.size
  return count ? btn('rescue', 'Entwürfe sichern (' + count + ')', 'Save', 'quiet', id) : ''
}
function offline(p) {
  const loading = ['joining', 'retry'].includes(p.phase)
  return `<section class="offline">${loading ? busy(p.phase === 'retry' ? 'Erneut verbinden …' : 'Verbindung prüfen …') : ic(p.phase === 'idle' ? 'Laptop' : 'WifiOff', 42)}<h1>${e(p.record.name)}</h1>
 <code>${e(address(p.record.endpoint).display)}</code>
 <p>${e(p.message || (loading ? 'Warte auf die Antwort von Orca.' : 'Dieser Rechner ist getrennt.'))}</p>
 <div class="buttons">
 ${loading ? btn('disconnect', 'Abbrechen', 'X', 'quiet', p.id) : p.saved && p.phase !== 'blocked' && p.fault !== 'keygone' ? btn('choose', 'Verbinden', 'Link2', 'primary', p.id) : btn('replace', 'Neuer Zugangslink', 'KeyRound', 'primary', p.id)}
 ${draftsAction(p.id)}${btn('help', 'Verbindungshilfe', 'CircleHelp')}${!loading ? btn('system-info', 'Gerät verwalten', 'SlidersHorizontal', 'text', p.id) : ''}</div></section>`
}
async function unlock(m = current()) {
  if (!m || !m.peer.ready || current() !== m) return false
  const p = m.peer
  if (!p.locked) return true
  const { epoch, serial } = p,
    seq = scene
  const yes = await sheet({
    title: p.demo ? 'Demo-Steuerung erlauben?' : 'Steuerung erlauben?',
    save: p.demo ? 'Demo freigeben' : 'Steuerung erlauben',
    body:
      `<div class="peer-card">${ic('Laptop', 24)}<div><strong>${e(p.record.name)}</strong><code dir="ltr">${p.demo ? 'Lokale Demo' : e(address(p.record.endpoint).display)}</code></div></div>` +
      (p.demo
        ? hint('Alle Eingaben bleiben in dieser Simulation.')
        : hint(
            'Du kannst auf diesem Gerät Agenten steuern, Dateien überschreiben und Befehle mit den Rechten von Orca ausführen.',
            'warn'
          )) +
      '<p>Beim Rechnerwechsel, beim Trennen und nach einem Verbindungsverlust wird die Steuerung wieder gesperrt.</p>'
  })
  if (!yes || seq !== scene || current() !== m || !same(m, serial, epoch)) return false
  authorize(p)
  bars()
  return true
}
function makeContext(m, seq) {
  const { peer } = m,
    { serial, epoch } = peer
  const live = () => seq === scene && m === current() && same(m, serial, epoch)
  const guard = () => {
    const guardPeer = checkMutation(peer)
    return () => {
      if (!live() || (document.visibilityState === 'hidden' && Date.now() - lastAction > idle))
        throw cancelError()
      guardPeer()
    }
  }
  const changeCatalog = async (method, params, options) => {
    need(!m.catalogWrite, 'Die vorherige Projektänderung läuft noch.')
    if (!live()) throw cancelError()
    const task = (m.catalogWrite = peer.send(method, params, options))
    toast('Projektliste wird aktualisiert …')
    try {
      return await task
    } finally {
      if (m.catalogWrite === task) m.catalogWrite = null
    }
  }
  const dispose = (f) => killers.push(f)
  const every = (ms, fn) => {
    const t = setInterval(() => {
      if (live() && !document.hidden)
        Promise.resolve(fn()).catch((err) => {
          if (live()) displayError(err)
        })
    }, ms)
    dispose(() => clearInterval(t))
  }
  return {
    peer,
    data: m.data,
    model: m,
    root: main,
    route,
    drafts: m.drafts,
    live,
    guard,
    changeCatalog,
    on: (name, fn) => viewActions.set(name, fn),
    dispose,
    every,
    done: (t) => {
      if (live()) toast(t)
    },
    dismiss,
    unlock: () => unlock(m),
    reload: () => reload(m, true),
    go: (r) => {
      if (live()) return navigate(r)
    },
    destination: (name, w) =>
      `<div class="peer-card">${ic('Monitor', 22)}<div><span class="eyebrow">${e(peer.record.name)}</span><strong dir="auto">${e(name)}</strong>${w ? `${name === (w.displayName || w.branch) ? '' : `<span>${e(w.displayName || w.branch)}</span>`}<code dir="ltr">${e(w.path)}</code>` : ''}</div></div>`
  }
}
async function render(refresh = false, { preserve = false } = {}) {
  cleanup()
  const m = current(),
    p = m?.peer,
    seq = scene
  bars()
  const prev = main.scrollTop
  if (!preserve) main.scrollTop = 0
  main.className = route.view
  main.removeAttribute('aria-busy')
  if (!p) {
    main.innerHTML = renderHome()
    return
  }
  if (!p.ready) {
    main.innerHTML = offline(p)
    return
  }
  try {
    if (!m.data || refresh) {
      main.setAttribute('aria-busy', 'true')
      if (!preserve) main.innerHTML = busy('Daten von ' + p.record.name + ' laden …')
      await reload(m, refresh)
      if (seq !== scene || !p.ready) return
      main.removeAttribute('aria-busy')
    }
    if (seq !== scene || !p.ready || !m.data) return
    await renderView(makeContext(m, seq))
    if (scene !== seq) return
    if (preserve) main.scrollTop = prev
  } catch (err) {
    if (scene !== seq || err?.code === 'cancelled') return
    main.removeAttribute('aria-busy')
    main.innerHTML =
      errorState(say(err)) + btn('view', 'Zur Übersicht', 'ArrowLeft', 'text center', 'overview')
  }
}
function navigate(target, refresh = false) {
  dismiss()
  route = target
  const m = current()
  if (m) m.lastRoute = target
  return render(refresh).then(() => {
    if (route === target && !isSheet() && !main.contains(document.activeElement))
      main.focus({ preventScroll: true })
  })
}
async function choose(id) {
  dismiss()
  const old = current(),
    m = models.get(id)
  need(!id || m, 'Das Gerät ist nicht mehr vorhanden.')
  if (m !== old) {
    if (old) markLocked(old.peer)
    if (m) markLocked(m.peer)
  }
  selected = m?.peer.id ?? null
  route = m?.lastRoute ?? { view: 'home' }
  if (!m) return render()
  const p = m.peer
  if (p.saved && !p.ready && !['retry', 'joining'].includes(p.phase)) {
    const ticket = p.serial
    await render()
    const cap = await capability
    if (m !== current() || p.serial !== ticket) return
    try {
      await p.connect({ capability: cap })
    } catch (err) {
      if (!p.message) displayError(err)
    }
    return
  }
  return render(!!p.ready)
}
async function newPeer(scan = false) {
  dismiss()
  const choice = await pairing(
    startupWarning ? capability.then((cap) => ({ ...cap, persistent: false })) : capability,
    records,
    scan === true
  )
  if (!choice) return
  const p = new Remote(choice.record, notify)
  p.mobileOffer = choice.offer.scope === 'mobile'
  add(p)
  const old = current()
  if (old) markLocked(old.peer)
  selected = p.id
  route = { view: 'deck' }
  try {
    await p.connect(choice)
  } catch (err) {
    if (!p.message) displayError(err)
  } finally {
    choice.offer.deviceToken = ''
  }
}
async function disconnect(m, { remove = false, again = false } = {}) {
  if (!m || !models.has(m.peer.id)) return
  const p = m.peer
  if (p.demo) return endDemo()
  dismiss()
  const extra = m.drafts.size
    ? ' Nicht gespeicherte Entwürfe in diesem Tab gehen verloren. Du kannst sie vorher unter „Rechner verwalten“ sichern.'
    : ''
  const title =
    remove && p.saved
      ? 'Gerät vergessen?'
      : again
        ? 'Zugang ersetzen?'
        : p.ready
          ? 'Verbindung trennen?'
          : p.saved
            ? 'Verbindungsversuch beenden?'
            : 'Eintrag entfernen?'
  const msg =
    p.record.name +
    (remove && p.saved
      ? ' und den Geräteschlüssel aus diesem Browser entfernen? Widerrufe den Zugriff zusätzlich auf dem Orca-Rechner.'
      : p.saved
        ? ' bleibt gespeichert. Die Verbindung endet in diesem Tab.'
        : ' wird aus diesem Tab entfernt. Für eine neue Verbindung brauchst du einen neuen Link.') +
    extra
  if (
    !(await confirmAction(
      title,
      msg,
      remove ? 'Vergessen' : again ? 'Entfernen und neu koppeln' : p.saved ? 'Trennen' : 'Entfernen',
      { negative: true }
    ))
  )
    return
  if (!models.has(p.id)) return
  if (remove && p.saved) {
    const cap = await capability
    need(cap.db, 'Der Schlüsselspeicher ist aktuell nicht erreichbar. Die Kopplung bleibt erhalten.')
    await cap.store.remove(keyId(p.record))
    updateDevice(p.record, { remove: true })
  }
  p.close('idle', false)
  clearModel(m)
  if (remove || !p.saved) models.delete(p.id)
  if (current() === m || selected === p.id) {
    selected = null
    route = { view: 'home' }
    await render()
  } else bars()
  if (again) return newPeer()
}
async function disconnectAll() {
  dismiss()
  if (!activeCount()) return
  if (
    !(await confirmAction(
      'Alle Verbindungen trennen?',
      'Ungespeicherte Entwürfe in diesem Tab gehen verloren. Gemerkte Rechner bleiben in der Liste. Für alle anderen Geräte brauchst du neue Zugangslinks.',
      'Alle trennen',
      { negative: true }
    ))
  )
    return
  leaveAll()
}
function demo() {
  dismiss()
  let p = peerList().find((x) => x.demo)
  if (!p) {
    p = new Demo(false, notify)
    add(p)
    add(new Demo(true, notify))
  }
  return choose(p.id)
}
async function endDemo() {
  dismiss()
  if (
    !(await confirmAction(
      'Demo beenden?',
      'Beide Beispielrechner und alle Änderungen in der Demo werden aus diesem Tab entfernt.',
      'Demo beenden'
    ))
  )
    return
  let active = false
  for (const m of [...models.values()])
    if (m.peer.demo) {
      if (m === current()) active = true
      m.peer.close()
      clearModel(m)
      models.delete(m.peer.id)
    }
  if (active || !current()) return choose(null)
  bars()
}
function devices() {
  return sheet({
    title: 'Rechner',
    body: `<div class="switch-list">${peerRows()}</div>
 <div class="buttons">${btn('pair', 'Rechner hinzufügen', 'Plus', 'primary')}${btn('home', 'Startseite', 'LayoutDashboard')}</div>
 <div class="buttons">${btn('help', 'Anleitung', 'BookOpen', 'text')}${btn('diagnostics', 'Browser prüfen', 'Activity', 'text')}${btn('privacy', 'Datenschutz & Lizenzen', 'ShieldCheck', 'text')}</div>${activeCount() ? btn('disconnect-all', 'Alle trennen', 'Unplug', 'text danger') : ''}`
  })
}
async function details(id) {
  const m = models.get(id)
  if (!m) return devices()
  const p = m.peer,
    r = p.record,
    s = p.status,
    active = current() === m
  const finger = p.demo ? null : await identity(r.publicKeyB64)
  if (models.get(id) !== m) return
  const values = [
    ['Status', connectStatus(p)],
    ['Modus', p.locked ? 'Lesemodus' : 'Steuerung'],
    ['Zugang', p.demo ? 'Demo' : p.saved ? 'Gerät gemerkt' : 'Nur diese Sitzung']
  ]
  if (!p.demo)
    values.push(
      ['Adresse', r.endpoint],
      ['Freigabe', p.mobileOffer ? 'Orca Mobile · direkt' : 'Orca-Server']
    )
  if (s)
    values.push(
      ['Rechnername', s.machineName],
      ['System', osName(s.platform)],
      ['Orca', s.appVersion],
      ['Typ', s.headless ? 'Server' : 'Desktop']
    )
  if (!p.demo && s?.liveTabCount != null) values.push(['Offene Tabs', String(s.liveTabCount)])
  if (s?.graphStatus)
    values.push([
      'Arbeitsbereiche',
      new Map([
        ['ready', 'Bereit'],
        ['reloading', 'Werden geladen'],
        ['unavailable', 'Nicht verfügbar']
      ]).get(s.graphStatus) || 'Unbekannter Stand'
    ])
  if (!p.demo && p.lastSeen) values.push(['Letzte Antwort', shortDate(p.lastSeen)])
  return sheet({
    title: r.name,
    intro: 'Rechnerdetails',
    body:
      facts(values) +
      (finger
        ? `<details><summary>${e(finger.label)}</summary><code class="id">${e(finger.text)}</code></details>`
        : '') +
      (p.message ? hint(p.message, p.phase === 'idle' ? '' : 'warn') : '') +
      `<div class="buttons">
  ${!active || (p.saved && !p.ready && !['joining', 'retry'].includes(p.phase)) ? btn('choose', p.ready ? 'Öffnen' : p.saved ? 'Verbinden' : 'Ansehen', 'Link2', 'primary', id) : ''}
  ${draftsAction(id)}${!p.demo ? btn('rename', 'Umbenennen', 'Pencil', 'quiet', id) : ''}
  ${p.ready ? btn('refresh-peer', 'Verbindung prüfen', 'Activity', 'quiet', id) : ''}
  ${p.phase !== 'idle' ? btn('disconnect', p.demo ? 'Demo beenden' : 'Trennen', 'Power', 'text danger', id) : ''}
  </div>` +
      (p.saved
        ? `<div class="buttons">${btn('forget', 'Gerät vergessen', 'Trash2', 'text danger', id)}${btn('replace', 'Zugang ersetzen', 'KeyRound', 'text', id)}</div>`
        : '') +
      (p.demo
        ? hint('In der Demo arbeitest du mit lokalen Beispieldaten.')
        : hint(
            'Sperre einen verlorenen Zugang auch auf dem entfernten Rechner in den Orca-Einstellungen.'
          )) +
      `<div class="buttons">${btn('diagnostics', 'Browser prüfen', 'Activity', 'text')}${btn('help', 'Verbindungshilfe', 'CircleHelp', 'text')}${btn('privacy', 'Datenschutz & Lizenzen', 'ShieldCheck', 'text')}</div>`
  })
}
async function rename(id) {
  const m = models.get(id)
  if (!m || m.peer.demo) return
  const p = m.peer
  const name = await sheet({
    title: 'Rechner umbenennen',
    body:
      input('name', 'Name in diesem Browser', p.record.name, 'autofocus maxlength="48"') +
      hint('Der Name des Rechners in Tailscale und Orca bleibt unverändert.'),
    save: 'Speichern',
    submit: (f) => checkAlias(f.name, records(), id)
  })
  if (!name || models.get(id) !== m) return
  const next = { ...p.record, name }
  if (p.saved) updateDevice(next)
  p.record = next
  markLocked(p)
  if (current() === m || !current()) await render()
  else bars()
  toast('Anzeigename gespeichert.')
}
async function repair() {
  if (!startupWarning) return
  const raw = localStorage.getItem(CONFIG)
  if (
    !(await confirmAction(
      'Lokale Liste zurücksetzen?',
      'Entfernt die beschädigte Geräteliste und die gespeicherten Schlüssel dieser App aus diesem Browser. Für die Rechner brauchst du neue Links. Widerrufe alte Zugänge in Orca.',
      'Zurücksetzen',
      { negative: true }
    ))
  )
    return
  await resetBrokenDevices(raw, await capability)
  loadKnown()
  await render()
  toast('Liste zurückgesetzt. Du kannst einen neuen Zugangslink verwenden.')
}
const actions = {
  'repair-list': repair,
  rescue: (id) => {
    const m = models.get(id)
    if (m) return m.drafts.rescue(m.peer.record.name)
  },
  home: () => choose(null),
  pair: () => newPeer(),
  scan: () => newPeer(true),
  demo,
  help,
  privacy,
  diagnostics: () => diagnostics(capability),
  devices,
  choose,
  'system-info': details,
  'end-demo': endDemo,
  rename,
  disconnect: (id) => disconnect(models.get(id)),
  forget: (id) => disconnect(models.get(id), { remove: true }),
  replace: (id) => disconnect(models.get(id), { remove: true, again: true }),
  'disconnect-all': disconnectAll,
  fullscreen: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      toast('Vollbild ist in diesem Browserfenster nicht verfügbar.')
    }
  },
  toggle: () => {
    const p = current()?.peer
    if (p?.ready) {
      if (p.locked) return unlock()
      markLocked(p)
      bars()
      toast('Steuerung gesperrt.')
    }
  },
  view: (key) => {
    if (key === 'deck' && current()?.deck) current().deck.split = false
    if (current()?.peer?.ready && tabs.some((x) => x[0] === key)) return navigate({ view: key }, true)
  },
  'refresh-peer': async (id) => {
    const p = models.get(id)?.peer
    if (!p?.ready) return
    dismiss()
    await p.pulse(true)
    if (!p.ready) return
    toast(p.demo ? 'Die Demo benötigt keine Verbindung.' : 'Verbindung aktiv · ' + p.latency + ' ms')
    bars()
  },
  refresh: () => render(true, { preserve: true }),
  dismiss: () => $('#urgent').replaceChildren(),
  extend: () => {
    lastAction = Date.now()
    $('#soon').replaceChildren()
    toast('Sitzung verlängert.')
  },
  cancel: () => dismiss()
}
const acting = new Set()
document.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-do]')
  if (!button || button.disabled || !button.isConnected || (isSheet() && !button.closest('#dialog')))
    return
  const { do: name, key } = button.dataset
  const handler = viewActions.get(name) || (Object.hasOwn(actions, name) && actions[name])
  if (!handler || acting.has(button)) return
  acting.add(button)
  try {
    await handler(key, button, event)
  } catch (error) {
    if (error?.code === 'cancelled') return
    if (isSheet() && !error?.uncertain) formError(say(error))
    else displayError(error)
  } finally {
    acting.delete(button)
  }
})
window.addEventListener('storage', (event) => {
  if (event.key !== CONFIG && event.key !== null) return
  const prev = current(),
    name = prev?.peer.record.name
  loadKnown()
  if (prev !== current() || !current() || prev?.peer.record.name !== name) render()
  else bars()
})
window.addEventListener('pagehide', leaveAll)
document.addEventListener('fullscreenchange', bars)
document.addEventListener('visibilitychange', () => {
  if (handleIdle()) return
  if (document.hidden) return
  for (const p of peerList()) if (p.ready) void p.pulse(true)
})
window.addEventListener('online', () => {
  for (const p of peerList()) void p.pulse(true)
})
function start() {
  if (window.top !== window.self) {
    document.body.textContent = 'Öffne Orca Remote als eigene Seite.'
    return
  }
  if (location.search || (location.hash && location.hash !== '#main')) {
    // Access links belong exclusively in the pairing field.
    try {
      const u = new URL(location.href)
      u.search = u.hash = ''
      history.replaceState(null, '', u.href)
    } catch {}
  }
  capability = Promise.race([
    probeStore().catch(harmless),
    new Promise((resolve) => setTimeout(() => resolve(harmless()), 7000))
  ])
  $('#add').innerHTML = ic('Plus', 19)
  loadKnown()
  void render()
  setInterval(() => {
    if (handleIdle() || document.hidden) return
    if (activeCount() && Date.now() - lastAction >= idle - 65000 && !$('#soon').childElementCount)
      $('#soon').innerHTML =
        hint('Die Sitzung endet in etwa einer Minute. Sichere offene Entwürfe.', 'warn') +
        btn('extend', 'Verbunden bleiben', 'Clock3')
    if (isSheet()) return
    const m = current()
    if (
      !m?.peer.ready ||
      route.view !== 'overview' ||
      m.pending ||
      Date.now() - m.lastRefresh < limit ||
      document.getSelection()?.toString() ||
      (main.contains(document.activeElement) && main !== document.activeElement)
    )
      return
    void render(true, { preserve: true })
  }, 2400)
}
start()
