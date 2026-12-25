import {
  e,
  $,
  clean,
  str,
  trim,
  arr,
  unwrap,
  safeId,
  need,
  Notice,
  say,
  hasSecrets,
  shortDate,
  since,
  match,
  clock
} from './support.js'
import {
  hint,
  ic,
  tag,
  head,
  btn,
  ib,
  busy,
  section,
  errorState,
  empty,
  sheet,
  patch,
  area,
  opt,
  input,
  key
} from './ui.js'
import {
  selectWorkspace,
  selectRepo,
  findId,
  findOne,
  agentTitle,
  agentName,
  wtName,
  repoName,
  termTitle,
  label,
  tone,
  absolutePath,
  relativeTo,
  validTitle,
  branchName,
  errMsg
} from './catalog.js'
import { makeTerminal, terminal } from './terminal.js'
import { launch, chat } from './chats.js'
import { deck } from './deck.js'
import { jobName, showTask } from './tasks.js'
import { git, directory, fileView } from './files.js'

export const tabs = [
  ['deck', 'Tasten', 'Grid2X2'],
  ['overview', 'Übersicht', 'LayoutDashboard'],
  ['work', 'Projekte', 'Folders'],
  ['agents', 'Chats', 'MessageCircle'],
  ['terms', 'Terminals', 'SquareTerminal'],
  ['bots', 'Bots', 'Bot']
]
export const currentTab = (route) =>
  ({
    workspace: 'work',
    git: 'work',
    tree: 'work',
    file: 'work',
    terminal: 'terms',
    chat: 'agents',
    bot: 'bots'
  })[route.view] || route.view
export const botName = (b) => clean(b.name) || clean(b.displayName) || 'Bot'
export const osName = (p) =>
  ({ darwin: 'macOS', win32: 'Windows', linux: 'Linux' })[p] || clean(p) || 'Orca'
function pill(state) {
  return tag(label(state), tone(state))
}
function timeFor(v) {
  return v ? `<span class="time" title="${e(shortDate(v))}">${e(since(v))}</span>` : ''
}
function row(name, sub, action, k, icon, trail = '', className = '', disabled = false) {
  return `<button class="row wide-row ${className}" data-do="${action}" type="button" ${key(k)} ${disabled ? 'disabled' : ''}>
 <span class="tile">${ic(icon, 20)}</span><span class="row-content"><strong dir="auto">${e(name)}</strong><small dir="auto">${e(sub)}</small></span><span class="trail">${trail}${disabled ? tag('Mehrdeutig') : ''}</span>${ic('ChevronRight', 16)}</button>`
}
const projectList = (rows, render) => `<div class="list">${rows.map(render).join('')}</div>`
const workRow = (w) =>
  row(
    wtName(w),
    repoName(w) +
      (w.branch && wtName(w) !== w.branch ? ' · ' + w.branch : '') +
      ' · ' +
      clean(w.path, 400),
    'workspace',
    w.key,
    w.isPinned ? 'Pin' : w.workspaceKind === 'folder-workspace' ? 'Folder' : 'GitBranch',
    (w.unread ? tag('Ungelesen', 'blue') : '') + pill(w.status),
    '',
    w.ambiguous
  )
const termRow = (t) =>
  row(
    termTitle(t),
    [clean(t.branch), clean(t.worktreePath, 260), clean(t.handle, 64)].filter(Boolean).join(' · '),
    'terminal',
    t.key,
    'SquareTerminal',
    t.connected === false ? tag('Getrennt') : t.writable === false ? tag('Lesen') : tag('Offen', 'good'),
    'term',
    t.ambiguous
  )
const agentRow = (a) =>
  row(
    agentTitle(a),
    [agentName(a.agent), clean(a.repo, 70), clean(a.workspace, 78), trim(a.lastAssistantMessage, 130)]
      .filter(Boolean)
      .join(' · '),
    'chat',
    a.key,
    a.kind === 'terminal' ? 'SquareTerminal' : 'MessageCircle',
    pill(a.state) + timeFor(a.updatedAt),
    'chat-row',
    a.ambiguous
  )
const botRow = (b) =>
  row(
    botName(b),
    trim(b.description || b.shortDescription || b.slug || b.id, 160),
    'bot',
    b.key,
    'Bot',
    b.paused ? tag('Pausiert') : tag('Chats & Aufgaben'),
    'bot-row',
    b.ambiguous
  )
const no = {
  work: [
    'Folders',
    'Noch kein Projekt',
    'Binde einen vorhandenen Git-Ordner auf dem verbundenen Rechner ein.'
  ],
  agents: [
    'MessageCircle',
    'Noch keine offenen Chats',
    'Hier erscheinen die in Orca geöffneten Agenten.'
  ],
  terms: ['SquareTerminal', 'Kein offenes Terminal', 'Öffne eine Shell in einem Arbeitsbereich.'],
  bots: ['Bot', 'Keine Bots verfügbar', 'In Orca eingerichtete Bots erscheinen hier.']
}
const renderer = { work: workRow, terms: termRow, agents: agentRow, bots: botRow }
const readyWork = (data) => data.work.some((x) => !x.isArchived && !x.ambiguous)
function addAction(view, data, work) {
  if (view === 'work') return btn('link-repo', 'Projekt einbinden', 'Plus', 'primary')
  if (view === 'bots') return ''
  if (!work && !readyWork(data)) return btn('view', 'Projekt wählen', 'Folders', 'quiet', 'work')
  if (view === 'agents' && data.hiddenSessions)
    return '<small>Der Rechner hat die Chats für diesen Zugang ausgeblendet.</small>'
  if (view === 'agents' && !data.canLaunch)
    return '<small>Für neue Agenten braucht dieser Rechner eine aktuelle Orca-Version.</small>'
  return view === 'terms'
    ? btn('new-terminal', 'Neues Terminal', 'Plus', 'primary', work?.key)
    : btn('launch', 'Neuer Agent', 'Plus', 'primary', work?.key)
}
function overview(ctx) {
  const { root, peer, data } = ctx
  const { work, agents, terms, bots } = data
  const available = work.filter((w) => !w.isArchived && !w.ambiguous)
  const recent = [...available]
    .sort(
      (a, b) =>
        Number(!!b.isPinned) - Number(!!a.isPinned) || (b.lastActivityAt || 0) - (a.lastActivityAt || 0)
    )
    .slice(0, 5)
  const inputNeeded = agents.filter((a) => ['waiting', 'blocked', 'permission'].includes(a.state))
  const activity = inputNeeded.length ? inputNeeded : agents.slice(0, 4)
  const st = peer.status
  const metrics = [
    ['work', 'Arbeitsbereiche', available.length, 'Folders'],
    ['agents', 'Agenten', agents.length, 'MessageCircle'],
    ['terms', 'Terminals', terms.length, 'SquareTerminal'],
    ['bots', 'Bots', bots.length, 'Bot']
  ]
  const more = (view, name) => btn('view', name, 'ArrowRight', 'text', view)
  const main =
    available.length || !data.repos?.length
      ? ''
      : hint(
          'Orca hat Projekte, aber keine zugehörigen Arbeitsbereiche gemeldet. Öffne den Bereich direkt in Orca.'
        )
  root.innerHTML = `<div class="summary">
  ${head(peer.record.name, ib('system-info', 'Rechnerdetails', 'Info', peer.id), [osName(st.platform), st.appVersion ? 'Orca ' + st.appVersion : 'Orca', st.headless ? 'Server' : 'Desktop'].join(' · '))}
  <div class="metrics">${metrics.map(([view, name, count, icon]) => `<button type="button" data-do="view" data-key="${view}"><span class="line">${ic(icon, 20)}${e(name)}</span><strong>${data.errors[view] ? '–' : count}</strong>${data.errors[view] ? tag('Prüfen', 'warn') : ''}</button>`).join('')}</div>
  <div class="quick">${available.length ? addAction('agents', data) + addAction('terms', data).replace('primary', 'quiet') : addAction('work', data)}</div>
  ${st.graphStatus === 'reloading' || st.graphStatus === 'unavailable' ? hint('Orca hat die Arbeitsbereiche noch nicht vollständig geladen. Aktualisiere die Übersicht in einem Moment.', 'warn') : ''}
  ${data.limited ? hint('Der Rechner hat nur einen Ausschnitt der Listen geliefert.') : ''}
  ${main}
  <div class="overview-grid">
  ${section('Projekte', data.errors.work ? errorState(data.errors.work) : recent.length ? projectList(recent, workRow) : empty(...no.work), more('work', 'Alle Projekte'))}
  ${section(inputNeeded.length ? 'Braucht deine Antwort' : 'Letzte Chats', data.errors.agents ? errorState(data.errors.agents) : activity.length ? projectList(activity, agentRow) : empty(...no.agents), more('agents', 'Alle Chats'))}
  </div>
  ${terms.length ? section('Offene Terminals', projectList(terms.slice(0, 4), termRow), more('terms', 'Alle Terminals')) : ''}
  <div class="meta">Stand ${clock(data.stamp)} · Aktualisiert sich bei geöffneter Übersicht.</div>
 </div>`
}
function listPage(ctx, view) {
  const { data, root, model, on } = ctx
  const [, title] = tabs.find((t) => t[0] === view)
  const filters = (model.filters[view] ??= { q: '', filter: 'all' })
  const opts = {
    work: [
      ['all', 'Aktuell'],
      ['pinned', 'Angeheftet'],
      ['unread', 'Ungelesen'],
      ['archive', 'Archiv']
    ],
    terms: [
      ['all', 'Alle'],
      ['writable', 'Beschreibbar'],
      ['read', 'Nur lesen']
    ],
    agents: [
      ['all', 'Alle'],
      ['waiting', 'Offene Eingabe'],
      ['working', 'Arbeitet'],
      ['chat', 'Nur Chats'],
      ['terminal', 'Terminalagenten']
    ],
    bots: []
  }[view]
  root.innerHTML =
    head(title, addAction(view, data)) +
    `<div class="searchbar"><label>${ic('Search')}<input type="search" autocomplete="off" id="search" name="find" placeholder="${e(title)} durchsuchen" aria-label="${e(title)} durchsuchen" value="${e(filters.q)}"></label>
 ${opts.length ? `<select id="filter" aria-label="Auswahl filtern">${opts.map(([k, v]) => opt(k, v, filters.filter === k)).join('')}</select>` : ''}</div><div id="rows"></div>`
  const list = $('#rows', root)
  function render() {
    const f = filters.filter
    if (data.errors[view]) {
      list.innerHTML = errorState(data.errors[view])
      return
    }
    const items = data[view].filter((x) => {
      if (view === 'work') {
        if (f === 'archive' ? !x.isArchived : x.isArchived) return false
        if ((f === 'pinned' && !x.isPinned) || (f === 'unread' && !x.unread)) return false
      }
      if (
        view === 'terms' &&
        ((f === 'writable' && x.writable === false) || (f === 'read' && x.writable !== false))
      )
        return false
      if (
        view === 'agents' &&
        f !== 'all' &&
        !(
          x.kind === f ||
          f === x.state ||
          (f === 'waiting' && ['blocked', 'permission'].includes(x.state))
        )
      )
        return false
      return (
        !filters.q ||
        match(
          [
            x.title,
            x.displayName,
            x.name,
            x.repo,
            x.agent,
            x.branch,
            x.workspace,
            x.path,
            x.worktreePath,
            x.orcaSessionId,
            x.handle,
            x.id,
            x.comment,
            x.lastAssistantMessage
          ]
            .filter(Boolean)
            .join(' '),
          filters.q
        )
      )
    })
    const reset = filters.q || f !== 'all'
    let html
    if (items.length && view === 'work') {
      const groups = new Map()
      for (const w of items) {
        const ref = JSON.stringify([w.repoId, w.hostId, repoName(w)])
        if (!groups.has(ref)) groups.set(ref, [])
        groups.get(ref).push(w)
      }
      html = [...groups.values()]
        .map((rows) =>
          section(
            repoName(rows[0]),
            projectList(
              rows.sort((a, b) => +!!b.isPinned - +!!a.isPinned),
              workRow
            ),
            tag(String(rows.length))
          )
        )
        .join('')
    } else if (items.length) html = projectList(items, renderer[view])
    else
      html = reset
        ? empty(
            'Search',
            'Keine Treffer',
            'Ändere die Suche oder die Auswahl.',
            btn('reset-search', 'Filter zurücksetzen', 'Undo2')
          )
        : empty(...no[view])
    patch(list, (data.limited ? hint('Orca hat die Anzahl der Einträge begrenzt.') : '') + html)
  }
  $('#search', root).oninput = (event) => {
    filters.q = event.target.value
    render()
  }
  const field = $('#filter', root)
  if (field)
    field.onchange = (event) => {
      filters.filter = event.target.value
      render()
    }
  on('reset-search', () => {
    filters.q = ''
    filters.filter = 'all'
    $('#search', root).value = ''
    if (field) field.value = 'all'
    render()
    $('#search', root).focus()
  })
  render()
}
function workspace(ctx, w) {
  const { root, data } = ctx
  const terms = relativeTo(data.terms, w),
    agents = relativeTo(data.agents, w)
  const project = findId(data.repos, w.repoId)
  const repoView = w.workspaceKind !== 'folder-workspace'
  const active = !w.isArchived
  root.innerHTML = `<div class="workspace">
 <div class="subline">${ib('view', 'Alle Projekte', 'ArrowLeft', 'work')}<div class="row-content">${e(repoName(w))}</div>${pill(w.status)}${ib('pin', w.isPinned ? 'Lösen' : 'Anheften', w.isPinned ? 'PinOff' : 'Pin', w.key)}${ib('update-work', 'Arbeitsbereich bearbeiten', 'Pencil', w.key)}</div>
 ${head(wtName(w), '', clean(w.branch) || 'Ordner')}
 <code class="id">${e(w.path)}</code>
 ${w.comment ? `<p class="verbatim">${e(trim(w.comment, 1800))}</p>` : ''}
 <div class="quick">${btn('tree', 'Dateien', 'Folder', 'quiet', w.key)}${repoView ? btn('git', 'Änderungen', 'GitBranch', 'quiet', w.key) : ''}${repoView && project && active ? btn('create-work', 'Neuer Arbeitsbereich', 'GitFork', 'quiet', w.key) : ''}</div>
 ${!active ? hint('Dieser Arbeitsbereich ist archiviert. Öffne ihn in Orca erneut, um hier eine Sitzung zu starten.') : ''}
 ${section('Chats', data.errors.agents ? errorState(data.errors.agents) : agents.length ? projectList(agents, agentRow) : empty('MessageCircle', 'Keine offenen Chats'), active ? addAction('agents', data, w) : '')}
 ${section('Terminals', data.errors.terms ? errorState(data.errors.terms) : terms.length ? projectList(terms, termRow) : empty('SquareTerminal', 'Keine offenen Terminals'), active ? addAction('terms', data, w) : '')}
 </div>`
}
async function linkRepo(ctx) {
  const { peer, live, go } = ctx
  if (!(await ctx.unlock()) || !live()) return
  const guard = ctx.guard()
  const params = await sheet({
    title: 'Projekt einbinden',
    save: 'In Orca einbinden',
    intro: peer.record.name,
    body:
      input(
        'path',
        'Vorhandener Ordner auf dem Rechner',
        '',
        'autofocus autocorrect="off" spellcheck="false" autocapitalize="off" placeholder="/Pfad/zum/Projekt"'
      ) +
      hint(
        'Orca öffnet das vorhandene Git-Repository auf dem Zielrechner. Der Ordner wird nicht hochgeladen. Wähle nur ein Projekt, dem du vertraust.'
      ),
    submit: (f) => ({ path: absolutePath(f.path), kind: 'git' })
  })
  if (!params) return
  guard()
  const answer = await ctx.changeCatalog('repo.add', params, { timeout: 35000 })
  if (!live()) return
  const id = answer?.repo?.id || answer?.repo?.repoId
  await ctx.reload()
  if (!live()) return
  const w = ctx.model.data.work.find((x) => x.repoId === id && !x.ambiguous)
  ctx.done(w ? 'Projekt eingebunden.' : 'Orca hat den Pfad angenommen. Prüfe die Projektliste.')
  go(w ? { view: 'workspace', work: w.key } : { view: 'work' })
}
async function editWork(ctx, w, action) {
  const { peer, data, go, live } = ctx
  if (!(await ctx.unlock()) || !live()) return
  const guard = ctx.guard(),
    worktree = selectWorkspace(w)
  let params = { worktree }
  if (action === 'create') {
    const repo = findId(data.repos, w.repoId)
    const fields = await sheet({
      title: 'Arbeitsbereich erstellen',
      intro: peer.record.name,
      save: 'Erstellen',
      body:
        ctx.destination(repoName(w), w) +
        input('name', 'Name des neuen Bereichs', '', 'autofocus maxlength="96" placeholder="entwurf"') +
        input(
          'branch',
          'Ausgangsbranch',
          clean(w.branch, 95).replace(/^refs\/heads\//, ''),
          'maxlength="96"'
        ) +
        hint(
          'Orca legt einen neuen Git-Arbeitsbereich an. Vom Projekt vorgegebene Einrichtungsskripte werden übersprungen.'
        ),
      submit: (f) => ({
        repo: selectRepo(repo),
        name: branchName(f.name),
        baseBranch: branchName(f.branch),
        setupDecision: 'skip',
        activate: false
      })
    })
    if (!fields) return
    guard()
    const response = await ctx.changeCatalog('worktree.create', fields, { timeout: 65000 })
    const id = response?.worktree?.id ?? response?.worktreeId
    if (!live()) return
    await ctx.reload()
    if (!live()) return
    const created = findId(ctx.model.data.work, id)
    ctx.done(
      created ? 'Arbeitsbereich erstellt.' : 'Prüfe den neuen Arbeitsbereich in der Projektliste.'
    )
    return go(created ? { view: 'workspace', work: created.key } : { view: 'work' })
  }
  if (action === 'pin') params.isPinned = !w.isPinned
  else {
    const result = await sheet({
      title: 'Arbeitsbereich bearbeiten',
      intro: peer.record.name,
      save: 'Speichern',
      body:
        input('name', 'Anzeigename', wtName(w), 'maxlength="96" autofocus') +
        area('text', 'Notiz', str(w.comment), 'rows="4" maxlength="4000"'),
      submit: (f) => {
        need(!hasSecrets(f.text + f.name), 'Entferne Zugangslinks aus der Notiz und dem Namen.')
        return { displayName: validTitle(f.name), comment: f.text }
      }
    })
    if (!result) return
    params = { ...params, ...result }
  }
  guard()
  const rows = unwrap(await peer.read('worktree.ps', { limit: 1000 }), 'worktrees')
  const current = rows.find((x) => x.worktreeId === w.id)
  guard()
  need(
    current &&
      (action === 'pin'
        ? !!current.isPinned === !!w.isPinned
        : current.displayName === w.displayName && current.comment === w.comment),
    'Die Projektdaten wurden inzwischen geändert. Aktualisiere die Übersicht.'
  )
  await ctx.changeCatalog('worktree.set', params)
  if (!live()) return
  await ctx.reload()
  if (!live()) return
  const after = findId(ctx.model.data.work, w.id)
  need(
    after &&
      (action === 'pin'
        ? !!after.isPinned === params.isPinned
        : wtName(after) === params.displayName && str(after.comment).trim() === params.comment.trim()),
    'Orca hat die Änderung noch nicht bestätigt. Aktualisiere die Ansicht.'
  )
  ctx.done('Arbeitsbereich aktualisiert.')
  return go(ctx.route)
}
async function bot(ctx, b) {
  const { root, peer, live, on, data, go } = ctx,
    botId = b.id
  root.innerHTML =
    btn('view', 'Alle Bots', 'ArrowLeft', 'text', 'bots') +
    head(botName(b), ib('refresh', 'Bot aktualisieren', 'RefreshCw'), 'Bot') +
    `<div id="bot-content">${busy()}</div>`
  const [ch, items] = await Promise.all(
    ['bots.chats', 'bots.items.owner.list'].map((method) =>
      peer.read(method, { botId }).catch((error) => ({ error: say(error) }))
    )
  )
  if (!live()) return
  const threads = unwrap(ch, 'chats'),
    jobs = unwrap(items, 'items', 'openItems', 'open')
  $('#bot-content', root).innerHTML =
    section(
      'Unterhaltungen',
      ch.error
        ? hint(ch.error, 'warn')
        : threads.length
          ? projectList(threads, (x, i) =>
              row(
                clean(x.title) || 'Chat',
                trim(x.lastSaid || x.lastAsked || x.id, 158),
                'bot-chat',
                i,
                'MessageCircle',
                x.home ? tag('Hauptchat', 'blue') : timeFor(x.lastActivityAt)
              )
            )
          : empty('MessageCircle', 'Keine offenen Unterhaltungen')
    ) + section('Aufgaben', '<div id="bot-tasks"></div>')
  let cursor = items.nextClosedCursor
  const renderJobs = () =>
    ($('#bot-tasks', root).innerHTML = items.error
      ? hint(items.error, 'warn')
      : jobs.length
        ? projectList(jobs, (x, i) =>
            row(
              clean(x.title) || 'Aufgabe',
              [
                x.number ? 'Nr. ' + x.number : '',
                trim(x.question?.gist || x.question?.text || x.description, 118)
              ]
                .filter(Boolean)
                .join(' · '),
              'job',
              i,
              'ListChecks',
              tag(jobName(x.status), x.status === 'needs_you' ? 'warn' : '')
            )
          ) + (cursor ? btn('jobs-more', 'Ältere Aufgaben', 'History', 'quiet center') : '')
        : empty('ListChecks', 'Keine sichtbaren Aufgaben'))
  renderJobs()
  on('jobs-more', async () => {
    need(safeId(cursor), errMsg)
    const page = await peer.read('bots.items.owner.list', {
      botId,
      closedCursor: cursor,
      closedOnly: true
    })
    if (!live()) return
    need(Array.isArray(page?.items) && page.nextClosedCursor !== cursor, errMsg)
    const size = jobs.length
    for (const item of page.items)
      if (item?.owner?.botId === botId && !jobs.some((x) => x.uid === item.uid)) jobs.push(item)
    cursor = page.nextClosedCursor
    renderJobs()
    ;($('#bot-tasks [data-key="' + size + '"]') || $('#bot-tasks button:last-child'))?.focus()
  })
  on('job', (i) => showTask(ctx, botId, botName(b), jobs[i]))
  on('bot-chat', async (i) => {
    const item = threads[i]
    need(safeId(item?.id), errMsg)
    const agent = data.agents.find((a) => !a.ambiguous && a.orcaSessionId === item.id)
    if (agent) return go({ view: 'chat', key: agent.key })
    const out = await peer.read('agent.read', { id: item.id, limit: 48 }).catch(() => null)
    if (!live()) return
    const rows = arr(out?.entries).filter((x) => x.kind === 'message')
    return sheet({
      title: clean(item.title) || 'Chat',
      intro: botName(b),
      wide: true,
      body:
        hint(
          'Dieser Bot-Chat erscheint derzeit nicht als aktiver Agent. Zum Antworten öffne den Chat in Orca.'
        ) +
        (rows.length
          ? rows
              .map(
                (x) =>
                  `<p class="verbatim"><strong>${x.role === 'user' ? 'Du' : e(botName(b))}</strong><br>${e(x.text)}</p>`
              )
              .join('')
          : `<p class="verbatim">${e(item.lastSaid || item.lastAsked || 'Kein Verlauf verfügbar.')}</p>`)
    })
  })
}
export async function renderView(ctx) {
  const { route, data, go, on } = ctx
  const { view } = route
  const work = (key) => {
    const w = findOne(data.work, key)
    need(w && !w.ambiguous, errMsg)
    return w
  }
  const entity = (key) => {
    const x = findOne(data[key], route.key)
    need(x && !x.ambiguous, errMsg)
    return x
  }
  on('link-repo', () => linkRepo(ctx))
  for (const [a, cmd] of [
    ['pin', 'pin'],
    ['update-work', 'set'],
    ['create-work', 'create']
  ])
    on(a, (key) => editWork(ctx, work(key), cmd))
  for (const cmd of ['workspace', 'tree', 'git']) on(cmd, (k) => go({ view: cmd, work: k }))
  for (const cmd of ['chat', 'terminal', 'bot'])
    on(cmd, (k) => go({ view: cmd, key: k, work: route.work }))
  on('launch', (key) => launch(ctx, key ? work(key) : null))
  on('new-terminal', (key) => makeTerminal(ctx, key ? work(key) : null))
  if (view === 'overview') return overview(ctx)
  if (view === 'deck') return deck(ctx)
  if (['work', 'agents', 'terms', 'bots'].includes(view)) return listPage(ctx, view)
  if (view === 'workspace') return workspace(ctx, work(route.work))
  if (view === 'chat') return chat(ctx, entity('agents'))
  if (view === 'terminal') return terminal(ctx, entity('terms'))
  if (view === 'git') return git(ctx, work(route.work))
  if (view === 'tree') return directory(ctx, work(route.work))
  if (view === 'file') return fileView(ctx, work(route.work))
  if (view === 'bot') return bot(ctx, entity('bots'))
  throw new Notice('Die Ansicht ist nicht mehr verfügbar.')
}
