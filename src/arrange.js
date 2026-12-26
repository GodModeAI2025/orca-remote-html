import { $, $$, e, need, say } from './support.js'
import { btn, ib, ic, sheet, input, opt, download } from './ui.js'
import { keypad, spring } from './pad.js'
import { commands, code, bank, releasePoint } from './tasten.js'
import {
  adjust,
  buttons,
  collisions,
  drop,
  layoutFile,
  pieces,
  readLayoutFile,
  slots,
  symbols,
  tones,
  unit,
  validName,
  validateLayout
} from './layout.js'
import { readLayouts, selectedLayout, writeLayouts } from './layout-store.js'

export function restore(pad) {
  const book = readLayouts()
  pad.layout = selectedLayout(book)
  pad.keys = pad.layout.keys
  return book.error
}

const sideOf = (grid) => (grid.clientWidth < grid.clientHeight ? 'hoch' : 'quer')
const sideName = (side) => (side === 'hoch' ? 'Hochformat' : 'Querformat')
const cells = (grid) => $$('[data-piece]', grid)
const size = (grid) => [grid.clientWidth, grid.clientHeight]
const scale = (value, total) => Math.round((value * unit) / total)

function draw(grid, boxes) {
  grid.classList.toggle('placed', !!boxes)
  for (const node of cells(grid)) {
    const rect = boxes?.[node.dataset.piece]
    for (const [i, prop] of ['left', 'top', 'width', 'height'].entries())
      node.style[prop] = rect ? rect[i] / 100 + '%' : ''
  }
}
function measure(grid) {
  const [w, h] = size(grid)
  return Object.fromEntries(
    cells(grid).map((el) => {
      const x = scale(el.offsetLeft, w),
        y = scale(el.offsetTop, h)
      return [
        el.dataset.piece,
        adjust(
          [
            x,
            y,
            Math.min(unit - x, scale(el.offsetWidth, w)),
            Math.min(unit - y, scale(el.offsetHeight, h))
          ],
          w,
          h
        )
      ]
    })
  )
}
function fit(grid, boxes) {
  if (!boxes) return
  const [w, h] = size(grid)
  const fitted = Object.fromEntries(pieces.map((id) => [id, adjust(boxes[id], w, h)]))
  // Very small windows can require a different number of rows. Keep the saved positions intact.
  return collisions(fitted).size && !collisions(boxes).size ? null : fitted
}
export function positionKeys(ctx, layout) {
  if (!layout.hoch && !layout.quer) return
  const grid = $('.key-grid', ctx.root),
    button = $('[data-do=pad-layout]', ctx.root)
  const place = () => {
    if (!grid.clientWidth || !grid.clientHeight) return
    const boxes = fit(grid, layout[sideOf(grid)])
    draw(grid, boxes)
    button.classList.toggle('auto-size', boxes === null)
    button.title =
      boxes === null
        ? 'Layout bearbeiten · Für diese Größe automatisch angeordnet'
        : 'Layout bearbeiten · ' + layout.name
  }
  place()
  const observer = new ResizeObserver(place)
  observer.observe(grid)
  ctx.dispose(() => observer.disconnect())
}

const toolbar = `<div class="layout-tools">
  <select id="piece" aria-label="Taste wählen"></select>
  <span id="layout-tip" role="status"></span>
  ${btn('dimensions', 'Größe', 'Scaling', 'quiet', undefined, 'aria-label="Größe und Position"')}
  ${btn('cap', 'Kappe', 'Palette', 'quiet')}
  ${ib('arrange-auto', 'Automatisch anordnen', 'RotateCcw')}
</div>`
const action = (el, id) => $('[data-do="' + id + '"]', el)
const mainButton = (id, label, icon) => btn(id, label, icon, 'primary')
export async function arrange(ctx, pad, entries) {
  let draft = structuredClone({ ...pad.layout, keys: pad.keys })
  const history = []
  let grid,
    board,
    panel,
    side,
    boxes,
    selected = 'k0',
    selector,
    tip,
    undo,
    drag,
    observer,
    book = readLayouts()
  const byId = (id) => $('[data-piece="' + id + '"]', grid)
  const label = (id) =>
    slots.includes(id)
      ? code((pad.group ?? bank(pad.selected)) * 6 + Number(id[1])) + ' · Chat'
      : { mic: 'Diktat', bank: 'Ebene', stick: 'Joystick', dial: 'Drehrad' }[id] ||
        commands[draft.keys[Number(id[1])]][0]
  function remember() {
    history.push(structuredClone(draft))
    if (history.length > 60) history.shift()
    undo.disabled = false
  }
  function showSelection(id) {
    selected = id
    selector.value = id
    action(board, 'cap').disabled = !slots.includes(id) && !buttons.includes(id)
    const handle = $('.size-grip', grid)
    const node = byId(id)
    if (handle?.parentElement !== node) {
      handle?.remove()
      node.insertAdjacentHTML(
        'beforeend',
        '<span aria-hidden="true" class="size-grip">' + ic('Scaling', 16) + '</span>'
      )
    }
    for (const el of cells(grid)) {
      el.classList.toggle('chosen', el === node)
      const key = el.matches('button') ? el : $('button', el)
      key.setAttribute('aria-pressed', String(el === node))
    }
  }
  function feedback(rects) {
    const bad = collisions(rects)
    for (const node of cells(grid)) node.classList.toggle('overlap', bad.has(node.dataset.piece))
    tip.classList.toggle('danger', bad.size > 0)
    const text = bad.size
      ? 'Überlappung · ' + [...bad].map(label).join(', ')
      : (draft[side] && !grid.classList.contains('placed')
          ? 'Automatisch für diese Größe'
          : sideName(side)) + ' · Ziehen verschiebt, die Ecke ändert die Größe.'
    if (tip.textContent !== text) tip.textContent = text
    action(board, 'save-layout').classList.toggle('overlap', bad.size > 0)
  }
  function display() {
    if (drag) byId(drag.key).classList.remove('lifting', 'sizing')
    drag = null
    side = sideOf(grid)
    const custom = fit(grid, draft[side])
    draw(grid, custom)
    boxes = custom || measure(grid)
    feedback(boxes)
  }
  function render() {
    const menu = action(board, 'layouts')
    $('span', menu).textContent = draft.name || 'Automatisch'
    menu.setAttribute('aria-label', 'Layouts · ' + (draft.name || 'Automatisch'))
    $('.hardware', board).innerHTML = keypad({ ...pad, layout: draft, keys: draft.keys }, entries, true)
    grid = $('.key-grid', board)
    // The preview has no live commands, even on a double tap or a keypress.
    for (const b of $$('button', grid)) {
      b.removeAttribute('data-do')
      b.removeAttribute('data-key')
      b.setAttribute('aria-label', b.getAttribute('aria-label') + ' · bearbeiten')
      b.setAttribute('aria-describedby', 'move-help')
    }
    selector.innerHTML = pieces.map((id) => opt(id, label(id))).join('')
    showSelection(selected)
    display()
    moveEvents()
  }
  function commit(rects) {
    if (JSON.stringify(rects) !== JSON.stringify(boxes)) {
      remember()
      draft[side] = rects
    }
    display()
  }
  function moveEvents() {
    grid.onfocusin = (ev) => showSelection(ev.target.closest('[data-piece]').dataset.piece)
    grid.onclick = (ev) => {
      const item = ev.target.closest('[data-piece]')
      if (item) showSelection(item.dataset.piece)
    }
    grid.onpointerdown = (ev) => {
      const el = ev.target.closest('[data-piece]')
      if (!el || drag || ev.button !== 0 || !ev.isPrimary) return
      ev.preventDefault()
      const resize = !!ev.target.closest('.size-grip')
      showSelection(el.dataset.piece)
      ;(el.matches('button') ? el : $('button', el)).focus({ preventScroll: true })
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, resize, key: selected, last: ev }
      grid.setPointerCapture(ev.pointerId)
    }
    function preview(ev) {
      const dx = scale(ev.clientX - drag.x, grid.clientWidth),
        dy = scale(ev.clientY - drag.y, grid.clientHeight)
      if (!drag.changed && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 3) return
      if (!drag.changed) byId(drag.key).classList.add(drag.resize ? 'sizing' : 'lifting')
      drag.changed = true
      const rect = boxes[drag.key].slice(),
        ix = drag.resize ? 2 : 0
      rect[ix] += dx
      rect[ix + 1] += dy
      drag.rect = adjust(rect, ...size(grid), drag.resize)
      const next = { ...boxes, [drag.key]: drag.rect }
      draw(grid, next)
      feedback(next)
    }
    grid.onpointermove = (ev) => {
      if (drag?.id === ev.pointerId) {
        drag.last = ev
        preview(ev)
      }
    }
    grid.onpointerup = (ev) => {
      if (drag?.id !== ev.pointerId) return
      ev = releasePoint(ev, drag.last)
      preview(ev)
      if (drag.changed) {
        const { left, top, width, height } = grid.getBoundingClientRect()
        const point = [scale(ev.clientX - left, width), scale(ev.clientY - top, height)]
        const { key, rect, resize } = drag
        const next = resize ? { ...boxes, [key]: rect } : drop(boxes, key, rect, point)
        const swapped = pieces.find((id) => id !== key && next[id] !== boxes[id])
        const other = boxes[swapped]
        commit(next)
        if (!resize) {
          const land = (id, from) => {
            const [x, y, w, h] = next[id]
            const dx = ((from[0] - x + (from[2] - w) / 2) * width) / unit
            const dy = ((from[1] - y + (from[3] - h) / 2) * height) / unit
            spring(byId(id), { translate: dx + 'px ' + dy + 'px', scale: id === key ? '1.035' : '0.97' })
          }
          land(key, rect)
          if (other) land(swapped, other)
        }
      }
      drag = null
    }
    grid.onlostpointercapture = grid.onpointercancel = (ev) => {
      if (drag?.id === ev.pointerId) display()
    }
    grid.onkeydown = (ev) => {
      if (drag || ev.altKey || ev.metaKey || ev.ctrlKey) return
      const i = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].indexOf(ev.key)
      if (i < 0) return
      ev.preventDefault()
      const rect = boxes[selected].slice()
      rect[(ev.shiftKey ? 2 : 0) + (i % 2)] += scale(i < 2 ? -1 : 1, size(grid)[i % 2])
      commit({ ...boxes, [selected]: adjust(rect, ...size(grid), ev.shiftKey) })
    }
  }
  function popup(title, body, save, submit) {
    panel.innerHTML = `<header><h2 id="layout-title">${e(title)}</h2>${ib('close-panel', 'Zurück', 'X')}</header>
      <div class="layout-options">${body}</div>
      <p class="layout-error" role="alert"></p>
      ${save ? `<footer>${btn('back-panel', 'Abbrechen')}${mainButton('apply-panel', save)}</footer>` : ''}`
    const close = () => panel.close()
    action(panel, 'close-panel').onclick = close
    if (save) {
      const apply = action(panel, 'apply-panel')
      action(panel, 'back-panel').onclick = close
      apply.onclick = async () => {
        apply.disabled = true
        try {
          if ((await submit()) !== false && panel.open && apply.isConnected) close()
        } catch (error) {
          if (apply.isConnected) $('.layout-error', panel).textContent = say(error)
        } finally {
          apply.disabled = false
        }
      }
    }
    panel.onkeydown = (ev) => {
      if (ev.key === 'Enter' && ev.target.matches('input')) {
        ev.preventDefault()
        action(panel, 'apply-panel')?.click()
      }
    }
    if (!panel.open) panel.showModal()
    action(panel, 'close-panel').focus({ preventScroll: true })
  }
  function dimensions() {
    const dims = size(grid),
      current = boxes[selected],
      variant = side
    const values = current.map((v, i) => Math.round((v * dims[i % 2]) / unit))
    popup(
      'Größe und Position',
      `<p>${e(label(selected))} · ${sideName(side)} · ${dims[0]} × ${dims[1]} px</p>
      <div class="rect-inputs">${['Breite', 'Höhe', 'Von links', 'Von oben']
        .map((name, i) => {
          const n = (i + 2) % 4
          return input(
            'rect' + n,
            name,
            values[n],
            `type="number" step="1" inputmode="numeric" min="${n < 2 ? 0 : 44}" max="${dims[n % 2]}"`
          )
        })
        .join('')}</div>
      <div class="scale-steps">${btn('smaller', 'Kleiner −10 %')}${btn('larger', 'Größer +10 %')}</div>
      <p>Ziehe eine Taste an eine freie Stelle oder auf die Mitte einer anderen, um die Plätze zu tauschen. Die blaue Ecke ändert Breite und Höhe.</p>
      <p>Mit den Pfeiltasten verschiebst du die Taste pixelweise. Halte die Umschalttaste für die Größe.</p>`,
      'Übernehmen',
      () => {
        need(
          side === variant && dims.every((v, i) => v === size(grid)[i]),
          'Das Fenster hat die Größe gewechselt. Öffne die Maße erneut.'
        )
        const rect = fields.map((el, i) => {
          const n = el.valueAsNumber
          need(
            Number.isInteger(n) && n >= (i < 2 ? 0 : 44) && n <= dims[i % 2],
            'Prüfe die Maße. Jede Taste braucht mindestens 44 × 44 Pixel.'
          )
          return n === values[i] ? current[i] : scale(n, dims[i % 2])
        })
        commit({ ...boxes, [selected]: adjust(rect, ...dims) })
      }
    )
    const fields = values.map((_, i) => $('#f-rect' + i, panel))
    for (const [id, factor] of [
      ['smaller', 0.9],
      ['larger', 1.1]
    ])
      action(panel, id).onclick = () => {
        for (const i of [2, 3])
          fields[i].value = Math.min(
            dims[i - 2],
            Math.max(44, Math.round((fields[i].valueAsNumber || values[i]) * factor))
          )
      }
  }
  function capPicker() {
    const chat = slots.includes(selected)
    const cap = { icon: '', tone: 'plain', ...draft.caps[selected] }
    const set = (prop, id, text) =>
      `<button type="button" class="${prop === 'icon' ? 'mini-cap' : 'tone-chip'}" data-${prop}="${id}" title="${e(text)}" aria-label="${e(text)}" aria-pressed="${cap[prop] === id}">${prop === 'icon' ? ic(id, 23) : '<i></i>'}</button>`
    popup(
      'Tastenkappe',
      `<p>${e(label(selected))}${chat ? ' · Farbe und Status folgen dem Chat.' : ' · Der Befehl bleibt gleich.'}</p>
      ${
        chat
          ? ''
          : `<div class="tone-list" role="group" aria-label="Farbe">${Object.entries(tones)
              .map(([id, t]) => set('tone', id, t))
              .join('')}</div>`
      }
      <div class="cap-caption"><strong>Symbol</strong><button type="button" class="text" data-icon="" aria-pressed="${!cap.icon}">${ic('RotateCcw', 16)} Standard</button></div>
      <div class="cap-tray" role="group" aria-label="Symbole" data-tone="${cap.tone}">${Object.entries(
        symbols
      )
        .map(([id, t]) => set('icon', id, t))
        .join('')}</div>`,
      'Aufsetzen',
      () => {
        const prev = draft.caps[selected]
        if (cap.icon === (prev?.icon || '') && cap.tone === (prev?.tone || 'plain')) return
        remember()
        if (!cap.icon && cap.tone === 'plain') delete draft.caps[selected]
        else draft.caps[selected] = cap
        render()
        spring($('.capface', byId(selected)), { translate: '0 -12px', scale: '1.045' })
      }
    )
    for (const prop of ['icon', 'tone']) {
      const list = $$('button[data-' + prop + ']', panel)
      for (const b of list)
        b.onclick = () => {
          cap[prop] = b.dataset[prop]
          for (const node of list) node.setAttribute('aria-pressed', String(node === b))
          $('.cap-tray', panel).dataset.tone = cap.tone
        }
    }
  }
  function finish(layout) {
    if (ctx.live()) ctx.dismiss(layout)
  }
  function persist(change) {
    const title = $('#layout-title', panel)
    return writeLayouts(book, change, () => ctx.live() && panel.open && title.isConnected)
  }
  function saveDialog() {
    const hint = draft.imported
      ? 'Die Datei wird als neues Layout gespeichert.'
      : draft.name
        ? 'Mit einem neuen Namen legst du eine Kopie an.'
        : 'Du kannst mehrere Layouts anlegen.'
    const itemFromForm = () =>
      validateLayout({ ...draft, name: validName($('#f-layoutName', panel).value) })
    popup(
      'Layout speichern',
      input(
        'layoutName',
        'Name',
        draft.name || 'Mein Layout',
        'maxlength="40" placeholder="z. B. Studio"'
      ) +
        `<p>${hint} Dieser Browser merkt sich die Anordnung für beide Formate, die Kappen und die fünf Befehle. Chats, Vorlagen und Verbindungsdaten bleiben privat.</p>
        <div class="file-actions">${btn('export-layout', 'Als Datei sichern', 'Save', 'text')}<small>JSON im Klartext</small></div>
        ${btn('temporary-layout', 'Nur im Tab verwenden', null, 'quiet', undefined, 'hidden')}`,
      'Speichern',
      async () => {
        const item = itemFromForm()
        const prev = book.items.find((x) => x.name === item.name)
        if (!draft.imported && item.name === pad.layout.name)
          need(
            JSON.stringify(prev) === JSON.stringify(pad.layout),
            'Dieses Layout hat sich geändert. Wähle einen neuen Namen.'
          )
        try {
          await persist({ save: item, replace: draft.imported ? '' : pad.layout.name })
        } catch (error) {
          if (error.code === 'storage' && panel.open) action(panel, 'temporary-layout').hidden = false
          throw error
        }
        finish(item)
      }
    )
    action(panel, 'export-layout').onclick = () => {
      try {
        const item = itemFromForm()
        download(
          'Orca-Layout-' + item.name.replace(/[^\p{L}\p{N}_ -]/gu, '_') + '.json',
          layoutFile(item)
        )
        $('.layout-error', panel).textContent = ''
      } catch (error) {
        $('.layout-error', panel).textContent = say(error)
      }
    }
    action(panel, 'temporary-layout').onclick = () => {
      try {
        finish({ ...itemFromForm(), name: '' })
      } catch (error) {
        $('.layout-error', panel).textContent = say(error)
      }
    }
  }
  async function importLayout(input) {
    if (!input.files.length) return
    try {
      const item = await readLayoutFile(input.files[0])
      if (!input.isConnected || !panel.open || !ctx.live()) return
      let name = item.name
      for (let i = 2; book.items.some((x) => x.name.toLowerCase() === name.toLowerCase()); i++)
        name = item.name.slice(0, 30) + ' (' + i + ')'
      remember()
      draft = { ...item, name, imported: true }
      panel.close()
      render()
    } catch (error) {
      if (input.isConnected) $('.layout-error', panel).textContent = say(error)
    } finally {
      input.value = ''
    }
  }
  function listLayouts() {
    book = readLayouts()
    const rows = [{ name: '' }, ...book.items]
      .map(
        ({ name }, i) =>
          `<div class="layout-item">${btn('load-layout', name || 'Automatisch', name === book.active ? 'Check' : 'LayoutGrid', 'quiet', i)}
       ${i ? ib('remove-layout', 'Löschen · ' + name, 'Trash2', i) : ''}</div>`
      )
      .join('')
    popup(
      'Layouts',
      (book.error
        ? `<p>${e(book.error)}</p>${typeof book.raw === 'string' ? btn('reset-store', 'Layouts zurücksetzen', 'Trash2', 'negative') : ''}`
        : `<p>Wähle ein Layout für diesen Browser. Dabei verwirfst du offene Änderungen.</p><div class="layout-list">${rows}</div>
     <p>Automatisch setzt Kappen und Befehle zurück und ordnet die Tasten passend an. Gespeicherte Layouts bleiben erhalten.</p>`) +
        `<div class="file-actions">${btn('import-layout', 'Datei öffnen', 'Folder', 'text')}<small>Als Vorschau laden</small></div><input hidden type="file" id="layout-file" accept=".json,application/json" aria-label="Layoutdatei">`
    )
    const file = $('#layout-file', panel)
    action(panel, 'import-layout').onclick = () => file.click()
    file.onchange = () => importLayout(file)
    const reset = action(panel, 'reset-store')
    if (reset)
      reset.onclick = () =>
        popup(
          'Layouts zurücksetzen?',
          '<p>Alle gespeicherten Layouts in diesem Browser werden gelöscht. Die Kopplungen bleiben erhalten.</p>',
          'Zurücksetzen',
          async () => {
            const next = await persist({ reset: true })
            finish(selectedLayout(next))
          }
        )
    for (const b of $$('[data-do=load-layout]', panel)) {
      b.onclick = async () => {
        b.disabled = true
        try {
          const active = book.items[Number(b.dataset.key) - 1]?.name || ''
          const next = await persist({ active })
          finish(selectedLayout(next))
        } catch (err) {
          if (b.isConnected) $('.layout-error', panel).textContent = say(err)
        } finally {
          b.disabled = false
        }
      }
    }
    for (const b of $$('[data-do=remove-layout]', panel)) {
      b.onclick = () => {
        const name = book.items[Number(b.dataset.key) - 1].name
        popup(
          'Layout löschen?',
          `<p>„${e(name)}“ wird aus diesem Browser gelöscht.${name === draft.name ? ' Die aktuelle Ansicht wechselt auf Automatisch.' : ''}</p>`,
          'Löschen',
          async () => {
            book = await persist({ remove: name })
            if (name === draft.name) finish(selectedLayout(book))
            else listLayouts()
          }
        )
        action(panel, 'apply-panel').className = 'negative'
      }
    }
  }
  const result = await sheet({
    title: 'Layout bearbeiten',
    noClose: true,
    body: `<div class="layout-editor focus">
        <p id="move-help" class="sr-only">Pfeile verschieben die Taste. Umschalt und Pfeile ändern ihre Größe.</p>
        <div class="hardware"></div>
      </div>
      <dialog class="layout-panel" aria-labelledby="layout-title"></dialog>`,
    tools: toolbar,
    opened(form) {
      board = form
      const head = $('header', form)
      $('#dialog-title', head).className = 'sr-only'
      head.insertAdjacentHTML(
        'beforeend',
        `${btn('layouts', draft.name || 'Automatisch', 'ChevronDown', 'text', undefined, 'aria-label="Layouts · ' + e(draft.name || 'Automatisch') + '"')}${ib('undo-layout', 'Rückgängig', 'Undo2')}${mainButton('save-layout', 'Speichern', 'Save')}`
      )
      panel = $('.layout-panel', form)
      selector = $('#piece', form)
      tip = $('#layout-tip', form)
      undo = action(form, 'undo-layout')
      undo.disabled = true
      undo.onclick = () => {
        if (!history.length) return
        draft = history.pop()
        undo.disabled = !history.length
        render()
      }
      action(form, 'save-layout').onclick = saveDialog
      action(form, 'layouts').onclick = listLayouts
      action(form, 'arrange-auto').onclick = () => {
        if (!draft[side]) return
        remember()
        delete draft[side]
        display()
      }
      action(form, 'dimensions').onclick = dimensions
      action(form, 'cap').onclick = capPicker
      selector.onchange = () => showSelection(selector.value)
      render()
      observer = new ResizeObserver(() => {
        if (grid.isConnected) display()
      })
      observer.observe($('.hardware', board))
    }
  })
  observer?.disconnect()
  if (!result || !ctx.live()) return
  pad.layout = result
  pad.keys = result.keys
  return true
}
