import { $, e, clean, clock, match, need, say } from './support.js'
import {
  btn,
  ib,
  ic,
  sheet,
  isSheet,
  input,
  area,
  select,
  opt,
  patch,
  hint,
  toast,
  displayError,
  empty
} from './ui.js'
import { agentTitle, agentName, capable } from './catalog.js'
import { chat } from './chats.js'
import {
  assign,
  assignable,
  binding,
  bank,
  code,
  commands,
  currentAgents,
  defaults,
  dialMotion,
  direction,
  effortLabel,
  emptyChat,
  focusAgent,
  levels,
  light,
  makeDeck,
  presets,
  releasePoint,
  verifyLevel,
  settings,
  stateName,
  verifyAgent
} from './tasten.js'
import { keypad, keycap, legend, spring } from './pad.js'
import { dictate, microphone } from './dictate.js'
import { arrange, positionKeys, restore } from './arrange.js'

const name = (a) => [agentTitle(a), agentName(a.agent), clean(a.workspace)].filter(Boolean).join(' · ')
const arrows = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']
const safely = (fn) => Promise.resolve().then(fn).catch(displayError)

function controls(ctx, stick, knob, insert, turn) {
  const grid = knob.closest('.key-grid')
  grid.addEventListener('click', (ev) => {
    const id = ev.target.closest('[data-piece]')?.dataset.piece
    if (!id) return
    // Chat and bank changes rebuild the keyboard before the next paint.
    requestAnimationFrame(() => {
      const cell = $('.key-grid [data-piece="' + id + '"]', ctx.root)
      if (!cell) return
      const face = $('.capface,.bank-disk,.knob,.cap-stick', cell)
      const depth = Math.max(2, Math.min(7, cell.clientHeight * 0.045))
      spring(face, { translate: '0 ' + depth + 'px', scale: '0.966' })
    })
  })
  function drag(target, isStick) {
    let start,
      dragged = false
    const reset = () => {
      start = null
      target.classList.remove('tracking')
      target.style.removeProperty('--x')
      target.style.removeProperty('--y')
      target.style.removeProperty('--turn')
    }
    target.addEventListener('pointerdown', (ev) => {
      if (!ev.isPrimary || ev.button !== 0 || start || target.disabled) return
      dragged = false
      const { left, top, width, height } = target.getBoundingClientRect()
      const radius = Math.min(width, height) / 2
      const x = ev.clientX,
        y = ev.clientY
      start = { id: ev.pointerId, x, y, radius, last: ev }
      if (!isStick) start.sweep = dialMotion(x - left - width / 2, y - top - height / 2, radius)
      target.setPointerCapture(ev.pointerId)
    })
    function move(ev) {
      const x = ev.clientX - start.x,
        y = ev.clientY - start.y
      const distance = Math.hypot(x, y)
      if (distance > 8) dragged = true
      if (dragged) target.classList.add('tracking')
      if (!isStick) {
        const angle = start.sweep(x, y)
        target.style.setProperty('--turn', angle + 'deg')
        return Math.abs(angle) >= 13 ? Math.sign(angle) : 0
      }
      const r = Math.max(12, start.radius * 0.36, distance)
      target.style.setProperty('--x', x / r)
      target.style.setProperty('--y', y / r)
      if (Math.max(Math.abs(x), Math.abs(y)) < 14) return
      return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0
    }
    target.addEventListener('pointermove', (ev) => {
      if (ev.pointerId === start?.id) {
        start.last = ev
        move(ev)
      }
    })
    target.addEventListener('pointerup', (ev) => {
      if (ev.pointerId !== start?.id) return
      const step = move(releasePoint(ev, start.last))
      reset()
      if (dragged && step !== undefined && (isStick || step))
        safely(() => (isStick ? insert(step) : turn(step)))
    })
    const cancel = (ev) => {
      if (ev.pointerId !== start?.id) return
      dragged = true
      reset()
    }
    target.addEventListener('lostpointercapture', cancel)
    target.addEventListener('pointercancel', cancel)
    target.addEventListener('click', (ev) => {
      if (dragged && ev.detail) {
        ev.preventDefault()
        ev.stopPropagation()
      }
      dragged = false
    })
    target.addEventListener('keydown', (ev) => {
      const i = arrows.indexOf(ev.key)
      if (i < 0 || ev.ctrlKey || ev.altKey || ev.metaKey) return
      ev.preventDefault()
      if (ev.repeat || start) return
      if (isStick)
        spring($('.cap-stick', stick), { translate: ['0 -14%', '14% 0', '0 14%', '-14% 0'][i] })
      safely(() => (isStick ? insert(i) : turn(i < 2 ? 1 : -1)))
    })
  }
  drag(stick, true)
  drag(knob, false)
  let last = -Infinity
  knob.addEventListener(
    'wheel',
    (ev) => {
      if (ev.ctrlKey || ev.metaKey || !ev.deltaY) return
      ev.preventDefault()
      if (ev.timeStamp - last < 155) return
      last = ev.timeStamp
      safely(() => turn(ev.deltaY > 0 ? -1 : 1))
    },
    { passive: false }
  )
  const shortcut = (ev) => {
    if (
      isSheet() ||
      ev.ctrlKey ||
      ev.altKey ||
      ev.metaKey ||
      ev.shiftKey ||
      ev.repeat ||
      ev.isComposing ||
      !/^[1-6]$/.test(ev.key)
    )
      return
    if (!ev.target.closest('.keyboard') || ev.target.closest('input, textarea, select')) return
    ev.preventDefault()
    $('#seat-' + (Number(ev.key) - 1) + ' button', ctx.root)?.click()
  }
  ctx.root.addEventListener('keydown', shortcut)
  ctx.dispose(() => ctx.root.removeEventListener('keydown', shortcut))
}

async function customize(ctx, pad) {
  const result = await sheet({
    title: 'Tasten anpassen',
    intro: ctx.peer.record.name,
    save: 'Übernehmen',
    body: `<p>Diese Belegung gilt für die drei Ebenen dieses Rechners im aktuellen Tab. Um die fünf Befehle zu behalten, öffne danach „Layout“ und speichere deine Anordnung.</p>
   <div class="remap">${pad.keys
     .map((action, i) =>
       select(
         'key' + i,
         'Taste ' + (i + 1),
         Object.entries(commands)
           .map(([v, [text]]) => opt(v, text, v === action))
           .join('')
       )
     )
     .join('')}</div>
   <h3>Joystick und Vorlagen</h3><p>Eine Richtung fügt den Text als Entwurf ein. Du kannst ihn vor dem Senden ändern.</p>
   ${pad.texts.map(([title, text], i) => `<div class="macro">${input('name' + i, 'Joystick ' + direction[i], title, 'maxlength="18"')}${area('text' + i, 'Vorlage', text, 'rows="2" maxlength="4000"')}</div>`).join('')}
   ${btn('pad-defaults', 'Standardbelegung einsetzen', 'Undo2', 'text')}`,
    opened(form) {
      $('[data-do=pad-defaults]', form).onclick = () => {
        defaults.forEach((v, i) => {
          form.elements['key' + i].value = v
        })
        presets.forEach(([n, t], i) => {
          form.elements['name' + i].value = n
          form.elements['text' + i].value = t
        })
      }
    },
    submit: settings
  })
  if (!result || !ctx.live()) return
  Object.assign(pad, result)
  return true
}

export async function deck(ctx) {
  const { root, peer, model, on, live, go, data } = ctx
  const pad = (model.deck ??= makeDeck(data.hiddenSessions ? [] : data.agents))
  if (!pad.layout) {
    const warning = restore(pad)
    if (warning) ctx.done(warning)
  }
  let list = data.hiddenSessions ? [] : data.agents.filter(assignable)
  const entries = () => pad.slots.map((id) => (id ? list.find((x) => binding(x) === id) : null))
  const selected = pad.selected,
    group = pad.group ?? bank(selected),
    agent = entries()[selected],
    id = pad.slots[selected]
  let stale = !!data.errors.agents,
    refreshing = false
  const editTitle = 'Chat auf Taste legen'
  const first = group * 6
  const labels = pad.texts.map(([n], i) => direction[i] + ' · ' + n).join(' / ')
  root.innerHTML = `<div class="desk${pad.split ? '' : ' focus'}">
    <section class="keyboard" aria-label="Orca-Tasten">
     <header class="pad-line"><h1>Tasten</h1><button type="button" class="selected-chat" data-do="pad-show" title="Verlauf auf diesem Gerät anzeigen"><span>${code(selected)}</span><strong dir="auto">${e(agent ? agentTitle(agent) : 'Chat wählen')}</strong>${ic('MessageCircle', 18)}</button><div class="tools">${ib('pad-help', 'Bedienung', 'Keyboard')}${btn('pad-layout', 'Layout', 'LayoutGrid', 'text', undefined, 'aria-label="Layout bearbeiten" title="Layout bearbeiten · ' + e(pad.layout.name || 'Automatisch') + '"')}${ib('pad-setup', 'Tasten anpassen', 'SlidersHorizontal')}${ib('pad-fold', 'Tasten bildschirmfüllend', 'Grid2X2')}</div></header>
     <div class="hardware">${keypad(pad, entries())}</div>
     <span id="host-result" role="status" class="sr-only"></span>
     <div class="dial-line"><button type="button" data-do="pad-dial" id="dial-label"></button>${btn('pad-assign', 'Belegen', 'Pin', 'text', undefined, 'aria-label="Belegen" title="Chat auf Taste legen"')}</div>
     <div id="pad-strip" hidden>
      <span class="recipient"><b>${code(selected)}</b><span dir="auto">${e(agent && agentTitle(agent))}</span></span>
      ${ib('pad-hide', 'Entwurf behalten und ausblenden', 'X')}
     </div>
     ${legend()}
     <div class="pad-meta"><span id="pad-stamp"></span>${ib('pad-sync', 'Status aktualisieren', 'RefreshCw')}</div>
    </section>
    <section class="monitor" aria-label="Ausgewählter Chat">
     <header class="screen-label">${ib('pad-fold', 'Zurück zum Tastenfeld', 'Grid2X2')}<span id="pad-focus" role="status"></span>${btn('pad-assign', code(selected) + ' ändern', 'Pencil', 'text', selected)}</header>
     <div id="pad-notice" role="status"></div>
     <div id="pad-reader"></div>
    </section>
  </div>`
  positionKeys(ctx, pad.layout)
  const reader = $('#pad-reader', root),
    note = $('#pad-notice', root),
    dial = $('.encoder', root),
    stick = $('.stick', root)
  const split = (show) => {
    pad.split = show
    $('.desk', root).classList.toggle('focus', !show)
    if (show) {
      const history = $('#timeline', reader)
      if (history) history.scrollTop = history.scrollHeight
      $('.monitor', root).scrollIntoView({ block: 'nearest' })
    } else {
      root.scrollTop = 0
      $(group === bank(selected) ? '#seat-' + (selected % 6) + ' button' : '.bank-key', root)?.focus({
        preventScroll: true
      })
    }
  }
  on('pad-fold', () => split(false))
  const again = async (i, focus = true) => {
    if (!live() || !Number.isInteger(i) || i < 0 || i >= pad.slots.length) return
    pad.selected = i
    if (focus || selected !== i) pad.group = bank(i)
    await go({ view: 'deck' })
    if (focus && model.deck === pad && pad.selected === i)
      $('#seat-' + (i % 6) + ' button', root)?.focus({ preventScroll: true })
  }
  const desk = $('.desk', root)
  let switching = false
  const selectChat = async (i, create = false) => {
    if (!live() || switching || changing || writing || isSheet()) return
    const source = entries()[i]
    const dest = create ? pad.slots.indexOf(null) : i
    if (create) {
      need(
        data.canLaunch &&
          !data.hiddenSessions &&
          source?.session &&
          ['codex', 'claude'].includes(source.agent) &&
          data.work.some((w) => w.id === source.worktreeId && !w.ambiguous && !w.isArchived),
        'Wähle zuerst einen Codex- oder Claude-Chat in einem aktiven Projekt.'
      )
      need(dest >= 0, 'Alle Tasten sind belegt. Gib unter „Belegen“ zuerst eine Taste frei.')
    }
    if (!source)
      return ctx.done(
        code(i) +
          (pad.slots[i] ? ' ist nicht verfügbar.' : ' ist frei.') +
          ' Mit „Belegen“ ordnest du einen Chat zu.'
      )
    if (peer.demo && peer.locked && !create) return i === selected ? undefined : again(i)
    if (!(await ctx.unlock()) || !live() || switching || changing || writing) return
    const check = ctx.guard()
    const focused = desk.contains(document.activeElement) && document.activeElement
    const guard = () => {
      check()
      need(
        !stale && !isSheet() && pad.slots[i] === binding(source) && (!create || !pad.slots[dest]),
        'Prüfe die Taste und den aktuellen Verbindungsstand.'
      )
    }
    guard()
    switching = true
    busyDial()
    desk.inert = true
    desk.setAttribute('aria-busy', 'true')
    try {
      const target = create ? await emptyChat(peer, source, guard) : source
      if (create)
        need(
          !pad.slots.includes(binding(target)),
          'Der gemeldete Chat ist bereits belegt. Prüfe den Start in Orca.'
        )
      const notice = await focusAgent(peer, target, guard)
      guard()
      if (create) {
        list.unshift(target)
        if (data.agents !== list) data.agents.unshift(target)
        assign(pad, dest, binding(target))
      }
      if (dest !== selected || bank(dest) !== group) await again(dest)
      if (model.deck !== pad || pad.selected !== dest || !peer.ready || peer.locked) return
      const result = $('#host-result', root)
      if (!result) return
      result.textContent =
        code(dest) + ' · ' + (peer.demo ? 'In der Demo gewählt' : notice || 'Von Orca bestätigt')
      if (notice && !peer.demo) toast(notice)
      spring($('.selected-chat', root), { scale: '0.96' })
    } finally {
      desk.inert = false
      desk.removeAttribute('aria-busy')
      switching = false
      busyDial()
      if (live() && focused && document.activeElement === document.body)
        focused.focus({ preventScroll: true })
    }
  }
  async function pick(n = selected) {
    const choices = list.slice()
    const result = await sheet({
      title: editTitle,
      intro: peer.record.name,
      save: 'Belegen',
      body:
        select(
          'slot',
          'Taste',
          pad.slots
            .map((_, i) =>
              opt(
                i,
                code(i) +
                  ' · ' +
                  (entries()[i] ? agentTitle(entries()[i]) : pad.slots[i] ? 'Nicht verfügbar' : 'Frei'),
                i === n
              )
            )
            .join('')
        ) +
        input(
          'query',
          'Chats durchsuchen',
          '',
          'type="search" placeholder="Projekt, Agent oder Titel"'
        ) +
        select('chat', 'Chat', '') +
        hint(
          'Ist dieser Chat schon belegt, tauschen die beiden Tasten ihren Platz. Deine Zuordnung gilt bis zum Trennen.'
        ),
      opened(form) {
        const { slot, query, chat: box } = form.elements
        const update = () => {
          const q = query.value.trim(),
            active = pad.slots[Number(slot.value)]
          const options = choices
            .map((a, i) => {
              const k = pad.slots.indexOf(binding(a))
              const t = (k < 0 ? '' : code(k) + ' · ') + name(a)
              return match(t, q) ? opt(i, t, binding(a) === active) : ''
            })
            .join('')
          box.innerHTML =
            (q ? (options ? '' : opt('none', 'Keine Treffer')) : opt('', 'Frei lassen', !active)) +
            options
        }
        query.addEventListener('input', update)
        slot.addEventListener('change', () => {
          query.value = ''
          update()
        })
        update()
      },
      submit: ({ slot, chat }) => {
        need(chat === '' || choices[chat], 'Wähle einen Chat oder lass die Taste frei.')
        return { to: Number(slot), target: chat === '' ? null : binding(choices[chat]) }
      }
    })
    if (!result || !live()) return
    assign(pad, result.to, result.target)
    return again(result.to)
  }
  on('pad-assign', (k) => pick(k == null ? selected : Number(k)))
  on('pad-show', () => split(true))
  on('pad-select', (k) => selectChat(Number(k)))
  on('pad-bank', async () => {
    if (switching || changing || writing) return
    pad.group = (group + 1) % 3
    await go({ view: 'deck' })
    if (model.deck === pad) $('.bank-key', root)?.focus({ preventScroll: true })
  })
  const editKeys = async (result, button) => {
    if (!(await result) || !live()) return
    await go({ view: 'deck' })
    if (model.deck === pad && pad.selected === selected)
      $('[data-do="' + button + '"]', root)?.focus({ preventScroll: true })
  }
  on('pad-setup', () => editKeys(customize(ctx, pad), 'pad-setup'))
  on('pad-layout', () => editKeys(arrange(ctx, pad, entries()), 'pad-layout'))
  on('pad-help', () =>
    sheet({
      title: 'Dein Tastenfeld',
      intro: peer.record.name,
      body: `<p>Die Chattasten und die Ziffern 1 bis 6 wählen den Tab in Orca am Rechner. Auch beim zweiten Tipp bleibt die Tastatur hier stehen. Nur ein Tipp auf den Chatnamen öffnet den Verlauf auf diesem Gerät. Der schwarze Knopf blättert zwischen A, B und C. Dein Ziel bleibt beim Blättern erhalten.</p>
      ${legend()}<h3>Layout</h3><p>Über „Layout“ verschiebst du die Tasten. Ziehe an der blauen Ecke für die Größe. „Kappe“ ändert das Symbol. Speichere unter einem Namen, um die Anordnung, die Kappen und die fünf Befehle in diesem Browser zu behalten. Über den Namen wechselst du das Layout.</p>
      <h3>Drehrad</h3><p>Drehen, Scrollen oder die Pfeiltasten ändern die Denkstufe sofort in Orca. Ohne bekannte Stufen wechselst du den Chat. Ein Druck auf das Rad wählt den nächsten Chat. Über die Beschriftung unter dem Rad kannst du die verfügbaren Stufen abfragen.</p>
      <h3>Joystick und Diktat</h3><p>Ein Tipp blättert durch die Vorlagen, Ziehen wählt eine Richtung. Die Mikrofontaste startet und beendet ein lokales Diktat, wenn dein Browser es unterstützt. Sonst kannst du tippen. × behält den Entwurf beim Ausblenden. Nur „Senden“ übergibt den Text an Orca.</p>
      <ul>${pad.texts.map(([n], i) => `<li>${direction[i]} · ${e(n)}</li>`).join('')}</ul>
      <h3>Befehlstasten</h3><p>${pad.keys.map((k) => e(commands[k][0])).join(' · ')}</p>
      <p>„Neuer Chat“ legt einen leeren Chat mit demselben Agenten im aktuellen Projekt auf die erste freie Taste. Erlauben und Ablehnen zeigen die konkrete Rückfrage. Für offene Fragen wählst du die Antwort im Chat. Stopp unterbricht einen laufenden Auftrag erst nach Bestätigung.</p>
      <p>Über „Belegen“ ordnest du Chats zu. Unter „Tasten anpassen“ änderst du Befehle und Vorlagen für diese Verbindung. Tasten sind an ihre Sitzung gebunden, auch wenn Orca sie umsortiert.</p>`
    })
  )
  const open = () =>
    agent ? go({ view: 'chat', key: agent.key, fromDeck: true }) : go({ view: 'agents' })
  on('pad-full', open)
  const show = () => {
    const rows = entries()
    for (let i = first; i < first + 6; i++) {
      const a = rows[i]
      patch(
        $('#seat-' + (i % 6), root),
        keycap(a, i, selected, !!pad.slots[i] && !a, pad.layout.caps['s' + (i % 6)]?.icon)
      )
    }
    const a = rows[selected]
    patch(
      $('#pad-focus', root),
      `<i class="led ${a && !stale ? light(a) : 'free'}"></i><b>${code(selected)}</b>${e(stale ? 'Stand unklar' : a ? stateName(a) : id ? 'Nicht verfügbar' : 'Frei')}`
    )
    $('#pad-stamp', root).textContent = stale
      ? 'Veralteter Stand'
      : list.length + ' ' + (list.length === 1 ? 'Chat' : 'Chats') + ' · ' + clock(data.stamp)
  }
  const visibleNotice = () =>
    patch(
      note,
      stale
        ? hint('Chatliste nicht erreichbar. Aktualisiere vor einer Eingabe.', 'warn')
        : data.limited
          ? hint('Orca hat die Liste gekürzt.')
          : ''
    )
  async function refresh() {
    if (refreshing || switching || !live() || isSheet()) return
    refreshing = true
    try {
      const latest = data.hiddenSessions ? [] : await currentAgents(peer, list)
      if (!live() || switching || isSheet()) return
      list = latest
      data.agents = list
      data.stamp = Date.now()
      delete data.errors.agents
      stale = false
      const now = entries()[selected]
      if (!pad.custom && !pad.slots.some(Boolean) && list.length) {
        pad.slots = makeDeck(list).slots
        return again(0, false)
      }
      if (
        !!agent !== !!now ||
        (agent && name(agent) !== name(now) && strip.hidden && !writing && !changing)
      )
        return again(selected, false)
    } catch (error) {
      if (!live()) return
      stale = true
      data.errors.agents = say(error)
    } finally {
      refreshing = false
    }
    show()
    visibleNotice()
  }
  show()
  visibleNotice()
  on('pad-sync', () => {
    if (canList) void readLevel()
    return refresh()
  })
  ctx.every(3500, refresh)
  const resume = () => {
    if (!document.hidden) void safely(refresh)
  }
  document.addEventListener('visibilitychange', resume)
  ctx.dispose(() => document.removeEventListener('visibilitychange', resume))

  const strip = $('#pad-strip', root)
  const field = () => need($('#chat-input', root), 'Wähle zuerst einen Chat mit Eingabefeld.')
  let lastPreset,
    baseText = '',
    directionIndex = -1,
    mic
  function releaseMic() {
    mic?.close()
    mic = undefined
  }
  ctx.dispose(releaseMic)
  // The keyboard and the optional transcript share one composer and one send path.
  function showDraft(type = false) {
    const box = field()
    if (!pad.split && strip.hidden) {
      strip.insertBefore($('#compose', reader), strip.lastElementChild)
      strip.hidden = false
    }
    if (type) box.focus({ preventScroll: true })
    if (pad.split) box.scrollIntoView({ block: 'nearest' })
    return box
  }
  function hideDraft() {
    if (strip.hidden) return
    releaseMic()
    $('.reader', reader).append($('#compose', strip))
    strip.hidden = true
    lastPreset = undefined
    stick.focus({ preventScroll: true })
  }
  on('pad-hide', hideDraft)
  strip.onkeydown = (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault()
      hideDraft()
    }
  }
  function insert(text, preset = false) {
    if (!live()) return
    const box = showDraft()
    need(!box.readOnly, 'Beende das Diktat oder warte, bis die letzte Eingabe bestätigt ist.')
    const before = preset && !pad.split && box.value === lastPreset ? baseText : box.value
    const next = before + (before && !before.endsWith('\n') ? '\n' : '') + text
    need(next.length <= box.maxLength, 'Die Eingabe ist zu lang.')
    baseText = before
    lastPreset = preset ? next : undefined
    box.value = next
    box.dispatchEvent(new Event('input', { bubbles: true }))
    if (pad.split) box.focus()
  }
  function preset(i) {
    directionIndex = i
    insert(pad.texts[i][1], true)
    $('#host-result', root).textContent = code(selected) + ' · Entwurf · ' + pad.texts[i][0]
  }
  const templates = async () => {
    if (!pad.split) {
      if (strip.hidden && field().value) return showDraft()
      return preset((directionIndex + 1) % pad.texts.length)
    }
    field()
    const res = await sheet({
      title: 'Vorlage einfügen',
      intro: agentTitle(agent),
      body: `<div class="preset-list">${pad.texts.map(([title, text], i) => `<button type="button" data-dir="${i}"><strong>${ic(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][i])} ${e(title)}</strong><span>${e(text)}</span></button>`).join('')}</div><p>Die Vorlage ergänzt deinen Entwurf. Du entscheidest, wann du ihn sendest.</p>`,
      opened(form) {
        form
          .querySelectorAll('[data-dir]')
          .forEach((b) => (b.onclick = () => ctx.dismiss(pad.texts[+b.dataset.dir][1])))
      }
    })
    if (res) insert(res)
  }
  stick.title = 'Vorlagen · ' + labels
  on('pad-stick', templates)
  on('pad-mic', async (_, button) => {
    field()
    if (pad.split) return dictate(ctx, insert)
    if (mic?.listening) return mic.stop()
    if (writing || changing || switching) return
    const box = showDraft()
    releaseMic()
    const recorder = (mic = microphone(ctx, box, ctx.done, (recording) => {
      button.classList.toggle('listening', recording)
      const label = recording ? 'Diktat beenden' : 'Diktat'
      button.setAttribute('aria-label', label)
      button.title = label
      $('.capface span', button).textContent = recording ? 'Beenden' : 'Diktat'
      box.dispatchEvent(new Event('input', { bubbles: true }))
    }))
    const mode = await recorder.check()
    if (!live() || mic !== recorder || strip.hidden || writing || changing || switching || isSheet())
      return
    if (mode === 'ready') return recorder.start()
    releaseMic()
    box.focus({ preventScroll: true })
    ctx.done(
      mode === 'install'
        ? 'Sprachpaket fehlt. Über Chatname und Diktat kannst du es laden.'
        : 'Kein lokales Diktat verfügbar. Tippe hier oder diktiere mit der Systemtastatur.'
    )
  })
  const canList = agent?.session && capable(peer, 'agent-session.send-options.v1')
  let menu,
    running = null,
    changing = false,
    writing = false,
    loading = !!canList
  const dialLabel = $('#dial-label', root)
  const busyDial = () => {
    dial.disabled = dialLabel.disabled = loading || changing || writing || switching
  }
  busyDial()
  const chatKeys = root.querySelectorAll(
    '.key-grid :is([data-do=pad-mic],[data-do=pad-stick],[data-key=actions],[data-key=write],[data-key=allow],[data-key=reject],[data-key=stop])'
  )
  for (const b of chatKeys) b.disabled = true
  const next = (step) => {
    const rows = entries()
    for (let i = 1; i < rows.length; i++) {
      const n = (selected + i * step + rows.length) % rows.length
      if (rows[n]) return selectChat(n)
    }
    return agent ? selectChat(selected) : ctx.done('Keine weitere Taste belegt.')
  }
  function displayLevel() {
    const value = menu?.value
    const caption = menu ? 'Denkstufe' : 'Drehrad'
    const text = loading ? 'Lädt …' : menu ? effortLabel(value) : 'Chat wechseln'
    const label = caption + ' · ' + text
    dial.setAttribute('aria-label', label)
    dial.title = label
    const i = menu ? Math.max(0, menu.choices.indexOf(value)) : selected % 6
    dial.style.setProperty(
      '--angle',
      -125 + (i * 250) / Math.max(1, (menu ? menu.choices.length : 6) - 1) + 'deg'
    )
    patch(
      $('#dial-label', root),
      `<span>${e(caption)}</span><strong>${e(text)}</strong>${ic('ChevronDown', 14)}`
    )
  }
  const apply = async (value) => {
    if (!menu || value === menu.value || dial.disabled) return
    const before = menu
    if (!(await ctx.unlock()) || !live() || dial.disabled || menu !== before) return
    active()
    const focused = document.activeElement === dial
    changing = true
    ++reading
    busyDial()
    try {
      need(panel.setLevel, 'Orca lädt die Sitzung noch.')
      await panel.setLevel(value)
      if (!live()) return
      const current = await loadMenu()
      if (!live()) return
      menu = current
      displayLevel()
      need(
        menu?.model === before.model && menu.value === value,
        'Orca hat die Denkstufe nicht bestätigt. Prüfe den Stand am Rechner.'
      )
      $('#host-result', root).textContent = 'Denkstufe · ' + effortLabel(value)
    } catch (error) {
      if (live()) void readLevel()
      throw error
    } finally {
      changing = false
      busyDial()
      if (live() && focused && document.activeElement === document.body)
        dial.focus({ preventScroll: true })
    }
  }
  const turn = (step) => {
    if (!live() || isSheet() || dial.disabled) return
    if (!menu) return next(step)
    const current = menu.choices.indexOf(menu.value)
    const n = Math.max(0, Math.min(menu.choices.length - 1, current + step))
    return apply(menu.choices[n])
  }
  on('pad-dial', (_, button) => {
    if (button === dial) return next(1)
    return configureDial()
  })
  async function configureDial() {
    if (!menu && !canList) return next(1)
    if (!menu) {
      const current = entries()
      const answer = await sheet({
        title: 'Drehrad',
        intro: name(agent),
        body:
          select(
            'chat',
            'Chat wechseln',
            current.map((a, i) => (a ? opt(i, code(i) + ' · ' + name(a), i === selected) : '')).join('')
          ) +
          hint(
            'Zum Wechseln kannst du das Rad auch ziehen. Falls Orca noch keine Denkstufen kennt, kann der Rechner die Modellliste beim Anbieter abfragen. Dabei wird keine Nachricht gesendet.'
          ) +
          btn('pad-load', 'Denkstufen abfragen', 'RefreshCw'),
        save: 'Chat zeigen',
        opened(form) {
          $('[data-do=pad-load]', form).onclick = () => ctx.dismiss({ load: true })
        },
        submit: ({ chat }) => {
          need(current[chat], 'Wähle einen Chat.')
          return { index: Number(chat) }
        }
      })
      if (!answer || !live()) return
      if (!answer.load) return selectChat(answer.index)
      active()
      const request = { sessionId: agent.session, agent: agent.agent }
      ctx.done('Orca liest die Modellliste …')
      const catalog = await peer.read('agentSession.modelCatalog', request)
      if (!live()) return
      if (catalog?.listingInProgress)
        await peer.read('agentSession.modelCatalog', { ...request, waitForListing: true })
      if (!live()) return
      menu = await loadMenu()
      if (!live()) return
      if (!menu) return ctx.done('Orca meldet für diesen Chat keine wählbaren Denkstufen.')
      displayLevel()
      if (isSheet()) return
    }
    const saved = menu
    const result = await sheet({
      title: 'Denkstufe',
      intro: name(agent),
      body:
        select(
          'level',
          'Denkstufe für den Chat',
          menu.choices.map((v) => opt(v, effortLabel(v), menu.value === v)).join('')
        ) +
        hint(
          'Modell · ' +
            menu.model +
            '. „Übernehmen“ ändert die Stufe sofort in Orca. Dabei wird keine Nachricht gesendet.'
        ),
      save: 'Übernehmen',
      submit: ({ level }) => {
        need(saved.choices.includes(level), 'Wähle eine verfügbare Stufe.')
        return { level }
      }
    })
    if (result && live() && saved === menu) return apply(result.level)
  }
  controls(ctx, stick, dial, preset, turn)
  displayLevel()
  const approve = (intent) => {
    const options = Array.from(reader.querySelectorAll('[data-do=answer]')).filter(
      (x) => x.dataset.intent === intent
    )
    if (options.length === 1) return options[0].click()
    if ($('#requests .request', reader)) {
      if (!pad.split)
        return ctx.done('Wähle die konkrete Antwort in Orca oder öffne den Verlauf über den Chatnamen.')
      $('#requests', reader).scrollIntoView({ block: 'nearest' })
      return ctx.done(
        options.length
          ? 'Wähle die konkrete Freigabe im Chat.'
          : 'Wähle die Antwort direkt bei der Frage.'
      )
    }
    ctx.done('In diesem Chat steht keine Freigabe aus.')
  }
  on('pad-command', (action) => {
    if (action === 'start') return selectChat(selected, true)
    if (action === 'assign') return pick()
    if (action === 'next') return next(1)
    if (action === 'sync') return refresh()
    if (action === 'full') return selectChat(selected)
    if (action === 'write') return showDraft(true)
    if (action === 'actions') return templates()
    if (action === 'stop') {
      const stop = $('[data-do=stop-turn]', root)
      if (!running || !stop) return ctx.done('Hier läuft gerade keine Antwort.')
      return stop.click()
    }
    if (action === 'allow' || action === 'reject') return approve(action + '_once')
  })
  if (!agent) {
    const reason = data.hiddenSessions
      ? 'Orca blendet die Chats für diesen Zugang aus.'
      : id
        ? 'Dieser Chat ist nicht mehr verfügbar. Belege die Taste neu oder wechsle zur Chatliste.'
        : list.length
          ? 'Weise der Taste einen vorhandenen Chat zu oder öffne die Projektliste.'
          : 'Öffne einen Chat in Orca oder wähle hier ein Projekt.'
    reader.innerHTML = empty(
      'MessageCircle',
      id ? 'Chat geschlossen' : 'Taste ' + code(selected) + ' ist frei',
      reason,
      `<div class="buttons">${list.length ? btn('pad-assign', 'Chat zuweisen', 'Pin', 'primary') : ''}${btn('view', 'Projekte', 'Folders', 'quiet', 'work')}${!data.work.length ? btn('link-repo', 'Projekt einbinden', 'Plus', 'quiet') : ''}</div>`
    )
    return
  }
  const loadMenu = async () =>
    levels(await peer.read('agentSession.options', { sessionId: agent.session }))
  const active = () =>
    need(
      !stale && live() && binding(agent) === pad.slots[selected] && selected === pad.selected,
      'Aktualisiere den Chat und prüfe die Taste erneut.'
    )
  let reading = 0
  const readLevel = async () => {
    const serial = ++reading
    const current = await loadMenu().catch(() => menu)
    if (live() && !changing && serial === reading) {
      if (loading || !isSheet()) menu = current
      loading = false
      busyDial()
      displayLevel()
    }
  }
  if (canList) {
    void readLevel()
    ctx.every(12500, () => !isSheet() && !changing && !writing && readLevel())
  }
  const panel = {
    async verify(method, fields) {
      await verifyAgent(peer, agent)
      active()
      if (method === 'agentSession.setOption') {
        const current = await loadMenu()
        active()
        verifyLevel(current, { model: menu.model, effort: fields.value, previous: menu.value })
      }
    },
    update(enabled, turn) {
      running = turn
      if (!enabled) hideDraft()
      for (const b of chatKeys) b.disabled = !enabled
    },
    sending(busy) {
      writing = busy
      busyDial()
    },
    accepted(method) {
      if (!live()) return
      if (method === 'agentSession.send') hideDraft()
      void refresh()
    }
  }
  return chat(
    {
      ...ctx,
      root: reader,
      guard: () => {
        active()
        const guard = ctx.guard()
        return () => {
          guard()
          active()
        }
      },
      pad: panel
    },
    agent
  )
}
