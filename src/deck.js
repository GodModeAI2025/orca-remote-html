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
  displayError,
  empty
} from './ui.js'
import { agentTitle, agentName, capable } from './catalog.js'
import { chat, launch } from './chats.js'
import {
  assign,
  assignable,
  binding,
  bank,
  code,
  commands,
  defaults,
  dialMotion,
  direction,
  effortLabel,
  levels,
  light,
  makeDeck,
  presets,
  readAgents,
  sendLevel,
  settings,
  stateName
} from './tasten.js'
import { keypad, keycap, legend, spring } from './pad.js'
import { dictate } from './dictate.js'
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
      start = { id: ev.pointerId, x, y, radius }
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
      if (ev.pointerId === start?.id) move(ev)
    })
    target.addEventListener('pointerup', (ev) => {
      if (ev.pointerId !== start?.id) return
      const step = move(ev)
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
    if (!ev.target.closest('.keyboard')) return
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
    group = bank(selected),
    agent = entries()[selected],
    id = pad.slots[selected]
  const available =
    data.canLaunch && !data.hiddenSessions && data.work.some((w) => !w.isArchived && !w.ambiguous)
  let stale = !!data.errors.agents,
    refreshing = false
  const start = () => (available ? launch(ctx) : go({ view: 'work' }))
  const editTitle = 'Chat auf Taste legen'
  const first = group * 6
  const labels = pad.texts.map(([n], i) => direction[i] + ' · ' + n).join(' / ')
  root.innerHTML = `<div class="desk${pad.split ? '' : ' focus'}">
    <section class="keyboard" aria-label="Orca-Tasten">
     <header class="pad-line"><h1>Tasten</h1><button type="button" class="selected-chat" data-do="pad-show"><span>${code(selected)}</span><strong dir="auto">${e(agent ? agentTitle(agent) : 'Chat wählen')}</strong>${ic('MessageCircle', 18)}</button><div class="tools">${ib('pad-help', 'Bedienung', 'Keyboard')}${btn('pad-layout', 'Layout', 'LayoutGrid', 'text', undefined, 'aria-label="Layout bearbeiten" title="Layout bearbeiten · ' + e(pad.layout.name || 'Automatisch') + '"')}${ib('pad-setup', 'Tasten anpassen', 'SlidersHorizontal')}${ib('pad-fold', 'Tasten bildschirmfüllend', 'Grid2X2')}</div></header>
     <div class="hardware">${keypad(pad, entries())}</div>
     <div class="dial-line"><button type="button" data-do="pad-dial" id="dial-label"></button>${btn('pad-assign', 'Belegen', 'Pin', 'text', undefined, 'aria-label="Belegen" title="Chat auf Taste legen"')}</div>
     ${legend()}
     <div class="pad-meta"><span id="pad-stamp"></span>${ib('pad-sync', 'Status aktualisieren', 'RefreshCw')}</div>
    </section>
    <section class="monitor" aria-label="Ausgewählter Chat">
     <header class="screen-label">${ib('pad-fold', 'Zurück zum Tastenfeld', 'Grid2X2')}<span id="pad-focus" role="status"></span>${btn('pad-assign', code(selected) + ' ändern', 'Pencil', 'text', selected)}</header>
     <div id="pad-notice" role="status"></div>
     <div id="pad-option" role="status"></div>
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
      $('#seat-' + (selected % 6) + ' button', root)?.focus({ preventScroll: true })
    }
  }
  on('pad-fold', () => split(false))
  const again = async (i, focus = true) => {
    if (!live() || !Number.isInteger(i) || i < 0 || i >= pad.slots.length) return
    pad.selected = i
    await go({ view: 'deck' })
    if (focus && model.deck === pad && pad.selected === i)
      $('#seat-' + (i % 6) + ' button', root)?.focus({ preventScroll: true })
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
  on('pad-select', async (k) => {
    const i = Number(k)
    if (!entries()[i]) {
      if (!list.length) {
        if (!available) return go({ view: 'work' })
        return start()
      }
      return pick(i)
    }
    if (i === selected) {
      split(true)
      return
    }
    return again(i)
  })
  on('pad-bank', () => again((first + 6) % pad.slots.length))
  const editKeys = async (result, button) => {
    if (!(await result) || !live()) return
    // Carry a pending effort through this redraw only. Never put it in a saved layout.
    if (choice) pad.pendingLevel = { id, menu, choice }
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
      body: `<p>Wähle einen Chat per Taste oder im Tastenfeld mit 1 bis 6. Tippe ein zweites Mal für den Verlauf. Mit dem Raster kehrst du zum großen Tastenfeld zurück. Der schwarze Knopf schaltet die Ebenen A, B und C mit je sechs Plätzen um.</p>
      ${legend()}<h3>Layout</h3><p>Über „Layout“ verschiebst du die Tasten. Ziehe an der blauen Ecke für die Größe. „Kappe“ ändert das Symbol. Speichere unter einem Namen, um die Anordnung, die Kappen und die fünf Befehle in diesem Browser zu behalten. Über den Namen wechselst du das Layout.</p>
      <h3>Drehrad</h3><p>Tippen, ziehen, scrollen oder bei Fokus die Pfeiltasten verwenden. Bietet das Modell Denkstufen an, wählst du eine für den Chat. Orca übernimmt sie beim Senden und kann sie beibehalten. Sonst wechselst du durch Drehen den Chat. Bei Bedarf fragst du die Modellliste durch Antippen ab.</p>
      <h3>Joystick</h3><p>Tippen öffnet alle Vorlagen. Ziehen oder eine Pfeiltaste fügt eine Vorlage als Entwurf ein.</p>
      <ul>${pad.texts.map(([n], i) => `<li>${direction[i]} · ${e(n)}</li>`).join('')}</ul>
      <h3>Befehlstasten</h3><p>${pad.keys.map((k) => e(commands[k][0])).join(' · ')}</p>
      <p>Erlauben und Ablehnen öffnen die Rückfrage für eine einzelne Freigabe. Für offene Fragen wählst du die Antwort im Chat. Stopp unterbricht einen laufenden Auftrag erst nach Bestätigung.</p>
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
    if (refreshing || !live() || isSheet()) return
    refreshing = true
    try {
      const latest = await peer.read('agent.list', {})
      if (!live() || isSheet()) return
      list = data.hiddenSessions ? [] : readAgents(latest)
      data.agents = list
      data.stamp = Date.now()
      delete data.errors.agents
      stale = false
      const now = entries()[selected]
      if (!pad.custom && !pad.slots.some(Boolean) && list.length) {
        pad.slots = makeDeck(list).slots
        return again(0, false)
      }
      if (!!agent !== !!now || (agent && name(agent) !== name(now))) return again(selected, false)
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

  const field = () => need($('#chat-input', reader), 'Wähle zuerst einen Chat mit Eingabefeld.')
  function insert(text) {
    if (!live()) return
    const box = field()
    need(!box.readOnly, 'Die letzte Eingabe wird noch bestätigt.')
    const next = box.value + (box.value && !box.value.endsWith('\n') ? '\n' : '') + text
    need(next.length <= box.maxLength, 'Die Eingabe ist zu lang.')
    box.value = next
    box.dispatchEvent(new Event('input', { bubbles: true }))
    if (!pad.split) split(true)
    box.focus()
    box.scrollIntoView({ block: 'nearest' })
  }
  const templates = async () => {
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
  on('pad-mic', () => {
    field()
    return dictate(ctx, insert)
  })
  let menu,
    choice = null,
    running = null
  const canList = agent?.session && capable(peer, 'agent-session.send-options.v1')
  if (canList && pad.pendingLevel?.id === id) {
    menu = pad.pendingLevel.menu
    choice = pad.pendingLevel.choice
  }
  delete pad.pendingLevel
  const chatKeys = root.querySelectorAll(
    '.key-grid :is([data-do=pad-mic],[data-do=pad-stick],[data-key=actions],[data-key=write],[data-key=allow],[data-key=reject],[data-key=stop])'
  )
  for (const b of chatKeys) b.disabled = true
  const next = (step) => {
    const rows = entries()
    for (let i = 1; i < rows.length; i++) {
      const n = (selected + i * step + rows.length) % rows.length
      if (rows[n]) return again(n)
    }
    return pick()
  }
  function displayLevel() {
    const value = choice?.effort || menu?.value
    const caption = menu ? (choice ? 'Vorgemerkt' : 'Denkstufe') : 'Drehrad'
    const text = menu ? effortLabel(value) : 'Chat wechseln'
    const label = caption + ' · ' + text
    dial.setAttribute('aria-label', label)
    dial.title = label
    $('#pad-option', root).textContent = choice
      ? 'Beim Senden übernimmt Orca die Stufe „' + text + '“ für diesen Chat. Sie kann aktiv bleiben.'
      : ''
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
  const apply = (value) => {
    choice = value === '' ? null : { model: menu.model, effort: value }
    displayLevel()
  }
  const turn = (step) => {
    if (!live() || isSheet() || dial.disabled) return
    if (!menu) return next(step)
    const current = menu.choices.indexOf(choice?.effort || menu.value)
    const n = Math.max(0, Math.min(menu.choices.length - 1, current + step))
    apply(menu.choices[n])
  }
  on('pad-dial', async () => {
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
      if (!answer.load) return answer.index === selected ? split(true) : again(answer.index)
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
          opt('', 'Wie in Orca · ' + effortLabel(menu.value), !choice) +
            menu.choices.map((v) => opt(v, effortLabel(v), choice?.effort === v)).join('')
        ) +
        hint(
          'Modell · ' +
            menu.model +
            '. Beim Senden übernimmt Orca die Stufe und kann sie für den Chat beibehalten. Wechselst du vorher den Chat, verfällt die Auswahl.'
        ),
      save: 'Übernehmen',
      submit: ({ level }) => {
        need(!level || saved.choices.includes(level), 'Wähle eine verfügbare Stufe.')
        return { level }
      }
    })
    if (result && live() && saved === menu) apply(result.level)
  })
  controls(ctx, stick, dial, (i) => insert(pad.texts[i][1]), turn)
  displayLevel()
  const approve = (intent) => {
    const options = Array.from(reader.querySelectorAll('[data-do=answer]')).filter(
      (x) => x.dataset.intent === intent
    )
    if (options.length === 1) return options[0].click()
    if ($('#requests .request', reader)) {
      if (!pad.split) split(true)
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
    if (action === 'start') return start()
    if (action === 'assign') return pick()
    if (action === 'next') return next(1)
    if (action === 'sync') return refresh()
    if (action === 'full') return open()
    if (action === 'write') {
      split(true)
      return field().focus()
    }
    if (action === 'actions') return templates()
    if (action === 'stop') {
      const stop = $('[data-do=stop-turn]', reader)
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
          ? 'Weise der Taste einen vorhandenen Chat zu oder starte einen neuen.'
          : 'Öffne einen Chat in Orca oder wähle hier ein Projekt.'
    reader.innerHTML = empty(
      'MessageCircle',
      id ? 'Chat geschlossen' : 'Taste ' + code(selected) + ' ist frei',
      reason,
      `<div class="buttons">${list.length ? btn('pad-assign', 'Chat zuweisen', 'Pin', 'primary') : ''}${available ? btn('pad-command', 'Neuer Chat', 'MessageSquarePlus', 'quiet', 'start') : btn('view', 'Projekte', 'Folders', 'quiet', 'work')}${!data.work.length ? btn('link-repo', 'Projekt einbinden', 'Plus', 'quiet') : ''}</div>`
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
    const current = await loadMenu().catch(() => null)
    if (live() && !choice && serial === reading && !isSheet()) {
      menu = current
      displayLevel()
    }
  }
  if (canList && !choice) void readLevel()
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
      pad: {
        async verify() {
          const current = readAgents(await peer.read('agent.list', {})).find((a) => binding(a) === id)
          active()
          need(
            current && current.agent === agent.agent,
            'Die Sitzung hat sich geändert. Aktualisiere das Tastenfeld.'
          )
        },
        update(enabled, turn) {
          running = turn
          for (const b of chatKeys) b.disabled = !enabled
        },
        sending(busy) {
          dial.disabled = busy
          $('#dial-label', root).disabled = busy
        },
        async options() {
          if (!choice) return {}
          const chosen = choice
          const current = await loadMenu()
          active()
          need(chosen === choice, 'Die Stufe wurde geändert. Prüfe deinen Entwurf.')
          const fields = sendLevel(current, chosen)
          if (capable(peer, 'agent-session.switch-provider.v2')) fields.optionsAgent = agent.agent
          return fields
        },
        accepted(method) {
          if (!live()) return
          if (method === 'agentSession.send' && choice) {
            apply('')
            // Acceptance can precede the host's persisted model options.
            const timer = setTimeout(() => {
              if (live()) void readLevel()
            }, 1100)
            ctx.dispose(() => clearTimeout(timer))
          }
          void refresh()
        }
      }
    },
    agent
  )
}
