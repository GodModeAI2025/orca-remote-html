import { changed, envelope, resultMessage } from './messages.js'
import { assign, binding } from './tasten.js'
import {
  e,
  $,
  clean,
  str,
  trim,
  arr,
  safeId,
  need,
  pause,
  say,
  hasSecrets,
  shortDate
} from './support.js'
import {
  hint,
  ic,
  tag,
  btn,
  ib,
  busy,
  errorState,
  empty,
  confirmAction,
  sheet,
  patch,
  isSheet,
  area,
  select,
  opt,
  tick
} from './ui.js'
import {
  selectWorkspace,
  findId,
  findOne,
  agentTitle,
  agentName,
  wtName,
  repoName,
  verifyText,
  newLaunchId
} from './catalog.js'

const voice = (role) =>
  ({ user: 'Du', assistant: 'Agent', system: 'System', tool: 'Werkzeug', developer: 'Kontext' })[role] ||
  'Orca'
const messageText = (b) =>
  arr(b.blocks)
    .map((x) => (x.type === 'text' ? str(x.text) : x.type === 'image-ref' ? '[Bild]' : ''))
    .filter(Boolean)
    .join('\n') || str(b.text)
const voiceLine = (role, text, tools = '', date = '') =>
  `<article class="bubble ${role === 'user' ? 'mine' : ''}"><header><b>${e(voice(role))}</b> ${e(date)}</header><div dir="auto">${e(text)}</div>${tools}</article>`
function timeline(entries) {
  let out = '',
    calls = []
  function flush() {
    if (!calls.length) return
    out += `<details class="tool-group"><summary>${ic('Code2', 15)} ${calls.length} ${calls.length === 1 ? 'Werkzeugaufruf' : 'Werkzeugaufrufe'}</summary><ul>${calls.map((s) => `<li>${e(s)}</li>`).join('')}</ul></details>`
    calls = []
  }
  for (const entry of entries) {
    const b = entry?.body ?? entry
    if (!b) continue
    if (b.kind === 'tool' || b.kind === 'tool-call') {
      calls.push(clean(b.name || b.toolName || b.title) || 'Werkzeug')
      continue
    }
    flush()
    const date = entry.observedAt ? shortDate(entry.observedAt) : ''
    if (b.kind === 'message') {
      const content = messageText(b)
      if (content || arr(b.tools).length)
        out += voiceLine(
          b.role,
          content + (entry.shortened ? '\n[gekürzt]' : ''),
          arr(b.tools)
            .map((t) => tag(clean(t.name, 50)))
            .join(''),
          date
        )
    } else if (b.kind === 'error')
      out += hint(trim(b.text || b.message, 1500) || 'Der Agent meldet einen Fehler.', 'error')
    else if (b.kind === 'question' || b.kind === 'approval') {
      const pending = b.resolution?.state === 'pending' || b.pending
      out += voiceLine(
        'system',
        (b.kind === 'question' ? 'Frage' : 'Freigabe') +
          ' · ' +
          (b.title || b.question || b.text || 'Details in Orca'),
        tag(pending ? 'Offen' : 'Abgeschlossen', pending ? 'warn' : ''),
        date
      )
    } else if (b.kind === 'diff') out += hint('Änderung · ' + clean(b.path, 150))
  }
  flush()
  return (
    out ||
    empty('MessageCircle', 'Noch keine Nachrichten', 'Sobald Orca Text liefert, erscheint er hier.')
  )
}
const actionable = (row) =>
  safeId(row?.itemId) &&
  Number.isSafeInteger(row?.revision) &&
  ['approval', 'question'].includes(row?.body?.kind) &&
  row.body.resolution?.state === 'pending'
const approval = (b) => b.kind === 'approval'
const offered = (b) =>
  arr(b.options).filter(
    (o) =>
      safeId(o?.id) && str(o.label) && (!approval(b) || ['allow_once', 'reject_once'].includes(o.intent))
  )
const promptTitle = (b) => str(b.title) || str(b.question) || 'Eingabe benötigt'
function requestBody(b) {
  const parts = [b.description, b.detail, b.blockedPath, b.decisionReason].filter(
    (x) => typeof x === 'string' && x
  )
  return `<strong dir="auto">${e(promptTitle(b))}</strong>${parts.map((text) => `<div class="verbatim" dir="auto">${e(text)}</div>`).join('')}`
}
const btnText = (o) =>
  o.intent === 'reject_once'
    ? 'Einmal ablehnen'
    : o.intent === 'allow_once'
      ? 'Einmal erlauben'
      : o.label
function requests(list, write) {
  return list
    .map((row, i) => {
      const b = row.body,
        opts = offered(b)
      const controls =
        opts
          .map((o, j) =>
            btn(
              'answer',
              btnText(o),
              null,
              'quiet',
              i + '-' + j,
              approval(b) ? `data-intent="${e(o.intent)}"` : ''
            )
          )
          .join('') +
        (b.freeTextQuestionId && b.kind === 'question'
          ? btn('answer', 'Eigene Antwort', 'Pencil', 'quiet', i + '-free')
          : '')
      return `<div class="request">${requestBody(b)}${write && controls ? `<div class="buttons">${controls}</div>` : hint('Öffne diese Entscheidung direkt in Orca.')}</div>`
    })
    .join('')
}
function latestTurn(page) {
  const turn = page?.latestTurn?.turn ?? arr(page?.items).findLast((i) => i?.body?.kind === 'turn')?.body
  return turn?.state === 'running' && safeId(turn.turnId) ? turn.turnId : null
}
export async function chat(ctx, agent) {
  const { root, peer, live, drafts, on, go, data, route } = ctx
  const sessionId = agent.session,
    id = agent.orcaSessionId
  const work = findId(data.work, agent.worktreeId)
  const terminal = data.terms.find(
    (t) => t.paneKey === agent.paneKey && t.worktreeId === agent.worktreeId
  )
  const back = route.fromDeck
    ? { view: 'deck' }
    : route.work
      ? { view: 'workspace', work: route.work }
      : { view: 'agents' }
  const dk = 'chat:' + JSON.stringify([agent.worktreeId, sessionId || id, agent.paneKey])
  root.innerHTML = `<div class="reader"><header class="subline">${ctx.pad ? ib('pad-full', 'Chat öffnen', 'Maximize2') : ib('chat-back', 'Zurück', 'ArrowLeft')}<div class="row-content"><strong dir="auto">${e(agentTitle(agent))}</strong><small>${e(agentName(agent.agent))} · ${e(work ? wtName(work) : clean(agent.workspace))}</small></div>
 <div class="tools">${ib('chat-refresh', 'Verlauf aktualisieren', 'RefreshCw')}${ib('chat-info', 'Sitzungsdetails', 'Info')}</div></header>
 <div id="chat-alert"></div><div id="timeline" class="transcript" tabindex="0" role="region" aria-label="Nachrichten">${busy('Sitzung öffnen …')}</div>
 <div id="requests"></div><div id="compose"></div></div>`
  on('chat-back', () => {
    if (back.view === 'deck' && ctx.model.deck) ctx.model.deck.split = false
    return go(back)
  })
  on('chat-info', () =>
    sheet({
      title: 'Sitzungsdetails',
      body:
        ctx.destination(agentTitle(agent), work) +
        `<p>${e(agentName(agent.agent))} · ${e(agent.kind === 'chat' ? 'Chat' : 'Terminal')}</p><code class="id">${e(id || sessionId || agent.paneKey)}</code>`
    })
  )
  const history = $('#timeline', root),
    status = $('#chat-alert', root),
    box = $('#compose', root),
    pending = $('#requests', root)
  let page,
    writing = false,
    active = [],
    older = [],
    canSend = false,
    revision = 0
  const fetchPage = () => peer.read('agentSession.history', { sessionId, direction: 'tail', limit: 85 })
  const validatePage = (out) =>
    out?.ok === true && out.page?.sessionId === sessionId && Array.isArray(out.page?.items)
  function updateComposer(writable) {
    if (writable && $('#chat-input', box)) return
    canSend = writable
    if (!writable) {
      box.innerHTML = terminal
        ? btn('agent-terminal', 'Terminal öffnen', 'SquareTerminal', 'primary', terminal.key)
        : hint(
            agent.kind === 'terminal'
              ? 'Nur der Verlauf ist verfügbar. Wähle zum Eingeben das zugehörige Terminal.'
              : 'Orca meldet keine aktive, eindeutig zugeordnete Chat-Sitzung. Der Verlauf bleibt lesbar.'
          )
      return
    }
    box.innerHTML = `<div class="composer"><textarea id="chat-input" placeholder="Nachricht an ${e(agentName(agent.agent))} …" rows="2" autocomplete="off" spellcheck="true" maxlength="60000" aria-label="Nachricht"></textarea><div class="compose-controls"><small>${e(peer.record.name)} · ${e(agentTitle(agent))}</small><div class="tools"><span id="stop-turn"></span>${btn('chat-send', 'Senden', 'ArrowUp', 'primary', undefined, 'disabled')}</div></div></div>`
    const input = $('#chat-input', root),
      send = $('[data-do="chat-send"]', box)
    input.value = str(drafts.get(dk))
    const changed = () => {
      if (input.value) drafts.set(dk, input.value, 'Chat · ' + agentTitle(agent))
      else drafts.delete(dk)
      send.disabled = writing || !input.value.trim()
    }
    input.addEventListener('input', changed)
    changed()
  }
  function paint(items, writable, limited = false, forceDown = false) {
    const end = history.scrollHeight - history.scrollTop - history.clientHeight < 54
    const height = history.scrollHeight,
      pos = history.scrollTop
    const previous = older[0] ?? page
    const more = previous?.hasOlder && previous?.window?.oldest && older.length < 12
    const text =
      (more
        ? btn('chat-older', 'Ältere Beiträge', 'History', 'quiet center')
        : limited || previous?.hasOlder
          ? hint('Nur ein Ausschnitt des Verlaufs ist verfügbar.')
          : '') + timeline(older.flatMap((x) => x.items).concat(items))
    const toolOpen = [...history.querySelectorAll('details')].map((t) => t.open)
    patch(history, text)
    ;[...history.querySelectorAll('details')].forEach((el, i) => {
      if (toolOpen[i]) el.open = true
    })
    if (forceDown || end) history.scrollTop = history.scrollHeight
    else if (pos < 50 && height < history.scrollHeight && older.length)
      history.scrollTop = pos + history.scrollHeight - height
    updateComposer(writable)
    if (writable) {
      const turn = latestTurn(page)
      patch(
        $('#stop-turn', box),
        turn ? ib('stop-turn', 'Laufende Antwort stoppen', 'Square', turn, '', 'danger') : ''
      )
    }
    active = items.filter(actionable)
    patch(pending, requests(active, writable))
    ctx.pad?.update(writable, latestTurn(page), active)
  }
  async function refresh(scroll = false, required = false) {
    const ticket = ++revision
    try {
      if (sessionId && !agent.ambiguous) {
        const out = await fetchPage().catch(() => null)
        if (!live() || ticket !== revision) return
        if (validatePage(out)) {
          if (page?.epoch !== out.page.epoch) older = []
          page = out.page
          const enabled = Number.isSafeInteger(page.fence) && page.fence > 0
          const backlog = arr(page.queuedMessages).length
          status.innerHTML = backlog ? hint('In der Warteschlange · ' + backlog) : ''
          paint(page.items, enabled, false, scroll)
          return
        }
      }
      need(safeId(id) && !agent.ambiguous, 'Dieser Agent hat derzeit keinen abrufbaren Verlauf.')
      const out = await peer.read('agent.read', { id, limit: 75 })
      if (!live() || ticket !== revision) return
      need(
        Array.isArray(out?.entries) && (!out.orcaSessionId || out.orcaSessionId === id),
        'Der Verlauf konnte nicht eindeutig zugeordnet werden.'
      )
      page = null
      older = []
      status.innerHTML = ''
      paint(out.entries, false, out.limited || out.truncated, scroll)
    } catch (error) {
      if (!live() || ticket !== revision) return
      status.innerHTML = hint(say(error), 'warn')
      if (!page && required) {
        history.innerHTML = errorState('Dieser Verlauf ist momentan nicht lesbar.', 'chat-refresh')
        updateComposer(false)
      }
    }
  }
  async function send(method, fields, snapshot, guard, validate = () => true) {
    need(!writing, 'Eine Eingabe wird noch bestätigt.')
    writing = true
    ++revision
    const input = $('#chat-input', root),
      sendBtn = $('[data-do="chat-send"]', root)
    if (input) input.readOnly = true
    if (sendBtn) sendBtn.disabled = true
    ctx.pad?.sending(true)
    try {
      if (ctx.pad) {
        await ctx.pad.verify()
        if (method === 'agentSession.send') Object.assign(fields, await ctx.pad.options())
      }
      guard()
      const current = await fetchPage()
      guard()
      need(
        validatePage(current) &&
          current.page.fence === snapshot.fence &&
          current.page.epoch === snapshot.epoch &&
          validate(current.page),
        changed
      )
      const params = envelope(sessionId, current.page.fence, method, fields, current.page.hostNow)
      const answer = await peer.send(method, params, { timeout: 35000 })
      resultMessage(answer)
      ctx.pad?.accepted(method)
      if (method === 'agentSession.cancel' && live()) {
        // Stopping the provider can transfer ownership to a new runtime fence. Re-read
        // before enabling the composer. Never submit the next draft with a stale fence.
        status.innerHTML = hint('Stopp bestätigt. Sitzung wird aktualisiert …')
        const until = Date.now() + 3200
        do {
          await pause(155)
          if (!live()) break
          await refresh(true)
        } while (
          live() &&
          page?.fence === snapshot.fence &&
          latestTurn(page) === fields.turnId &&
          Date.now() < until
        )
      }
      return answer
    } finally {
      writing = false
      if (live()) ctx.pad?.sending(false)
      if (input) {
        input.readOnly = false
        sendBtn.disabled = !input.value.trim()
      }
      if (live()) void refresh(true)
    }
  }
  on('chat-send', async () => {
    if (writing || !canSend || !(await ctx.unlock()) || !live()) return
    const guard = ctx.guard(),
      snapshot = page
    const input = $('#chat-input', box),
      text = verifyText(input.value)
    need(!hasSecrets(text), 'Ein Orca-Zugangslink gehört nicht in eine Nachricht.')
    const queue = peer.status?.features?.has('agent-session.queued-messages.v2')
    const fields = {
      body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text }] },
      ...(queue ? { delivery: 'queue-if-active' } : {})
    }
    if (
      !queue &&
      latestTurn(snapshot) &&
      !(await confirmAction(
        'Während der Antwort senden?',
        'Der aktive Agent kann dadurch seine laufende Antwort ändern.',
        'Jetzt senden',
        { intro: peer.record.name }
      ))
    )
      return
    guard()
    need(!writing && input.isConnected && text === input.value, changed)
    const result = await send('agentSession.send', fields, snapshot, guard)
    if (drafts.get(dk) === text) drafts.delete(dk)
    if (live()) {
      input.value = ''
      input.dispatchEvent(new Event('input'))
      ctx.done(
        result.value?.queued || result.value?.kind === 'queued'
          ? 'In Warteschlange aufgenommen.'
          : 'Nachricht von Orca angenommen.'
      )
      input.focus()
    }
  })
  on('stop-turn', async (turn) => {
    const snapshot = page
    if (!turn || turn !== latestTurn(snapshot) || !(await ctx.unlock()) || !live()) return
    const guard = ctx.guard()
    if (
      !(await confirmAction(
        'Antwort stoppen?',
        'Der aktuelle Durchlauf wird unterbrochen. Bereits ausgeführte Schritte bleiben bestehen.',
        'Antwort stoppen',
        { negative: true, intro: peer.record.name + ' · ' + agentTitle(agent) }
      ))
    )
      return
    guard()
    await send('agentSession.cancel', { turnId: turn }, snapshot, guard, (p) => latestTurn(p) === turn)
    ctx.done('Stopp von Orca angenommen.')
  })
  on('answer', async (ref) => {
    const [i, j] = ref.split('-'),
      row = active[i],
      snapshot = page
    need(row && actionable(row), changed)
    const b = row.body,
      o = offered(b)[j],
      free = j === 'free' && b.freeTextQuestionId && b.kind === 'question'
    need(free || o, changed)
    if (!(await ctx.unlock()) || !live()) return
    const guard = ctx.guard()
    const result = await sheet({
      title: approval(b) ? 'Einmalige Entscheidung' : 'Frage beantworten',
      intro: peer.record.name + ' · ' + agentTitle(agent),
      body:
        requestBody(b) +
        (free
          ? area('response', 'Antwort', '', 'autofocus rows="4"')
          : `<div class="choice"><strong>${e(o.label)}</strong><p>${e(o.description)}</p><pre>${e(o.preview)}</pre></div>`),
      save: free ? 'Antwort senden' : btnText(o),
      negative: o?.intent === 'reject_once',
      submit: (f) => {
        if (!free) return { optionId: o.id }
        const other = verifyText(f.response)
        need(!hasSecrets(other), 'Entferne Zugangslinks aus der Antwort.')
        return { answers: [{ questionId: b.freeTextQuestionId, optionIds: [], other }] }
      }
    })
    if (!result) return
    guard()
    await send(
      approval(b) ? 'agentSession.respondToApproval' : 'agentSession.respondToQuestion',
      { itemId: row.itemId, expectedRevision: row.revision, ...result },
      snapshot,
      guard,
      (p) =>
        p.items.some(
          (x) =>
            x.itemId === row.itemId &&
            x.revision === row.revision &&
            actionable(x) &&
            x.body.kind === b.kind
        )
    )
    ctx.done('Entscheidung von Orca angenommen.')
  })
  on('chat-older', async () => {
    const snap = older[0] ?? page
    const result = await peer.read('agentSession.history', {
      sessionId,
      direction: 'before',
      cursor: snap.window.oldest,
      limit: 80
    })
    if (!live() || (older[0] ?? page)?.epoch !== snap.epoch) return
    need(validatePage(result) && result.page.epoch === snap.epoch, changed)
    older.unshift(result.page)
    paint(page.items, canSend)
  })
  on('chat-refresh', () => refresh(false, true))
  on('agent-terminal', (key) => go({ view: 'terminal', key }))
  let pendingRead = false
  ctx.every(4500, async () => {
    if (writing || pendingRead || isSheet() || older.length || document.getSelection()?.toString())
      return
    pendingRead = true
    try {
      await refresh()
    } finally {
      pendingRead = false
    }
  })
  await refresh(true, true)
}
export async function launch(ctx, w) {
  const { peer, data, live, go } = ctx
  if (!(await ctx.unlock()) || !live()) return
  need(
    !data.hiddenSessions && data.canLaunch,
    'Dieser Rechner meldet keine Unterstützung für den Agentenstart.'
  )
  const guard = ctx.guard(),
    choices = w ? [w] : data.work.filter((x) => !x.ambiguous && !x.isArchived)
  need(choices.length, 'Öffne zuerst ein Projekt in Orca.')
  const response = await sheet({
    title: 'Agent starten',
    intro: peer.record.name,
    save: 'Starten',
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
      select('agent', 'Agent', opt('codex', 'Codex') + opt('claude', 'Claude')) +
      select('surface', 'Ansicht', opt('chat', 'Chat') + opt('terminal', 'Terminal')) +
      '<div id="launch-recall" hidden>' +
      hint(
        'Für diesen Arbeitsbereich liegt noch ein unbestätigter Auftrag vor. Prüfe in Orca, ob er schon läuft, bevor du ihn erneut sendest.',
        'warn'
      ) +
      btn('recall-prompt', 'Aufgabe wieder einfügen', 'History', 'quiet') +
      '</div>' +
      area('text', 'Aufgabe', '', 'rows="4" placeholder="Was soll der Agent tun?" maxlength="60000"') +
      hint(
        'Orca verwendet den auf diesem Rechner eingerichteten Zugang. Der Auftrag kann Kosten auslösen und Dateien ändern.',
        'warn'
      ) +
      tick('confirm', 'Aufgabe auf diesem Rechner ausführen lassen'),
    opened: (form) => {
      const f = form.elements,
        box = $('#launch-recall', form),
        restore = $('button', box)
      const draft = () =>
        ctx.drafts.get('launch:' + (w || choices.find((x) => x.key === f.workspace.value))?.id)
      const update = () => {
        box.hidden = !draft()
        restore.disabled = !!f.text.value
      }
      restore.onclick = () => {
        if (draft() && !f.text.value) {
          f.text.value = draft()
          update()
          f.text.focus()
        }
      }
      f.workspace?.addEventListener('change', () => {
        f.confirm.checked = false
        update()
      })
      f.text.addEventListener('input', update)
      update()
    },
    submit: (f) => {
      const work = w || findOne(choices, f.workspace)
      need(work, 'Wähle einen Arbeitsbereich.')
      const text = verifyText(f.text)
      need(!hasSecrets(text), 'Entferne Zugangslinks aus der Aufgabe.')
      need(f.confirm, 'Bestätige die Ausführung auf diesem Rechner.')
      need(
        ['claude', 'codex'].includes(f.agent) && ['chat', 'terminal'].includes(f.surface),
        'Wähle einen Agenten und eine Ansicht.'
      )
      return { work, text, agent: f.agent, surface: f.surface }
    }
  })
  if (!response) return
  guard()
  const { work, agent, text, surface } = response
  const dk = 'launch:' + work.id
  ctx.drafts.set(dk, text, 'Unbestätigter Auftrag · ' + wtName(work))
  const res = await peer.send(
    'agent.launch',
    {
      agent,
      operationId: newLaunchId(),
      target: { kind: 'existing', worktree: selectWorkspace(work) },
      surface,
      prompt: { text, delivery: 'submit' },
      presentation: 'background'
    },
    { timeout: 60000 }
  )
  const ok = ['journaled', 'handed-to-terminal'].includes(res?.prompt?.outcome)
  if (ok) ctx.drafts.delete(dk)
  if (!live()) return
  await ctx.reload()
  if (!live()) return
  if (!ok || res.warning || res.worktreeId !== work.id) {
    await sheet({
      title: 'Start prüfen',
      body:
        hint(
          ok
            ? 'Orca hat den Auftrag angenommen und einen Hinweis gemeldet. Prüfe den Stand auf dem Rechner.'
            : 'Die Übergabe wurde nicht sicher bestätigt. Prüfe die Sitzung vor einer erneuten Eingabe.',
          'warn'
        ) + area('prompt', 'Ursprüngliche Aufgabe', text, 'readonly rows="5"')
    })
  } else
    ctx.done(
      res.outcome?.kind === 'terminal'
        ? 'Auftrag ans Terminal übergeben.'
        : 'Auftrag im Chat gespeichert.'
    )
  if (!live()) return
  const outcome = res?.outcome
  const next =
    outcome?.kind === 'structured'
      ? ctx.model.data.agents.find((a) => a.session === outcome.sessionId)
      : findId(ctx.model.data.terms, outcome?.handle)
  if (
    next &&
    next.worktreeId === work.id &&
    ctx.route.view === 'deck' &&
    outcome.kind === 'structured' &&
    !next.ambiguous
  ) {
    const pad = ctx.model.deck
    const free = pad.slots.indexOf(null)
    if (free < 0) return go({ view: 'chat', key: next.key, fromDeck: true })
    assign(pad, free, binding(next))
    pad.selected = free
    pad.split = true
    return go({ view: 'deck' })
  }
  if (next && next.worktreeId === work.id)
    return go({
      view: outcome.kind === 'structured' ? 'chat' : 'terminal',
      key: next.key,
      work: work.key
    })
  return go({ view: 'workspace', work: work.key })
}
