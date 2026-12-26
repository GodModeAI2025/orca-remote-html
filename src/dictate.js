import { $, need, hasSecrets, clean } from './support.js'
import { sheet, area, btn, hint } from './ui.js'

const fallback =
  'Kein lokales Diktat verfügbar. Tippe hier oder nutze das Mikrofon deiner Systemtastatur mit deren Datenschutzeinstellungen.'
export function microphone(ctx, box, state, highlight) {
  const local = window.SpeechRecognition || window.webkitSpeechRecognition
  const options = { langs: ['de-DE'], processLocally: true }
  let listening,
    timer,
    ending,
    active = true
  function reset() {
    clearTimeout(timer)
    clearTimeout(ending)
    ending = undefined
    listening = null
    box.readOnly = false
    highlight(false)
  }
  function abort() {
    const previous = listening
    if (previous) reset()
    previous?.abort()
  }
  function hide() {
    if (document.hidden && listening) {
      abort()
      state('Diktat beendet. Prüfe den bisherigen Text.')
    }
  }
  document.addEventListener('visibilitychange', hide)
  window.addEventListener('blur', abort)
  const close = () => {
    window.removeEventListener('blur', abort)
    active = false
    document.removeEventListener('visibilitychange', hide)
    abort()
  }
  async function check() {
    if (!local || !('processLocally' in local.prototype) || !local.available) return ''
    try {
      const mode = await local.available(options)
      if (!active || !ctx.live()) return ''
      if (mode === 'available') return 'ready'
      if (['downloadable', 'downloading'].includes(mode) && local.install) return 'install'
    } catch {}
    return ''
  }
  function stop() {
    if (!listening || ending) return
    state('Text wird übernommen …')
    try {
      listening.stop()
    } catch {
      abort()
      state(fallback)
      return
    }
    if (listening)
      ending = setTimeout(() => {
        abort()
        state('Aufnahme beendet. Prüfe den Text.')
      }, 3500)
  }
  function start() {
    if (listening || !active || document.hidden || box.readOnly || !box.isConnected || !ctx.live())
      return
    try {
      const recognizer = new local()
      recognizer.processLocally = true
      if (recognizer.processLocally !== true) return state(fallback)
      recognizer.lang = 'de-DE'
      recognizer.interimResults = true
      recognizer.continuous = true
      const before = box.value.trimEnd()
      recognizer.onresult = (event) => {
        if (recognizer !== listening || !active || !ctx.live()) return
        const text = Array.from(event.results, (r) => r[0]?.transcript || '')
          .join(' ')
          .trim()
        const next = [before, text].filter(Boolean).join(' ')
        if (next.length > box.maxLength) {
          abort()
          state('Der Text ist zu lang. Prüfe deinen bisherigen Entwurf.')
          return
        }
        box.value = next
        box.dispatchEvent(new Event('input', { bubbles: true }))
      }
      recognizer.onerror = (event) => {
        if (recognizer !== listening) return
        reset()
        state(
          ['not-allowed', 'audio-capture'].includes(event.error)
            ? 'Mikrofon nicht verfügbar. Prüfe die Browserfreigabe.'
            : 'Keine Sprache erkannt. Prüfe das Sprachpaket oder versuche es erneut.'
        )
      }
      recognizer.onend = () => {
        if (recognizer !== listening) return
        reset()
        state(
          box.value.trim()
            ? 'Diktat beendet. Prüfe den Text.'
            : 'Kein Text erkannt. Du kannst es erneut versuchen.'
        )
      }
      listening = recognizer
      box.readOnly = true
      highlight(true)
      state('Mikrofon aktiv · höchstens eine Minute')
      timer = setTimeout(stop, 60000)
      recognizer.start()
    } catch {
      abort()
      state(fallback)
    }
  }
  return {
    check,
    close,
    start,
    stop,
    get listening() {
      return !!listening
    },
    install: () => local.install(options)
  }
}

export async function dictate(ctx, insert) {
  let mic
  const result = await sheet({
    title: 'Diktat',
    intro: ctx.peer.record.name,
    body: `<p>Die Seite erkennt Deutsch nur auf diesem Gerät. Sie schickt keinen Ton an Orca.</p>
    <p id="mic-state" role="status">Lokale Spracherkennung wird geprüft …</p>
    <div class="buttons" id="mic-actions">
      ${btn('hold-mic', 'Zum Sprechen halten', 'Mic', 'primary', undefined, 'hidden')}
      ${btn('switch-mic', 'Starten', 'CirclePlay', 'quiet', undefined, 'hidden')}
      ${btn('install-mic', 'Sprachpaket laden', 'ArrowDown', 'quiet', undefined, 'hidden')}
    </div>
    ${area('dictation', 'Text prüfen', '', 'rows="4" maxlength="60000"')}
    ${hint('„Einfügen“ ergänzt deinen Entwurf im Chat. Erst „Senden“ übergibt den Text.')}`,
    save: 'Einfügen',
    opened(form) {
      const status = $('#mic-state', form),
        hold = $('[data-do=hold-mic]', form),
        toggle = $('[data-do=switch-mic]', form),
        install = $('[data-do=install-mic]', form)
      const box = form.elements.dictation
      const state = (text) => {
        status.textContent = text
      }
      mic = microphone(ctx, box, state, (active) => {
        toggle.querySelector('span').textContent = active ? 'Beenden' : 'Starten'
        hold.classList.toggle('listening', active)
      })
      const { start, stop } = mic
      const check = async () => {
        const mode = await mic.check()
        hold.hidden = toggle.hidden = mode !== 'ready'
        install.hidden = mode !== 'install'
        state(
          !hold.hidden
            ? 'Bereit. Halte die Taste gedrückt oder wähle „Starten“.'
            : !install.hidden
              ? 'Der Browser braucht das deutsche Sprachpaket. Das Laden benötigt eine Internetverbindung.'
              : fallback
        )
      }
      install.onclick = async () => {
        install.disabled = true
        state('Der Browser lädt das Sprachpaket …')
        try {
          if (await mic.install()) await check()
          else state(fallback)
        } catch {
          state(fallback)
        } finally {
          install.disabled = false
        }
      }
      hold.onpointerdown = (ev) => {
        if (!ev.isPrimary || ev.button !== 0) return
        hold.setPointerCapture(ev.pointerId)
        start()
      }
      hold.onpointerup = hold.onpointercancel = hold.onlostpointercapture = stop
      hold.onkeydown = (ev) => {
        if ([' ', 'Enter'].includes(ev.key)) {
          ev.preventDefault()
          if (!ev.repeat) start()
        }
      }
      hold.onkeyup = (ev) => {
        if ([' ', 'Enter'].includes(ev.key)) {
          ev.preventDefault()
          stop()
        }
      }
      hold.onblur = stop
      toggle.onclick = () => (mic.listening ? stop() : start())
      void check().catch(() => state(fallback))
    },
    submit: ({ dictation }) => {
      need(!mic.listening, 'Beende das Diktat und prüfe den Text.')
      need(
        clean(dictation) && dictation.length <= 60000,
        'Gib einen Text mit höchstens 60.000 Zeichen ein.'
      )
      need(!hasSecrets(dictation), 'Ein Orca-Zugang gehört nicht in eine Nachricht.')
      return dictation.trim()
    }
  }).finally(() => mic?.close())
  if (result && ctx.live()) insert(result)
}
