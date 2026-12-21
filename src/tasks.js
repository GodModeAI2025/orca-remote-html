import { matchesJob, questionOf } from './task-policy.js'
// Read owner items without marking them as seen. Only explicit, current questions
// are answerable. No status, close, snooze or general comment mutations here.
import { e, clean, str, arr, need, Notice, say, hasSecrets, shortDate, uid } from './support.js'
import { hint, sheet, isSheet, area, facts, select, opt, tick } from './ui.js'
import { verifyText } from './catalog.js'

const labels = new Map(
  Object.entries({
    planned: 'Geplant',
    working: 'In Arbeit',
    waiting: 'Wartet',
    needs_you: 'Braucht dich',
    done: 'Fertig',
    canceled: 'Abgebrochen',
    blocked: 'Blockiert',
    open: 'Offen'
  })
)
export const jobName = (s) => labels.get(s) || clean(s, 45) || 'Aufgabe'
const changed =
  'Diese Aufgabe hat sich geändert. Aktualisiere die Ansicht und prüfe die Rückfrage erneut.'
const titleOf = (x) => clean(x.title) || 'Aufgabe'
const lines = (name, text) =>
  typeof text === 'string' && text
    ? `<h3>${e(name)}</h3><p class="verbatim" dir="auto">${e(text)}</p>`
    : ''
function headline(x) {
  return (
    facts([
      ['Status', jobName(x.status)],
      ['Nummer', String(x.number ?? '–')]
    ]) +
    lines('Beschreibung', x.description) +
    lines('Ziel', x.doneMeans) +
    lines('Wartet auf', x.wait?.text) +
    lines('Abschluss', x.closeNote)
  )
}
function comments(events, name) {
  const entries = arr(events).filter((event) => event?.kind === 'commented' && str(event.data?.text))
  if (!entries.length) return ''
  return (
    '<h3>Letzte Kommentare</h3>' +
    entries
      .map((event) => {
        const author =
          event.actor?.kind === 'owner' ? clean(event.actor.person?.name) || 'Auftraggeber' : name
        return `<p class="verbatim" dir="auto"><small>${e(author)} · ${e(shortDate(event.at))}</small><br>${e(event.data.text)}</p>`
      })
      .join('')
  )
}
export async function showTask(ctx, botId, botName, summary) {
  const { live, peer, drafts } = ctx
  need(summary, changed)
  const intro = peer.record.name + ' · ' + botName
  const read = () => peer.read('bots.items.owner.show', { botId, item: summary.uid, newest: true })
  let page
  try {
    need(matchesJob(summary, summary, botId), changed)
    page = await read()
    need(matchesJob(summary, page?.item, botId), changed)
  } catch (error) {
    if (live() && !isSheet())
      await sheet({
        title: titleOf(summary),
        intro,
        body: hint('Nur die Listenansicht ist verfügbar. ' + say(error), 'warn') + headline(summary)
      })
    return
  }
  if (!live() || isSheet()) return
  const item = page.item,
    q = questionOf(item, peer.status?.features)
  const title = titleOf(item)
  const reply = await sheet({
    title,
    intro,
    wide: true,
    save: q ? 'Rückfrage beantworten' : '',
    body:
      headline(item) +
      lines('Rückfrage', item.question?.text) +
      (item.question && !q
        ? hint('Öffne diese Rückfrage mit ihren Details direkt in Orca.', 'warn')
        : '') +
      comments(page.events, botName) +
      (page.earlierCursor ? hint('Weitere ältere Beiträge liegen in Orca.') : '')
  })
  if (!q || !reply || !live() || !(await ctx.unlock()) || !live()) return
  const guard = ctx.guard()
  const target = intro + ' · Nr. ' + item.number
  const draft = 'job:' + JSON.stringify([botId, item.uid, q.eventId])
  const decisions = arr(q.decisions),
    options =
      decisions.length === 1 && !decisions[0]?.multi
        ? arr(decisions[0]?.replies)
            .map((v) => str(v?.label))
            .filter((v) => v.trim())
        : []
  const text = await sheet({
    title: 'Rückfrage beantworten',
    intro: target,
    save: 'Antwort senden',
    body:
      lines(title, q.text) +
      (options.length
        ? select(
            'choice',
            'Antwort übernehmen',
            opt('', 'Eigene Antwort') + options.map((v, i) => opt(String(i), v)).join('')
          )
        : '') +
      area('response', 'Deine Antwort', drafts.get(draft) || '', 'rows="4" maxlength="8000"') +
      hint(
        peer.demo
          ? 'Diese Antwort bleibt in der Demo.'
          : 'Orca schreibt die Antwort zur Aufgabe und informiert den Bot. Der Bot kann daraufhin weiterarbeiten.',
        'warn'
      ) +
      tick('confirm', 'An ' + botName + ' auf ' + peer.record.name + ' senden'),
    opened: (form) => {
      const f = form.elements
      const update = () => {
        f.confirm.checked = false
        if (f.response.value) drafts.set(draft, f.response.value, 'Rückfrage · ' + target)
        else drafts.delete(draft)
      }
      f.response.oninput = () => {
        if (f.choice) f.choice.value = ''
        update()
      }
      if (f.choice)
        f.choice.onchange = () => {
          if (f.choice.value !== '') f.response.value = options[Number(f.choice.value)]
          update()
          f.response.focus()
        }
    },
    submit: (f) => {
      need(!hasSecrets(f.response), 'Entferne Zugangslinks aus der Antwort.')
      need(f.confirm, 'Bestätige Empfänger und Rechner.')
      return verifyText(f.response, 32000)
    }
  })
  if (!text) return
  guard()
  const current = (await read())?.item
  guard()
  const now = current && questionOf(current, peer.status?.features)
  need(
    matchesJob(item, current, botId) &&
      current.version === item.version &&
      now?.eventId === q.eventId &&
      now.text === q.text,
    changed
  )
  const out = await peer.send('bots.items.owner.comment', {
    botId,
    item: item.uid,
    questionId: q.eventId,
    text,
    requestId: uid()
  })
  if (!out?.eventId)
    throw new Notice(
      peer.record.name + ' · Die Antwort wurde nicht bestätigt. Prüfe den Verlauf in Orca.',
      'uncertain',
      true
    )
  if (drafts.get(draft) === text) drafts.delete(draft)
  if (live()) {
    ctx.done('Orca hat die Antwort zur Aufgabe gespeichert.')
    return ctx.go(ctx.route)
  }
}
