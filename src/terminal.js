import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import {
  e,
  $,
  $$,
  clean,
  str,
  arr,
  safeId,
  need,
  Notice,
  say,
  hasSecrets,
  uid,
  clock
} from './support.js'
import { hint, ic, dot, btn, ib, copyText, confirmAction, sheet, select, opt, input } from './ui.js'
import {
  selectWorkspace,
  findId,
  findOne,
  termTitle,
  wtName,
  repoName,
  termParams,
  checkTerm,
  checkSend,
  verifyText,
  validTitle
} from './catalog.js'

export async function makeTerminal(ctx, w) {
  const { peer, data, live, go } = ctx
  if (!(await ctx.unlock()) || !live()) return
  const guard = ctx.guard()
  const choices = w ? [w] : data.work.filter((x) => !x.ambiguous && !x.isArchived)
  need(choices.length, 'Öffne zuerst ein Projekt in Orca.')
  const response = await sheet({
    title: 'Neues Terminal',
    intro: peer.record.name,
    save: 'Terminal öffnen',
    body:
      (w
        ? ctx.destination(wtName(w), w)
        : select(
            'workspace',
            'Arbeitsbereich',
            opt('', 'Bitte auswählen') +
              choices
                .map((x) => opt(x.key, repoName(x) + ' · ' + wtName(x) + ' · ' + clean(x.path, 175)))
                .join('')
          )) +
      input('title', 'Titel (optional)', '', 'maxlength="96" placeholder="z. B. Entwicklung"') +
      hint(
        'Orca startet die auf dem Rechner konfigurierte Shell. Die Startdateien der Shell können Befehle ausführen.'
      ),
    submit: (f) => {
      const work = w || findOne(choices, f.workspace)
      need(work, 'Wähle einen Arbeitsbereich.')
      const title = f.title.trim() ? validTitle(f.title) : null
      need(!title || !hasSecrets(title), 'Entferne Zugangslinks aus dem Titel.')
      return { work, title }
    }
  })
  if (!response) return
  guard()
  const { work, title } = response
  const out = await peer.send(
    'terminal.create',
    {
      worktree: selectWorkspace(work),
      ...(title ? { title } : {}),
      focus: false,
      presentation: 'background',
      clientMutationId: uid()
    },
    { timeout: 25000 }
  )
  const handle = out?.terminal?.handle
  if (!live()) return
  await ctx.reload()
  if (!live()) return
  if (!safeId(handle))
    throw new Notice(
      'Das Terminal hat noch keine bestätigte Kennung. Prüfe die Terminalliste.',
      'uncertain',
      true
    )
  const target = findId(ctx.model.data.terms, handle)
  ctx.done('Terminal auf ' + peer.record.name + ' geöffnet.')
  return go(
    target && target.worktreeId === work.id
      ? { view: 'terminal', key: target.key, work: w?.key }
      : { view: 'terms' }
  )
}

const keys = {
  esc: ['Esc', '\x1b'],
  left: ['←', '\x1b[D', 'Pfeil links'],
  up: ['↑', '\x1b[A', 'Pfeil nach oben'],
  down: ['↓', '\x1b[B', 'Pfeil nach unten'],
  right: ['→', '\x1b[C', 'Pfeil rechts'],
  backspace: ['⌫', '\x7f', 'Rücktaste'],
  tab: ['Tab', '\t'],
  ctrlc: ['Strg+C', null, 'Prozess unterbrechen'],
  enter: ['Enter', null, 'Eingabetaste']
}
function makeRenderer(node) {
  const screen = new Terminal({
    fontSize: 13,
    lineHeight: 1.16,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontWeight: 450,
    convertEol: false,
    disableStdin: true,
    allowProposedApi: false,
    scrollback: 3000,
    screenReaderMode: false,
    allowTransparency: false,
    scrollOnUserInput: false,
    cursorBlink: false,
    minimumContrastRatio: 4.5,
    theme: {
      background: '#10182a',
      foreground: '#e4ecfc',
      cursor: '#8bd7ff',
      selectionBackground: '#354d77'
    },
    linkHandler: { activate() {}, allowNonHttpProtocols: false },
    windowOptions: {}
  })
  const fit = new FitAddon()
  screen.loadAddon(fit)
  screen.open(node)
  for (const osc of [8, 52]) screen.parser.registerOscHandler(osc, () => true)
  screen.attachCustomKeyEventHandler(() => false)
  const helper = $('.xterm-helper-textarea', node)
  if (helper) {
    helper.setAttribute('readonly', '')
    helper.setAttribute(
      'aria-label',
      'Terminalausgabe. Zum Eingeben das Textfeld unter dem Terminal verwenden.'
    )
    helper.setAttribute('inputmode', 'none')
  }
  let sized = false
  const resize = () => {
    if (!sized && node.clientWidth > 100 && node.clientHeight > 45)
      try {
        fit.fit()
      } catch {}
  }
  const observer = new ResizeObserver(resize)
  observer.observe(node)
  resize()
  return {
    snapshot(text, cols, rows, serialized) {
      if (
        Number.isInteger(cols) &&
        Number.isInteger(rows) &&
        cols >= 10 &&
        rows >= 2 &&
        cols <= 500 &&
        rows <= 160
      ) {
        sized = true
        screen.resize(cols, rows)
      } else {
        sized = false
        resize()
      }
      screen.reset()
      screen.write(serialized || text)
    },
    add(s) {
      screen.write(s)
    },
    selected() {
      return screen.getSelection()
    },
    visible() {
      const buffer = screen.buffer.active
      const rows = []
      for (let i = Math.max(0, buffer.length - 500); i < buffer.length; i++) {
        const line = buffer.getLine(i),
          value = line?.translateToString(!buffer.getLine(i + 1)?.isWrapped) ?? ''
        if (line?.isWrapped && rows.length) rows[rows.length - 1] += value
        else rows.push(value)
      }
      return rows.join('\n').trimEnd()
    },
    close() {
      observer.disconnect()
      screen.dispose()
    }
  }
}
export async function terminal(ctx, t) {
  const { root, peer, live, drafts, on, go, data, route } = ctx
  const w = findId(data.work, t.worktreeId),
    params = termParams(t)
  const key = 'term:' + JSON.stringify([t.handle, t.incarnationId || t.ptyId, t.worktreeId])
  const back = route.work ? { view: 'workspace', work: route.work } : { view: 'terms' }
  root.innerHTML = `<div id="console" class="reader">
  <header class="subline">${ib('term-back', 'Zurück', 'ArrowLeft')}
   <div class="row-content"><strong dir="auto">${e(termTitle(t))}</strong><small>${e(w ? wtName(w) : clean(t.branch))} · ${e(peer.record.name)}</small></div>
   <div class="tools">${ib('term-plain', 'Textansicht', 'FileText', undefined, 'aria-pressed="false"')}${ib('term-copy', 'Markierung oder Ausgabe kopieren', 'Copy')}${ib('term-menu', 'Terminal verwalten', 'Ellipsis')}</div>
  </header>
  <div id="term-alert"></div>
  <div class="screen-wrap"><div class="console-head"><span class="line" id="term-light">${dot('joining')}Verbinde …</span>
   <span class="ellip" dir="ltr">${e(clean(t.worktreePath || w?.path, 500))}</span>${ib('term-resume', 'Ausgabe neu laden', 'RefreshCw')}${ib('term-wide', 'Ansicht vergrößern', 'Maximize2', undefined, 'aria-pressed="false"')}</div>
   <div id="surface" tabindex="0" role="region" aria-label="Terminalausgabe auf ${e(peer.record.name)}"><div id="xterm"></div></div>
   <pre id="plain" class="source" tabindex="0" aria-label="Textausgabe" hidden></pre>
  </div>
  <div class="term-controls">
   <div class="key-strip">${Object.entries(keys)
     .map(([k, [name, , label]]) =>
       btn(
         'term-key',
         name,
         null,
         'key',
         k,
         'disabled aria-label="' + e(label ? name + ' · ' + label : name) + '"'
       )
     )
     .join('')}</div>
   <div class="composer"><textarea id="command" rows="2" placeholder="Eingabe für ${e(termTitle(t))}" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="off" maxlength="16000" aria-label="Terminaleingabe"></textarea>
   <div class="compose-controls"><small id="send-target" dir="auto">${e(peer.record.name)} · ${e(termTitle(t))}</small><div class="tools">${btn('term-type', 'Nur tippen', null, 'quiet', undefined, 'disabled')}${btn('term-run', 'Ausführen', 'CornerDownLeft', 'primary', undefined, 'disabled')}</div></div></div>
  </div>
 </div>`
  const field = $('#command', root),
    light = $('#term-light', root),
    surface = $('#surface', root),
    plain = $('#plain', root),
    note = $('#term-alert', root)
  let engine,
    stream,
    ended = false,
    writing = false,
    usable = false,
    fetching = false,
    following = true,
    mode = 'loading',
    readText = ''
  field.value = str(drafts.get(key))
  function enabled() {
    const blocked = writing || !usable || ended || t.writable === false || !peer.ready
    field.readOnly = writing || ended || t.writable === false
    for (const key of $$('[data-do="term-key"]', root)) key.disabled = blocked
    $('[data-do="term-run"]', root).disabled = blocked || !field.value.trim()
    $('[data-do="term-type"]', root).disabled =
      blocked || !field.value.trim() || /[\r\n]/.test(field.value)
  }
  function showText(text) {
    if (text === plain.textContent) return
    const wasAtEnd = plain.scrollHeight - plain.clientHeight - plain.scrollTop < 52
    plain.textContent = text
    if (wasAtEnd) plain.scrollTop = plain.scrollHeight
  }
  function paintMode() {
    surface.hidden = !engine || !following
    plain.hidden = !surface.hidden
    const bt = $('[data-do="term-plain"]', root)
    bt.setAttribute('aria-pressed', String(!following))
    bt.disabled = !engine
    bt.title = bt.ariaLabel = following ? 'Textansicht' : 'Terminalansicht'
    if (!following && engine) showText(engine.visible())
  }
  ctx.dispose(() => {
    stream?.abort()
    engine?.close()
  })
  function fallback() {
    if (!live() || mode === 'poll' || mode === 'exit') return
    mode = 'poll'
    stream?.abort()
    light.innerHTML = dot('joining') + 'Momentaufnahme'
    note.innerHTML = hint(
      'Liveausgabe fehlt. Der letzte Text wird alle vier Sekunden neu gelesen.',
      'warn'
    )
    following = false
    paintMode()
    void tail()
  }
  async function tail() {
    if (!live() || fetching || mode !== 'poll') return
    fetching = true
    try {
      const r = await peer.read('terminal.read', { ...params, limit: 300 })
      if (!live() || mode !== 'poll') return
      const value = r?.terminal ?? r
      need(Array.isArray(value?.tail), 'Orca liefert keine Terminalausgabe.')
      readText = value.tail.join('\n')
      showText(readText)
      if (engine) engine.snapshot(readText.replaceAll('\n', '\r\n'))
      usable = true
      light.innerHTML = dot('joining') + 'Stand ' + clock(Date.now())
    } catch (error) {
      if (live()) {
        usable = false
        note.innerHTML = hint(say(error), 'warn')
      }
    } finally {
      fetching = false
      enabled()
    }
  }
  function dataFrame(x) {
    if (!live() || !x || mode === 'poll' || ended) return
    const kind = x.type
    if (kind === 'scrollback' || kind === 'subscribed') {
      mode = 'live'
      readText = arr(x.lines).join('\n')
      engine.snapshot(readText.replaceAll('\n', '\r\n'), x.cols, x.rows, str(x.serialized))
      usable = true
      note.innerHTML =
        t.writable === false
          ? hint('Das Terminal lässt keine Eingabe zu.')
          : x.truncated
            ? hint('Der Anfang der Ausgabe wurde gekürzt.')
            : ''
      light.innerHTML = dot('ready') + 'Live'
      enabled()
    } else if (kind === 'data' && typeof x.chunk === 'string') {
      engine.add(x.chunk)
    } else if (kind === 'exit' || kind === 'exited' || kind === 'closed') {
      ended = true
      mode = 'exit'
      light.innerHTML = dot('idle') + 'Beendet'
      enabled()
      note.innerHTML = hint('Der Prozess ist beendet. Lade die Terminalliste für eine neue Sitzung.')
    }
  }
  async function follow() {
    stream?.abort()
    stream = new AbortController()
    const controller = stream
    mode = 'loading'
    usable = false
    ended = false
    enabled()
    if (!engine) return fallback()
    light.innerHTML = dot('joining') + 'Verbinde …'
    const timer = setTimeout(() => {
      if (!controller.signal.aborted && mode === 'loading') fallback()
    }, 11500)
    controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
    try {
      await peer.stream(t.handle, { data: dataFrame, error: fallback }, controller.signal)
    } catch {
      if (!controller.signal.aborted) fallback()
    }
  }
  try {
    engine = makeRenderer($('#xterm', root))
  } catch {
    following = false
  }
  paintMode()
  ctx.every(4000, tail)
  ctx.every(450, () => {
    if (live() && !following && engine && mode === 'live') showText(engine.visible())
  })
  field.addEventListener('input', () => {
    if (field.value) drafts.set(key, field.value, 'Terminal · ' + termTitle(t))
    else drafts.delete(key)
    enabled()
  })
  on('term-resume', follow)
  on('term-plain', () => {
    following = !following
    paintMode()
  })
  on('term-copy', () =>
    copyText(engine?.selected() || (!following ? plain.textContent : engine?.visible()) || readText)
  )
  on('term-back', () => go(back))
  on('term-wide', (_, button) => {
    const wide = $('#console', root).classList.toggle('expanded')
    button.title = button.ariaLabel = wide ? 'Ansicht verkleinern' : 'Ansicht vergrößern'
    button.setAttribute('aria-pressed', String(wide))
    button.innerHTML = ic(wide ? 'Minimize2' : 'Maximize2')
  })
  on('term-menu', () =>
    sheet({
      title: 'Terminal verwalten',
      intro: peer.record.name,
      body:
        ctx.destination(termTitle(t), w) +
        `<code class="id">${e(t.handle)}</code><div class="buttons">${btn('term-title', 'Umbenennen', 'Pencil')}${btn('term-kill', 'Terminal schließen', 'Power', 'quiet danger')}</div>`
    })
  )
  on('term-title', async () => {
    ctx.dismiss()
    if (!(await ctx.unlock()) || !live()) return
    const guard = ctx.guard()
    const name = await sheet({
      title: 'Terminal umbenennen',
      intro: peer.record.name,
      save: 'Umbenennen',
      body: input('title', 'Neuer Titel', termTitle(t), 'autofocus maxlength="96"'),
      submit: (f) => validTitle(f.title)
    })
    if (!name) return
    guard()
    await checkTerm(peer, t, guard)
    const result = await peer.send('terminal.rename', { ...params, title: name })
    need(result?.rename?.title === name, 'Orca hat den Titel noch nicht bestätigt.')
    if (live()) await ctx.reload()
    if (live()) {
      const updated = findId(ctx.model.data.terms, t.handle)
      if (!updated || updated.title !== name)
        ctx.done('Orca hat den Namen angenommen. Der aktualisierte Titel ist noch nicht verfügbar.')
      return go(route)
    }
  })
  on('term-kill', async () => {
    ctx.dismiss()
    if (!(await ctx.unlock()) || !live()) return
    const guard = ctx.guard()
    if (
      !(await confirmAction(
        'Terminal schließen?',
        termTitle(t) +
          ' auf ' +
          peer.record.name +
          ' beenden? Laufende Prozesse können gestoppt werden. Ungespeicherte Eingaben gehen verloren.',
        'Schließen',
        { negative: true, intro: clean(t.worktreePath) }
      ))
    )
      return
    guard()
    await checkTerm(peer, t, guard)
    const res = await peer.send('terminal.close', params)
    need(
      res?.close?.ptyKilled === true,
      'Der Rechner bestätigt kein Prozessende. Prüfe das Terminal erneut.'
    )
    if (!live()) return
    await ctx.reload()
    if (!live()) return
    need(
      !findId(ctx.model.data.terms, t.handle),
      'Das Terminal wird weiterhin angezeigt. Prüfe die Terminalliste.'
    )
    drafts.delete(key)
    ctx.done('Terminal geschlossen.')
    return go(back)
  })
  async function send(kind) {
    if (writing || !usable || ended || !(await ctx.unlock()) || !live()) return
    const guard = ctx.guard(),
      special = keys[kind]
    const text = special ? special[1] : verifyText(field.value, 16000)
    need(!text || !hasSecrets(text), 'Der Text enthält einen Zugangslink. Entferne ihn aus der Eingabe.')
    if (kind === 'type')
      need(!/[\r\n]/.test(text), 'Nur einzelne Zeilen lassen sich ohne Eingabetaste senden.')
    if (!special)
      need(
        !/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/.test(text),
        'Die Eingabe enthält nicht sichtbare Steuerzeichen.'
      )
    const action =
      kind === 'run' ? 'Ausführen' : kind === 'type' ? 'Nur tippen' : special?.[2] || special?.[0]
    if (!special || ['ctrlc', 'enter'].includes(kind)) {
      const content =
        kind === 'run'
          ? 'Die Eingabe wird einschließlich Eingabetaste gesendet.'
          : kind === 'type'
            ? 'Sendet Text direkt an das laufende Programm. Manche Programme reagieren auf einzelne Tasten.'
            : kind === 'ctrlc'
              ? 'Der aktuelle Prozess kann beendet werden.'
              : 'Sendet die Eingabetaste an das Terminal.'
      if (
        !(await sheet({
          title: action + '?',
          intro: peer.record.name,
          save: action,
          negative: kind === 'ctrlc',
          body:
            ctx.destination(termTitle(t), w) +
            hint(content, kind === 'run' || kind === 'ctrlc' ? 'warn' : '') +
            (text ? `<pre class="send-preview" dir="ltr">${e(text)}</pre>` : '')
        }))
      )
        return
    }
    guard()
    if (writing || !usable || ended) return
    const origin = document.activeElement
    const keepKey = special && origin?.matches('[data-do=term-key]:focus-visible') ? origin : null
    writing = true
    enabled()
    try {
      const current = await checkTerm(peer, t, guard)
      need(current.writable !== false, 'Dieses Terminal nimmt gerade keine Eingaben an.')
      guard()
      const out = await peer.send('terminal.send', {
        ...params,
        ...(text ? { text } : {}),
        ...(['run', 'enter'].includes(kind)
          ? { enter: true }
          : kind === 'ctrlc'
            ? { interrupt: true }
            : {}),
        requireWriteSettlement: true
      })
      checkSend(out)
      if (!special && drafts.get(key) === text) drafts.delete(key)
      if (live()) {
        if (!special) {
          field.value = ''
          ctx.done('Eingabe in ' + peer.record.name + ' angenommen.')
        }
        if (mode === 'poll') void tail()
      }
    } finally {
      writing = false
      if (live()) {
        enabled()
        if (document.activeElement === document.body || document.activeElement === origin) {
          if (keepKey?.isConnected && !keepKey.disabled) keepKey.focus()
          else if (!special) field.focus()
        }
      }
    }
  }
  on('term-run', () => send('run'))
  on('term-type', () => send('type'))
  on('term-key', (name) => {
    if (Object.hasOwn(keys, name)) return send(name)
  })
  await follow()
}
