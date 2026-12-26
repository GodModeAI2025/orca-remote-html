// Isolated illustration. No transport, shell, provider, clipboard read or persistent store.
import { chatPaneKey } from '../vendor/orca/src/shared/agent-session/view/chat-pane-address.ts'
import { getDiskBaselineSignature } from '../vendor/orca/src/shared/file-write/disk-baseline-signature.ts'
import { str, uid, bytes, leaf, pause, need, Notice, clean, cancelError } from './support.js'

const now = () => Date.now()
const ago = (m) => now() - m * 60000
const message = (role, text) => ({
  itemId: uid(),
  revision: 1,
  body: { kind: 'message', role, blocks: [{ type: 'text', text }] },
  observedAt: now()
})
const question = () => ({
  itemId: uid(),
  revision: 1,
  observedAt: now(),
  body: {
    kind: 'question',
    question: 'Welche Ansicht soll ich zuerst prüfen?',
    options: [
      { id: 'map', label: 'Karte' },
      { id: 'table', label: 'Tabelle' }
    ],
    freeTextQuestionId: 'answer',
    resolution: { state: 'pending' }
  }
})
const approval = () => ({
  itemId: uid(),
  revision: 1,
  observedAt: now(),
  body: {
    kind: 'approval',
    title: 'Vorschau der Beispieldaten aktualisieren?',
    detail: 'Nur die lokale Demo ist betroffen.',
    options: [
      { id: 'approve', intent: 'allow_once', label: 'Diesmal erlauben' },
      { id: 'deny', intent: 'reject_once', label: 'Diesmal ablehnen' }
    ],
    resolution: { state: 'pending' }
  }
})
const banner = 'Orca Remote · Demo'
const rp = (id) => str(id).replace(/^id:/, '')
export class Demo {
  constructor(alt, notify) {
    this.demo = true
    this.saved = false
    this.notify = notify
    this.record = {
      id: alt ? 'demo2' : 'demo1',
      name: alt ? 'Werkstatt' : 'Studio Nord',
      endpoint: '',
      revision: now()
    }
    this.phase = 'ready'
    this.mode = 'demo'
    this.latency = 0
    this.epoch = 1
    this.serial = 1
    this.locked = true
    this.status = {
      machineName: this.record.name,
      appVersion: 'Demo',
      runtimeId: uid(),
      platform: alt ? 'linux' : 'darwin',
      headless: alt,
      features: new Set([
        'agent-session.send-options.v1',
        'agent-session.switch-provider.v2',
        'agent-session.queued-messages.v2',
        'bots.item-comment-question-id.v1',
        'bots.item-comment-request-id.v1'
      ])
    }
    this.data = {
      repos: [],
      work: [],
      terms: [],
      agents: [],
      bots: [],
      files: new Map(),
      sessions: new Map(),
      streams: new Map(),
      lines: new Map(),
      input: new Map()
    }
    const main = this.addProject('/Demo/' + (alt ? 'Notenbuch' : 'Gezeiten')),
      w = this.data.work[0]
    this.newTerminal(w, 'Entwicklung')
    const s = this.newAgent(
      w,
      'Vorschau prüfen',
      'Bitte vergleiche die mobile Ansicht mit dem Entwurf.',
      alt ? 'claude' : 'codex'
    )
    this.data.sessions
      .get(s.session)
      .items.push(
        message(
          'assistant',
          'Ich habe die Beispiele für Desktop und Handy vorbereitet. Die kleine Ansicht zeigt jetzt einen kompakten Titel.'
        ),
        question()
      )
    s.state = 'blocked'
    s.lastAssistantMessage = 'Welche Ansicht soll ich zuerst prüfen?'
    this.botChat = s
    this.data.bots.push({ id: 'atlas', name: 'Atlas', description: 'Verwaltet die Beispieltexte' })
    this.jobs = [
      {
        number: 1,
        title: 'Handyansicht gegenlesen',
        status: 'working',
        description: 'Auf der schmalen Vorschau Titel und Farbe prüfen.',
        doneMeans: 'Die Vorschau passt in die Karte.'
      },
      {
        number: 2,
        title: 'Beispieltext auswählen',
        status: 'needs_you',
        description: 'Eine Überschrift für die Karte wählen.',
        question: {
          eventId: 'e4',
          text: 'Welche Überschrift soll über der Karte stehen?',
          decisions: [
            {
              question: 'Welche Überschrift soll über der Karte stehen?',
              replies: [{ label: 'Gezeiten' }, { label: 'Am Ufer' }]
            }
          ]
        }
      }
    ].map((task) => ({
      ...task,
      owner: { botId: 'atlas', name: 'Atlas' },
      uid: uid(),
      version: 1,
      events: [
        { kind: 'commented', id: 'e3', data: { text: 'Die erste Fassung liegt bereit.' }, at: ago(8) }
      ]
    }))
    if (!alt) {
      w.isPinned = true
      w.comment = 'Kleine Wetterstation mit Offline-Karte und Tagesübersicht'
      const other = this.addWork(main, 'kartenansicht')
      const a = this.newAgent(
        other,
        'Farben der Legende',
        'Bitte passe den Kontrast der Legende an.',
        'claude'
      )
      this.data.sessions
        .get(a.session)
        .items.push(
          message('assistant', 'Der Entwurf ist bereit. Ich warte auf deine Entscheidung.'),
          approval()
        )
      a.state = 'blocked'
      a.updatedAt = ago(11)
      a.lastAssistantMessage = 'Der Entwurf ist bereit. Ich warte auf deine Entscheidung.'
      this.newTerminal(other, 'Vorschau')
      this.addProject('/Demo/Lichtarchiv')
      const last = this.data.work.at(-1),
        agent = this.newAgent(
          last,
          'Sortierung der Bilder',
          'Die Aufnahmen nach Datum sortieren.',
          'codex'
        )
      this.botChat = agent
      this.data.sessions
        .get(agent.session)
        .items.push(message('assistant', 'Die neuesten Aufnahmen stehen jetzt oben.'))
      agent.lastAssistantMessage = 'Die neuesten Aufnahmen stehen jetzt oben.'
      agent.updatedAt = ago(52)
      for (const [title, state, reply] of [
        ['Wetterkarte', 'working', 'Ich vergleiche die neuen Messpunkte mit der Karte.'],
        ['Texte kürzen', 'idle', 'Der Entwurf ist bereit.'],
        ['Bildexport', 'error', 'Im Beispiel fehlt die Grafik. Der Export wurde angehalten.']
      ]) {
        const demo = this.newAgent(last, title, title, 'codex')
        demo.updatedAt = ago(70 + this.data.agents.length)
        demo.state = state
        demo.lastAssistantMessage = reply
        const items = this.data.sessions.get(demo.session).items
        items.push(message('assistant', reply))
        if (state === 'working') items.push({ body: { kind: 'turn', state: 'running', turnId: uid() } })
      }
    }
  }
  get id() {
    return this.record.id
  }
  get ready() {
    return this.phase === 'ready'
  }
  close() {
    this.phase = 'idle'
    this.locked = true
    this.epoch++
    this.serial++
    this.data.streams.clear()
    this.data.sessions.clear()
    this.data.files.clear()
    this.data.lines.clear()
    this.data.input.clear()
  }
  pulse() {
    return Promise.resolve()
  }
  addProject(path) {
    need(
      this.data.repos.every((x) => x.path !== path),
      'Das Projekt ist schon eingebunden.'
    )
    const r = { id: uid(), path, name: leaf(path) }
    this.data.repos.push(r)
    this.addWork(r, 'main', true)
    return r
  }
  addWork(repo, name, main = false) {
    need(repo, 'Projekt fehlt.')
    need(
      !this.data.work.some((x) => x.repoId === repo.id && x.branch === name),
      'Der Name ist bereits vergeben.'
    )
    const w = {
      worktreeId: uid(),
      repoId: repo.id,
      workspaceKind: 'git',
      repo: repo.name,
      branch: name,
      displayName: main ? repo.name : name,
      path: main ? repo.path : repo.path + '-' + name,
      comment: '',
      status: 'active',
      lastActivityAt: ago(this.data.work.length * 15 + 1),
      isPinned: false,
      isMainWorktree: main
    }
    this.data.work.push(w)
    const base = '# ' + repo.name + '\n\nErste Vorschau.\n'
    this.data.files.set(w.worktreeId, {
      'README.md': {
        old: base,
        content: base + '\nDie Demo funktioniert ohne Internet.\n',
        area: 'unstaged'
      },
      'src/ansicht.js': { old: '', content: "export const titel = 'Morgenlicht'\n", area: 'untracked' },
      'src/farben.css': {
        old: 'body { color: #333; }\n',
        content: 'body { color: #173967; }\n',
        area: 'staged'
      },
      'docs/Plan.md': { old: 'Ziele\r\n', content: 'Ziele\r\n' }
    })
    return w
  }
  newTerminal(w, title) {
    const t = {
      handle: 'term-' + uid().slice(0, 8),
      worktreeId: w.worktreeId,
      branch: w.branch,
      ptyId: uid(),
      incarnationId: uid(),
      worktreePath: w.path,
      title: title || 'Shell',
      writable: true,
      connected: true
    }
    this.data.terms.push(t)
    this.data.lines.set(t.handle, [banner, 'Probiere pwd, ls, echo oder help.', '', '› '])
    return t
  }
  newAgent(w, title, text, agent) {
    const session = uid()
    const a = {
      orcaSessionId: session,
      session,
      paneKey: chatPaneKey(session),
      worktreeId: w.worktreeId,
      workspace: w.displayName,
      repo: w.repo,
      kind: 'chat',
      agent,
      title,
      state: 'done',
      updatedAt: now()
    }
    this.data.agents.unshift(a)
    this.data.sessions.set(session, {
      sessionId: session,
      fence: 1,
      epoch: uid(),
      items: text ? [message('user', text)] : []
    })
    return a
  }
  async stream(handle, cb, signal) {
    if (signal.aborted) return
    const lines = this.data.lines.get(handle)
    need(lines, 'Terminal fehlt.')
    this.data.streams.set(handle, cb)
    cb.data({ type: 'scrollback', lines })
    signal.addEventListener(
      'abort',
      () => {
        if (this.data.streams.get(handle) === cb) this.data.streams.delete(handle)
      },
      { once: true }
    )
  }
  type(t, p) {
    const d = this.data,
      h = t.handle
    let text = d.input.get(h) || '',
      out = ''
    const lines = d.lines.get(h)
    if (p.interrupt) {
      text = ''
      out = '^C\r\n› '
    } else if (p.text === '\x7f') {
      if (text) {
        text = text.slice(0, -1)
        out = '\b \b'
      }
    } else if (/^[\x1b\t]/.test(p.text || '')) {
      out = '\r\n[Demo · Taste erkannt]\r\n› ' + text
    } else if (p.text) {
      text += p.text
      out += p.text
    }
    if (p.enter) {
      const value = text.trim(),
        reply =
          value === 'pwd'
            ? t.worktreePath
            : value === 'ls'
              ? 'README.md  docs  src'
              : value === 'help'
                ? 'pwd · ls · echo Text'
                : value.startsWith('echo ')
                  ? value.slice(5)
                  : value
                    ? 'Demo · Kein Befehl ausgeführt.'
                    : ''
      out += '\r\n' + (reply ? reply + '\r\n' : '') + '› '
      text = ''
    }
    d.input.set(h, text)
    d.lines.set(h, (lines.join('\n') + out.replace(/\r/g, '')).split('\n').slice(-400))
    d.streams.get(h)?.data({ type: 'data', chunk: out })
    return {
      send: { accepted: true, writeSettlement: { outcome: 'accepted' }, bytesWritten: bytes(out) }
    }
  }
  async run(method, p = {}, write = false) {
    const ticket = this.permit
    await pause(65)
    if (!this.ready || (write && (this.locked || !ticket || this.permit !== ticket))) throw cancelError()
    const d = this.data,
      w = d.work.find((x) => x.worktreeId === rp(p.worktree)),
      t = d.terms.find((x) => x.handle === p.terminal)
    const files = d.files.get(w?.worktreeId),
      file = files?.[p.relativePath || p.filePath]
    const chatId = p.sessionId || p.envelope?.sessionId
    const s = d.sessions.get(chatId),
      a = d.agents.find((x) => x.session === chatId)
    if (!write)
      switch (method) {
        case 'repo.list':
          return { repos: d.repos }
        case 'worktree.ps':
        case 'worktree.list':
          return { worktrees: d.work }
        case 'session.tabs.list':
          return {
            worktree: w?.worktreeId,
            tabs: d.agents
              .filter((x) => x.worktreeId === w?.worktreeId)
              .map((x) => ({
                type: 'agent-session',
                id: x.session,
                sessionId: x.session,
                agent: x.agent
              }))
          }
        case 'session.tabs.listAll':
          return { snapshots: [] }
        case 'terminal.list':
          return { terminals: d.terms.filter((x) => !p.handles || p.handles.includes(x.handle)) }
        case 'terminal.read':
          return { terminal: { tail: d.lines.get(t.handle) } }
        case 'bots.list':
          return { bots: d.bots }
        case 'bots.chats':
          return {
            chats: [
              {
                id: this.botChat.session,
                home: true,
                title: this.botChat.title,
                lastSaid: this.botChat.lastAssistantMessage
              }
            ]
          }
        case 'bots.items.owner.list':
          return { items: structuredClone(this.jobs) }
        case 'bots.items.owner.show': {
          const item = this.jobs.find((o) => o.uid === p.item)
          return structuredClone({ item, events: item.events })
        }
        case 'agent.list':
          return { agents: d.agents }
        case 'agentSession.options':
          return {
            current: { model: 'demo', effort: s?.effort || 'medium' },
            models: [
              {
                id: 'demo',
                label: 'Beispielmodell',
                efforts: ['low', 'medium', 'high', 'xhigh'].map((value) => ({ value }))
              }
            ]
          }
        case 'agentSession.history':
          return { ok: true, page: s }
        case 'files.readDir': {
          const prefix = p.relativePath ? p.relativePath + '/' : ''
          const items = new Map()
          for (const k of Object.keys(files))
            if (k.startsWith(prefix)) {
              const [name, rest] = k.slice(prefix.length).split('/')
              items.set(name, { name, isDirectory: !!rest })
            }
          return { entries: [...items.values()], hasMore: false }
        }
        case 'files.read':
          return {
            content: file.content,
            byteLength: bytes(file.content),
            truncated: false,
            relativePath: p.relativePath
          }
        case 'git.status':
          return {
            branch: w.branch,
            entries: Object.entries(files)
              .filter(([, v]) => v.old !== v.content)
              .map(([path, v]) => ({
                path,
                status: v.old ? 'modified' : 'added',
                area: v.area || 'unstaged'
              }))
          }
        case 'git.diff':
          return { kind: 'text', originalContent: file.old, modifiedContent: file.content }
      }
    if (write)
      switch (method) {
        case 'bots.items.owner.comment': {
          const item = this.jobs.find((o) => o.uid === p.item)
          need(
            item?.question?.eventId === p.questionId && p.botId === item.owner.botId && p.requestId,
            'Demo-Aufgabe geändert.'
          )
          item.version++
          item.status = 'working'
          item.question = null
          item.events.push({
            kind: 'commented',
            id: 'e5',
            actor: { kind: 'owner' },
            data: { text: p.text },
            at: now()
          })
          return { eventId: 'e5' }
        }
        case 'repo.add':
          return { repo: this.addProject(p.path) }
        case 'worktree.create':
          return {
            worktreeId: this.addWork(
              d.repos.find((x) => x.id === rp(p.repo)),
              p.name
            ).worktreeId
          }
        case 'worktree.set':
          for (const k of ['displayName', 'comment', 'isPinned']) if (k in p) w[k] = p[k]
          return { worktree: w }
        case 'files.writeIfUnchanged':
          need(
            p.diskPrecondition.expectedSignature === getDiskBaselineSignature(file.content),
            'Datei inzwischen geändert.',
            'conflict'
          )
          file.content = p.content
          return { ok: true }
        case 'terminal.create':
          return { terminal: this.newTerminal(w, p.title) }
        case 'terminal.rename':
          t.title = p.title
          return { rename: { title: p.title } }
        case 'terminal.close':
          d.terms = d.terms.filter((x) => x !== t)
          d.streams.get(t.handle)?.data({ type: 'exit' })
          return { close: { ptyKilled: true } }
        case 'terminal.send':
          return this.type(t, p)
        case 'agent.launch': {
          const work = d.work.find((x) => x.worktreeId === rp(p.target.worktree))
          if (p.surface === 'terminal')
            return {
              worktreeId: work.worktreeId,
              outcome: { kind: 'terminal', handle: this.newTerminal(work, 'Beispielagent').handle },
              prompt: { outcome: 'handed-to-terminal' }
            }
          const agent = this.newAgent(
            work,
            p.prompt ? clean(p.prompt.text, 40) : 'Neuer Chat',
            p.prompt?.text,
            p.agent
          )
          if (!p.prompt)
            return {
              worktreeId: work.worktreeId,
              outcome: { kind: 'structured', sessionId: agent.session }
            }
          const page = d.sessions.get(agent.session)
          page.items.push(
            message('assistant', 'Beispielauftrag erhalten. Du kannst diese Demo-Antwort stoppen.'),
            { body: { kind: 'turn', state: 'running', turnId: uid() } }
          )
          agent.state = 'working'
          return {
            worktreeId: work.worktreeId,
            outcome: { kind: 'structured', sessionId: agent.session },
            prompt: { outcome: 'journaled' }
          }
        }
        case 'worktree.activate':
          return { worktreeId: w?.worktreeId, activated: !!w, hostWindow: 'requested' }
        case 'session.tabs.activate': {
          const result = await this.read('session.tabs.list', p)
          need(
            p.navigation === 'host' && result.tabs.some((tab) => tab.id === p.tabId),
            'Kein passender Tab in der Demo.'
          )
          return { ...result, activeTabId: p.tabId }
        }
        case 'agentSession.setOption':
          need(
            p.key === 'effort' && ['low', 'medium', 'high', 'xhigh'].includes(p.value),
            'Unbekannte Denkstufe.'
          )
          s.effort = p.value
          return { ok: true, value: { options: { effort: s.effort } } }
        case 'agentSession.send':
          if (p.options?.effort) s.effort = p.options.effort
          s.items.push(
            message('user', p.body.blocks[0].text),
            message(
              'assistant',
              'Nachricht in der lokalen Demo angekommen. Kein Gerät und kein KI-Dienst wurden kontaktiert.' +
                (s.effort ? ' Gewählte Stufe · ' + s.effort : '')
            )
          )
          a.lastAssistantMessage = s.items.at(-1).body.blocks[0].text
          a.updatedAt = now()
          return { ok: true, value: { accepted: true } }
        case 'agentSession.cancel':
          s.items.find((row) => row.body.turnId === p.turnId).body.state = 'interrupted'
          s.items.push(message('assistant', 'Durchlauf in der Demo gestoppt.'))
          a.state = 'done'
          return { ok: true, value: {} }
        case 'agentSession.respondToQuestion':
        case 'agentSession.respondToApproval': {
          const record = s.items.find((x) => x.itemId === p.itemId)
          need(record?.revision === p.expectedRevision, 'Entscheidung nicht mehr aktuell.')
          record.revision++
          record.body.resolution.state = 'resolved'
          s.items.push(
            message(
              'assistant',
              'Ausgewählt wurde „' +
                (record.body.options.find((x) => x.id === p.optionId)?.label || p.answers[0].other) +
                '“.'
            )
          )
          a.state = 'done'
          return { ok: true, value: {} }
        }
      }
    throw new Notice('In der Demo ist diese Funktion nicht verfügbar.')
  }
  async read(method, params) {
    return structuredClone(await this.run(method, params))
  }
  async send(method, params) {
    return structuredClone(await this.run(method, params, true))
  }
}
