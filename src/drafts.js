// Deliberately in memory, separate for each pairing. No unsent content in browser storage.
import { need, clean } from './support.js'
import { sheet, select, opt, area, hint } from './ui.js'

export class Drafts extends Map {
  #labels = new Map()
  set(key, value, label) {
    this.#labels.set(key, clean(label, 256) || 'Entwurf')
    return super.set(key, value)
  }
  delete(key) {
    this.#labels.delete(key)
    return super.delete(key)
  }
  clear() {
    this.#labels.clear()
    super.clear()
  }
  async rescue(device) {
    const entries = [...this].map(([key, draft]) => ({
      key,
      draft,
      label: this.#labels.get(key),
      text: typeof draft === 'string' ? draft : draft.text
    }))
    need(entries.length, 'Es liegen keine Entwürfe in diesem Tab vor.')
    return sheet({
      title: 'Lokale Entwürfe',
      intro: device,
      save: 'Textdatei sichern',
      wide: true,
      body:
        select(
          'draft',
          'Entwurf',
          entries.map(({ label }, i) => opt(String(i), i + 1 + ' · ' + label)).join('')
        ) +
        area('preview', 'Vorschau', '', 'readonly rows="9" spellcheck="false" dir="auto"') +
        hint(
          'Nur auf diesem Gerät sichern. Prüfe bei fehlender Bestätigung zuerst den Stand in Orca. Ein Auftrag kann bereits ausgeführt sein.'
        ),
      opened: (form) => {
        const f = form.elements
        const update = () => {
          f.preview.value = entries[f.draft.selectedIndex]?.text ?? ''
        }
        f.draft.addEventListener('change', update)
        update()
      },
      submit: ({ draft }) => {
        const entry = entries[draft]
        need(
          entry && this.has(entry.key) && this.get(entry.key) === entry.draft,
          'Der Entwurf ist nicht mehr aktuell. Öffne die Liste erneut.'
        )
        // Use the original text, not the textarea value (which normalizes CRLF).
        const a = document.createElement('a')
        a.download = 'Orca-Entwurf-' + String(Number(draft) + 1).padStart(2, '0') + '.txt'
        const url = URL.createObjectURL(new Blob([entry.text], { type: 'text/plain;charset=utf-8' }))
        a.href = url
        try {
          document.body.appendChild(a)
          a.click()
        } finally {
          a.remove()
          setTimeout(() => URL.revokeObjectURL(url), 20000)
        }
        return true
      }
    })
  }
}
