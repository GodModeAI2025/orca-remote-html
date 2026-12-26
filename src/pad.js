import { e } from './support.js'
import { agentTitle } from './catalog.js'
import { ic, key } from './ui.js'
import { bank, code, commands, defaults, light, stateName, states } from './tasten.js'

export function spring(node, from) {
  if (node && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    node.animate([from, { translate: '0 0', scale: '1' }], {
      duration: 230,
      easing: 'cubic-bezier(.24,1.42,.39,1)'
    })
}

export const legend = () =>
  `<div class="signals">${Object.entries(states)
    .map(([v, name]) => `<span><i class="led ${v}"></i>${name}</span>`)
    .join('')}</div>`

export function keycap(agent, index, active, missing = false, badge) {
  const title = agent ? agentTitle(agent) : missing ? 'Nicht verfügbar' : 'Frei'
  const state = missing ? 'Getrennt' : stateName(agent)
  const led = agent ? light(agent) : 'free'
  return `<button type="button" class="keycap slot ${led}" data-do="pad-select"${key(index)}
   aria-pressed="${index === active}" title="${e(code(index) + ' · ' + title + ' · ' + state)}" aria-label="${e(code(index) + ' · ' + title + ' · ' + state)}">
    <span class="capface"><span class="keyno">${code(index)}</span>${badge ? `<i class="key-badge">${ic(badge)}</i>` : ''}${agent ? `<i class="core" aria-hidden="true">${{ ready: '–', working: '•••', waiting: '?', done: '✓', error: '!' }[led]}</i>` : ic(missing ? 'Unplug' : 'Plus', 20)}<span class="keyname" dir="auto">${e(title)}</span></span></button>`
}
export function keypad(pad, entries = [], editing = false) {
  const demo = !pad,
    caps = pad?.layout?.caps ?? {},
    keys = pad?.keys ?? defaults,
    group = pad?.group ?? bank(pad?.selected ?? 0)
  const preview = ['done', 'waiting', 'working', 'ready', 'working', 'error']
  const button = (action, label, cls, inside, k, part = action.slice(4)) =>
    demo
      ? `<span class="${cls}">${inside}</span>`
      : `<button type="button" class="${cls}" data-piece="${part}" data-tone="${caps[part]?.tone ?? 'plain'}" data-do="${action}" title="${e(label)}" aria-label="${e(label)}"${key(k)}>${inside}</button>`
  const slot = (i) => {
    if (demo)
      return `<span class="keycap slot ${preview[i]}"><span class="capface"><i class="core"></i></span></span>`
    const n = group * 6 + i
    return `<span class="seat" data-piece="s${i}" id="${editing ? 'edit-' : ''}seat-${i}">${keycap(entries[n], n, pad.selected, !!pad.slots[n] && !entries[n], caps['s' + i]?.icon)}</span>`
  }
  const action = (i) => {
    const [label, icon] = commands[keys[i]]
    return button(
      'pad-command',
      label,
      'keycap function-key',
      `<span class="capface">${ic(caps['k' + i]?.icon || icon, 26)}${demo ? '' : '<span>' + e(label) + '</span>'}</span>`,
      keys[i],
      'k' + i
    )
  }
  const microphone = button(
    'pad-mic',
    'Diktat',
    'keycap space-key function-key',
    `<span class="capface">${ic(caps.mic?.icon || 'Mic', 26)}${demo ? '' : '<span>Diktat</span>'}</span>`
  )
  return `<span class="acrylic">
    <span class="plate"><i class="screw"></i><i class="screw"></i><i class="screw"></i><i class="screw"></i>
      <span class="engraving" aria-hidden="true">orca<span> / </span>remote</span>
      <span class="key-grid">
       ${button('pad-dial', 'Drehrad', 'encoder', '<span class="knob"><i></i></span>')}
       ${slot(0)}${slot(1)}
       ${button('pad-stick', 'Joystick · Vorlagen', 'stick', '<span class="stick-seat"><i class="cap-stick"><i></i></i></span>')}
       ${slot(2)}${slot(3)}${slot(4)}${slot(5)}
       ${action(0)}${action(1)}${action(2)}${action(3)}
       ${button('pad-bank', 'Ebene ' + 'ABC'[group] + ' · Zur nächsten Ebene', 'bank-key', `<span class="lamps">${[0, 1, 2].map((n) => '<i class="' + (n === group ? 'lit' : '') + '"></i>').join('')}</span><span class="bank-disk">${demo ? '' : 'ABC'[group]}</span>`)}
       ${microphone}${action(4)}
      </span>
      <span class="etch" aria-hidden="true">M<span></span>06</span>
    </span>
  </span>`
}
