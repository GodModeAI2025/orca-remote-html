import {
  allowedFile,
  protectedName,
  diskContent,
  editable,
  sourceText,
  ansiMarker
} from './file-policy.js'
import { diffLines } from 'diff'
import { getDiskBaselineSignature } from '../vendor/orca/src/shared/file-write/disk-baseline-signature.ts'
import {
  e,
  $,
  clean,
  need,
  bytes,
  say,
  safePart,
  safePath,
  dirname,
  leaf,
  niceBytes,
  unwrap,
  Notice,
  hasSecrets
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
  copyText,
  errorState,
  empty,
  confirmAction
} from './ui.js'
import { selectWorkspace, wtName, repoName } from './catalog.js'

const shortKind = {
  deleted: 'Gelöscht',
  added: 'Neu',
  modified: 'Geändert',
  untracked: 'Neu',
  renamed: 'Umbenannt',
  copied: 'Kopiert',
  conflicted: 'Konflikt',
  unmerged: 'Konflikt'
}
function renderText(s) {
  return `<pre class="source" tabindex="0" aria-label="Dateiinhalt" dir="ltr">${e(sourceText(s.slice(0, 262144)))}</pre>`
}
export function lineDiff(old, newText) {
  if (old === newText)
    return empty(
      'FileCode',
      'Kein Textunterschied',
      'Die Dateimetadaten oder Zeilenenden können sich unabhängig vom Text ändern.'
    )
  let diff
  if (old.length + newText.length <= 420000)
    diff = diffLines(old, newText, { timeout: 145, maxEditLength: 2600 })
  if (!diff)
    return (
      hint(
        'Für die Zeilenansicht ist diese Änderung zu groß. Hier siehst du die ersten 256.000 Zeichen der neuen Fassung.'
      ) + renderText(newText.slice(0, 256000))
    )
  let a = 1,
    b = 1,
    total = 0
  const rows = []
  for (const part of diff) {
    const marker = part.added ? '+' : part.removed ? '−' : ' '
    const list = part.value.split('\n')
    if (list.at(-1) === '') list.pop()
    for (let i = 0; i < list.length; i++) {
      if (marker === ' ' && i === 5 && list.length > 13) {
        const skip = list.length - 10
        i += skip - 1
        a += skip
        b += skip
        rows.push(`<span class="skipped">⋯ ${skip} unveränderte Zeilen</span>`)
        continue
      }
      if (++total > 4200) {
        rows.push('<span class="skipped">Weitere Zeilen ausgeblendet</span>')
        break
      }
      const x = part.added ? '' : a++,
        y = part.removed ? '' : b++
      rows.push(
        `<span class="diff-row ${part.added ? 'insert' : part.removed ? 'remove' : ''}"><span>${x}</span><span>${y}</span><b>${marker}</b><span>${e(sourceText(list[i].replace(/\r$/, '')))}</span></span>`
      )
    }
    if (total > 4200) break
  }
  return `<div class="diff" role="region" aria-label="Geänderte Zeilen mit alter und neuer Nummer" tabindex="0">${rows.join('')}</div>`
}
function lineStats(row) {
  return `<span class="stats">${Number.isInteger(row.added) ? `<b>+${row.added}</b>` : ''} ${Number.isInteger(row.removed) ? `<i>−${row.removed}</i>` : ''}</span>`
}
function gitRow(row, i) {
  const path = row.path
  const disabled = !allowedFile(path) || (row.oldPath && !allowedFile(row.oldPath)) || row.submoduleRoot
  const text = shortKind[row.status] || 'Änderung'
  return `<button class="row wide-row" type="button" data-do="show-diff" data-key="${i}" ${disabled ? 'disabled' : ''}>
 ${ic('FileCode', 20)}<span class="row-content"><strong dir="ltr">${e(clean(path, 700))}</strong><small>${e(text)}${disabled ? ' · Keine Textvorschau' : ''}</small></span>${lineStats(row)}${ic('ChevronRight', 16)}</button>`
}
function wkHeader(w, key, active) {
  return `<div class="subline">${ib('workspace', 'Zurück zum Arbeitsbereich', 'ArrowLeft', key)}<div class="row-content"><strong>${e(wtName(w))}</strong><small>${e(repoName(w))} · ${e(clean(w.branch) || 'Ordner')}</small></div></div>
 <div class="segments">${btn('tree', 'Dateien', 'Folder', 'segment', key, active === 'tree' ? 'aria-current="page"' : '')}
 ${w.workspaceKind === 'folder-workspace' ? '' : btn('git', 'Änderungen', 'GitBranch', 'segment', key, active === 'git' ? 'aria-current="page"' : '')}</div>`
}
export async function git(ctx, w) {
  const { root, peer, live, on, go } = ctx,
    worktree = selectWorkspace(w)
  root.innerHTML =
    wkHeader(w, w.key, 'git') + '<div id="gitbox">' + busy('Git-Status lesen …') + '</div>'
  const status = await peer.read('git.status', {
    worktree,
    includeLineStats: true,
    includeUpstreamStatus: true
  })
  if (!live()) return
  const entries = unwrap(status, 'entries').filter((x) => typeof x?.path === 'string')
  need(
    !status?.readError && Array.isArray(status?.entries),
    'Orca konnte den Git-Stand nicht lesen. Prüfe den Arbeitsbereich.'
  )
  const areaNames = {
    staged: 'Für Commit vorgemerkt',
    unstaged: 'Nicht vorgemerkt',
    untracked: 'Neue Dateien'
  }
  const rows = Object.keys(areaNames)
    .map((key) => {
      const items = entries.map((x, i) => (x.area === key ? gitRow(x, i) : '')).join('')
      return items ? section(areaNames[key], `<div class="list">${items}</div>`) : ''
    })
    .join('')
  const body = $('#gitbox', root)
  const up = status.upstreamStatus
  body.innerHTML =
    head(
      'Änderungen',
      ib('refresh', 'Git-Status aktualisieren', 'RefreshCw'),
      clean(status.branch) || clean(w.branch) || 'Git'
    ) +
    (up?.hasUpstream
      ? `<p>${e(clean(up.upstream) || 'Upstream')} · ${e(up.ahead)} voraus · ${e(up.behind)} zurück</p>`
      : '') +
    (status.didHitLimit
      ? hint('Orca hat die Liste gekürzt. Weitere Änderungen können auf dem Rechner vorliegen.', 'warn')
      : '') +
    (rows ||
      (!entries.length && !status.didHitLimit
        ? empty('CircleCheck', 'Alles auf dem aktuellen Stand', 'Git meldet keine lokalen Änderungen.')
        : hint('Für diese Änderungen gibt es keine Vorschau.'))) +
    '<div id="difference"></div>'
  let fetching = 0
  on('show-diff', async (value) => {
    const entry = entries[Number(value)],
      seq = ++fetching
    need(
      entry &&
        allowedFile(entry.path) &&
        (!entry.oldPath || allowedFile(entry.oldPath)) &&
        !entry.submoduleRoot,
      'Für diese Datei gibt es keine Textvorschau.'
    )
    const into = $('#difference', root)
    into.innerHTML = busy('Unterschiede werden geladen …')
    into.scrollIntoView({ block: 'nearest' })
    const result = await peer
      .read('git.diff', {
        worktree,
        filePath: entry.path,
        staged: entry.area === 'staged',
        ...(entry.oldPath ? { oldPath: entry.oldPath } : {})
      })
      .catch((err) => ({ error: say(err) }))
    if (!live() || seq !== fetching) return
    const diff = result?.diff ?? result
    const canOpen = !entry.conflictKind && entry.status !== 'deleted'
    const html = diff?.error
      ? hint(diff.error, 'error')
      : diff?.kind === 'text' &&
          typeof diff.originalContent === 'string' &&
          typeof diff.modifiedContent === 'string'
        ? lineDiff(diff.originalContent, diff.modifiedContent)
        : hint('Binäre oder sehr große Inhalte bleiben auf dem Rechner.')
    into.innerHTML = section(
      entry.path,
      html,
      (canOpen ? btn('read-file', 'Aktuelle Datei', 'FileText', 'quiet', entry.path) : '') +
        ib('close-diff', 'Vergleich schließen', 'X', value)
    )
    into.tabIndex = -1
    into.focus({ preventScroll: true })
    into.scrollIntoView({ block: 'start' })
  })
  on('close-diff', (i) => {
    $('#difference', root).innerHTML = ''
    $('button[data-do="show-diff"][data-key="' + Number(i) + '"]', root)?.focus()
  })
  on('read-file', (path) => go({ view: 'file', work: w.key, path, from: 'git' }))
}
export async function directory(ctx, w) {
  const { route, root, live, peer, on, go } = ctx,
    worktree = selectWorkspace(w)
  const dir = route.path || ''
  need(safePath(dir, true) && !protectedName.test(dir), 'Dieser Pfad ist für die Vorschau gesperrt.')
  const pathParts = dir ? dir.split('/') : []
  root.innerHTML =
    wkHeader(w, w.key, 'tree') +
    head('Dateien', ib('refresh', 'Ordner neu laden', 'RefreshCw')) +
    `<nav class="crumbs" aria-label="Ordnerpfad">${btn('dir', 'Projekt', 'Folder', 'text', '')}${pathParts.map((x, i) => ic('ChevronRight', 14) + btn('dir', clean(x), null, 'text', pathParts.slice(0, i + 1).join('/'))).join('')}</nav><div class="list" id="file-list"></div><div id="next"></div>`
  const list = $('#file-list', root),
    next = $('#next', root)
  let after = null,
    loading = false
  const files = new Map()
  async function more() {
    if (loading) return
    loading = true
    next.innerHTML = busy('Ordner wird gelesen …')
    try {
      const result = await peer.read('files.readDir', {
        worktree,
        relativePath: dir,
        limit: 160,
        followSymlinks: false,
        ...(after ? { after } : {})
      })
      if (!live()) return
      need(
        Array.isArray(result) || Array.isArray(result?.entries),
        'Orca hat keine Dateiliste geliefert.'
      )
      const items = unwrap(result, 'entries').filter((x) => x && safePart(x.name))
      const before = files.size
      for (const f of items) {
        const path = (dir ? dir + '/' : '') + f.name
        if (files.has(path)) continue
        files.set(path, f)
        const disabled =
          f.isSymlink || protectedName.test(path) || (!f.isDirectory && !allowedFile(path))
        const badge = f.isSymlink
          ? 'Verknüpfung'
          : protectedName.test(path)
            ? 'Geschützt'
            : disabled
              ? 'Binärdatei'
              : ctx.drafts.has('file:' + JSON.stringify([w.id, path]))
                ? 'Entwurf'
                : ''
        list.insertAdjacentHTML(
          'beforeend',
          `<button type="button" class="row wide-row" data-do="entry" data-key="${e(path)}" ${disabled ? 'disabled' : ''}>${ic(f.isDirectory ? 'Folder' : 'FileText', 19)}<span class="row-content"><strong dir="auto">${e(clean(f.name, 500))}</strong></span>${badge ? tag(badge) : ic('ChevronRight', 16)}</button>`
        )
      }
      const last = unwrap(result, 'entries').at(-1)
      after = last ? { name: last.name, isDirectory: !!last.isDirectory } : null
      next.innerHTML =
        !files.size && !result.hasMore
          ? empty('Folder', 'Keine sichtbaren Dateien')
          : result.hasMore && after && files.size > before
            ? btn('page-more', 'Mehr anzeigen', 'ChevronDown', 'quiet center')
            : result.hasMore
              ? hint('Ein Teil der Einträge konnte nicht angezeigt werden.')
              : ''
    } catch (err) {
      if (live()) next.innerHTML = errorState(say(err), 'page-more')
    } finally {
      loading = false
    }
  }
  on('dir', (path) => go({ view: 'tree', work: w.key, path }))
  on('entry', (path) => {
    const f = files.get(path)
    need(f && !f.isSymlink, 'Diese Datei kann nicht geöffnet werden.')
    return go({ view: f.isDirectory ? 'tree' : 'file', work: w.key, path })
  })
  on('page-more', more)
  await more()
}
export async function fileView(ctx, w) {
  const { route, root, live, peer, on, go, drafts } = ctx,
    worktree = selectWorkspace(w),
    relativePath = route.path
  need(allowedFile(relativePath), 'Für diese Datei ist keine Textvorschau verfügbar.')
  const dk = 'file:' + JSON.stringify([w.id, relativePath])
  const back =
    route.from === 'git'
      ? { view: 'git', work: w.key }
      : { view: 'tree', path: dirname(relativePath), work: w.key }
  on('file-back', () => go(back))
  const shell = `<div class="subline">${ib('file-back', 'Zurück', 'ArrowLeft')}<div class="row-content"><strong>${e(wtName(w))}</strong><small dir="ltr">${e(clean(relativePath, 600))}</small></div></div>`
  root.innerHTML = shell + busy('Datei wird gelesen …')
  const load = () => peer.read('files.read', { worktree, relativePath })
  let info = await load()
  if (!live()) return
  need(
    typeof info?.content === 'string' && (!info.relativePath || info.relativePath === relativePath),
    'Orca konnte den Dateiinhalt nicht liefern.'
  )
  let editing = false,
    saving = false,
    conflict = false
  const render = () => {
    const draft = drafts.get(dk)
    conflict = !!draft && draft.baseline !== info.content
    const editableText =
      (!w.hostId || w.hostId === 'local') && editable(info) && !ansiMarker.test(info.content)
    ansiMarker.lastIndex = 0
    const title = head(
      leaf(relativePath),
      ib('refresh', 'Datei erneut lesen', 'RefreshCw'),
      niceBytes(info.byteLength ?? bytes(info.content))
    )
    const buttons = `<div class="buttons">${btn('file-copy', editing ? 'Entwurf kopieren' : 'Text kopieren', 'Copy')}
   ${editing ? btn('close-edit', 'Vorschau', 'Eye') : editableText ? btn('edit-file', draft ? 'Entwurf öffnen' : 'Bearbeiten', 'Pencil', 'quiet') : ''}
   ${draft ? btn('discard', 'Verwerfen', 'Undo2', 'text danger') : ''}
   ${editing && !conflict ? btn('save-file', 'Speichern', 'Save', 'primary', undefined, !draft || saving ? 'disabled' : '') : ''}</div>`
    root.innerHTML =
      shell +
      title +
      (conflict
        ? hint(
            'Auf dem Rechner liegt eine andere Fassung. Kopiere deinen Entwurf und gleiche die Änderungen ab. Speichern bleibt gesperrt.',
            'warn'
          )
        : '') +
      (info.truncated || info.content.length > 262144
        ? hint('Die Vorschau ist gekürzt. Hier kann die Datei nicht bearbeitet werden.', 'warn')
        : !editableText
          ? hint(
              w.hostId && w.hostId !== 'local'
                ? 'Weitergeleitete Arbeitsbereiche bieten hier nur eine Vorschau.'
                : 'Nur eine Vorschau ist möglich. Prüfe Dateiformat, Größe, Kodierung und Zeilenenden.'
            )
          : '') +
      (editing
        ? hint(
            'Der Entwurf bleibt in diesem Tab bis zum Trennen. Speichern überschreibt die Datei auf dem ausgewählten Rechner.'
          )
        : '') +
      buttons +
      (editing
        ? `<textarea id="editor" class="editor" maxlength="262144" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="off" aria-label="Datei bearbeiten" dir="ltr"></textarea>`
        : info.content.includes('\0')
          ? empty('File', 'Binärdaten werden nicht angezeigt')
          : info.content
            ? renderText(info.content)
            : empty('File', 'Leere Datei')) +
      (conflict && draft
        ? section('Entwurf gegenüber aktuellem Stand', lineDiff(info.content, draft.text))
        : '')
    if (editing) {
      const ta = $('#editor', root)
      ta.value = draft?.text ?? info.content
      ta.addEventListener('input', () => {
        const baseline = drafts.get(dk)?.baseline ?? info.content
        const text = diskContent(baseline, ta.value)
        if (text === info.content) drafts.delete(dk)
        else drafts.set(dk, { baseline, text }, wtName(w) + ' · ' + relativePath)
        const save = $('[data-do="save-file"]', root)
        if (save) save.disabled = !drafts.has(dk) || saving
      })
      ta.focus()
    }
  }
  on('edit-file', async () => {
    if (!(await ctx.unlock()) || !live()) return
    need(editable(info) || drafts.has(dk), 'Keine Bearbeitung möglich.')
    editing = true
    render()
  })
  on('close-edit', () => {
    editing = false
    render()
  })
  on('discard', async () => {
    if (
      (await confirmAction(
        'Entwurf verwerfen?',
        relativePath + ' bleibt auf dem Rechner unverändert.',
        'Verwerfen',
        { negative: true }
      )) &&
      live()
    ) {
      drafts.delete(dk)
      editing = false
      render()
    }
  })
  on('file-copy', () => copyText(editing ? $('#editor', root).value : info.content.slice(0, 262144)))
  on('save-file', async () => {
    const draft = drafts.get(dk)
    if (!draft || saving || conflict || !(await ctx.unlock()) || !live()) return
    const guard = ctx.guard()
    need(
      editable(info) &&
        draft.baseline === info.content &&
        bytes(draft.text) <= 262144 &&
        !hasSecrets(draft.text),
      'Prüfe die Ausgangsfassung, Dateigröße und mögliche Zugangslinks.'
    )
    if (
      !(await confirmAction(
        'Datei speichern?',
        relativePath + ' auf ' + peer.record.name + ' ersetzen?',
        'Auf Rechner speichern',
        { intro: wtName(w) }
      ))
    )
      return
    guard()
    need(drafts.get(dk) === draft, 'Der Entwurf hat sich geändert. Prüfe ihn erneut.')
    saving = true
    const ta = $('#editor', root)
    if (ta) ta.readOnly = true
    try {
      const current = await load()
      guard()
      if (!editable(current) || current.content !== draft.baseline) {
        info = current
        throw new Notice(
          'Die Datei hat sich auf dem Rechner geändert. Der Entwurf bleibt erhalten.',
          'conflict'
        )
      }
      need(
        !w.hostId || w.hostId === 'local',
        'Bei weitergeleiteten Arbeitsbereichen ist nur die Vorschau verfügbar.'
      )
      const res = await peer.send('files.writeIfUnchanged', {
        worktree,
        relativePath,
        expectedExecutionHostId: w.hostId || 'local',
        content: draft.text,
        diskPrecondition: {
          expectedSignature: getDiskBaselineSignature(draft.baseline),
          requireLosslessUtf8: true
        }
      })
      need(res?.ok === true, 'Orca hat die Datei nicht ersetzt. Prüfe den aktuellen Stand.', 'conflict')
      const next = await load()
      if (next?.content !== draft.text || next?.truncated)
        throw new Notice(
          'Der gespeicherte Inhalt konnte nicht bestätigt werden. Prüfe die Datei vor einem erneuten Speichern.',
          'uncertain',
          true
        )
      if (drafts.get(dk) === draft) drafts.delete(dk)
      if (!live()) return
      info = next
      editing = false
      ctx.done('Datei gespeichert und erneut gelesen.')
    } catch (error) {
      if (error?.code === 'conflict' && live()) info = await load().catch(() => info)
      throw error
    } finally {
      saving = false
      if (live()) render()
    }
  })
  render()
}
