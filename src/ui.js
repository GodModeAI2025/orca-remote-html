import {
  Grid2X2,
  MessageSquarePlus,
  CircleX,
  Mic,
  Zap,
  ArrowUpRight,
  Keyboard,
  Plus,
  ScanQrCode,
  QrCode,
  ImageUp,
  CameraOff,
  Laptop,
  Monitor,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  LayoutDashboard,
  Folders,
  MessageCircle,
  SquareTerminal,
  Folder,
  FileText,
  FileCode,
  File,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  LockKeyhole,
  LockKeyholeOpen,
  Power,
  Ellipsis,
  Pencil,
  Trash2,
  CircleHelp,
  Info,
  SlidersHorizontal,
  Link2,
  WifiOff,
  Search,
  X,
  CircleCheck,
  TriangleAlert,
  Activity,
  GitBranch,
  GitPullRequest,
  Brain,
  Sparkles,
  Star,
  Palette,
  Bell,
  Scaling,
  Move,
  RotateCcw,
  Check,
  LayoutGrid,
  GitFork,
  BookOpen,
  Eye,
  Undo2,
  Clock3,
  LoaderCircle,
  Bot,
  ListChecks,
  Pin,
  PinOff,
  Square,
  CornerDownLeft,
  Maximize2,
  Minimize2,
  CirclePlay,
  Server,
  ExternalLink,
  Copy,
  Code2,
  Terminal,
  Save,
  Unplug,
  Network,
  Waves,
  History
} from 'lucide'
import github from '../node_modules/@primer/octicons/build/svg/mark-github-24.svg'
import { e, say, $, $$ } from './support.js'

const icons = {
  Grid2X2,
  MessageSquarePlus,
  CircleX,
  Mic,
  Zap,
  ArrowUpRight,
  Keyboard,
  Plus,
  ScanQrCode,
  QrCode,
  ImageUp,
  CameraOff,
  Laptop,
  Monitor,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  LayoutDashboard,
  Folders,
  MessageCircle,
  SquareTerminal,
  Folder,
  FileText,
  FileCode,
  File,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  LockKeyhole,
  LockKeyholeOpen,
  Power,
  Ellipsis,
  Pencil,
  Trash2,
  CircleHelp,
  Info,
  SlidersHorizontal,
  Link2,
  WifiOff,
  Search,
  X,
  CircleCheck,
  TriangleAlert,
  Activity,
  GitBranch,
  GitPullRequest,
  Brain,
  Sparkles,
  Star,
  Palette,
  Bell,
  Scaling,
  Move,
  RotateCcw,
  Check,
  LayoutGrid,
  GitFork,
  BookOpen,
  Eye,
  Undo2,
  Clock3,
  LoaderCircle,
  Bot,
  ListChecks,
  Pin,
  PinOff,
  Square,
  CornerDownLeft,
  Maximize2,
  Minimize2,
  CirclePlay,
  Server,
  ExternalLink,
  Copy,
  Code2,
  Terminal,
  Save,
  Unplug,
  Network,
  Waves,
  History
}

export const repo = 'https://github.com/GodModeAI2025/orca-remote-html'
export const ic = (name, size = 18) => {
  if (!name) return ''
  if (name === 'GitHub') return `<span aria-hidden="true" class="gh">${github}</span>`
  if (!icons[name]) throw new Error('Undefined icon ' + name)
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="glyph ${name}">${icons[
    name
  ]
    .map(
      ([tag, props]) =>
        `<${tag} ${Object.entries(props)
          .map(([k, v]) => `${k}="${e(v)}"`)
          .join(' ')}/>`
    )
    .join('')}</svg>`
}
export const tag = (text, status = '') => `<span class="tag ${status}">${e(text)}</span>`
export const dot = (status) => `<i aria-hidden="true" class="dot ${status}"></i>`
export const key = (value) => (value !== undefined ? ` data-key="${e(value)}"` : '')
export const btn = (action, text, icon, classes = 'quiet', value, options = '') =>
  `<button type="button" class="${classes}" data-do="${action}"${key(value)} ${options}>${ic(icon)}<span>${e(text)}</span></button>`
export const ib = (action, text, icon, value, options = '', classes = '') =>
  `<button type="button" data-do="${action}"${key(value)} ${options} class="icon ${classes}" aria-label="${e(text)}" title="${e(text)}">${ic(icon, 19)}</button>`
export const outside = (link, text, cl = 'text', icon = 'ExternalLink') =>
  `<a href="${e(link)}" target="_blank" rel="noopener noreferrer" class="${cl}">${ic(icon)}<span>${e(text)}</span></a>`
export const githubLink = () =>
  `<a class="icon github" href="${repo}" aria-label="Projekt auf GitHub öffnen" title="Projekt auf GitHub öffnen" rel="noopener noreferrer" target="_blank">${ic('GitHub')}</a>`
export const hint = (message, level = '') =>
  message
    ? `<div class="hint ${level}">${ic(level === 'error' || level === 'warn' ? 'TriangleAlert' : level === 'good' ? 'CircleCheck' : 'Info', 17)}<span>${e(message)}</span></div>`
    : ''
export const empty = (icon, title, body = '', action = '') =>
  `<div class="empty">${ic(icon, 32)}<strong>${e(title)}</strong>${body ? `<p>${e(body)}</p>` : ''}${action}</div>`
export const busy = (text = 'Wird geladen …') =>
  `<div class="loading" role="status">${ic('LoaderCircle', 20)}${e(text)}</div>`
export const head = (text, actions = '', eyebrow = '') =>
  `<div class="section-head"><div>${eyebrow ? `<span class="eyebrow">${e(eyebrow)}</span>` : ''}<h1>${e(text)}</h1></div><div class="tools">${actions}</div></div>`
export const section = (title, body, more = '', className = '') =>
  `<section class="section ${className}"><header><h2>${e(title)}</h2>${more}</header>${body}</section>`
export const facts = (fields) =>
  `<dl class="facts">${fields.map(([name, value]) => `<div><dt>${e(name)}</dt><dd dir="auto">${e(value || '–')}</dd></div>`).join('')}</dl>`
export const input = (name, label, value = '', attrs = '') =>
  `<label class="field"><span>${e(label)}</span><input id="f-${name}" autocomplete="off" name="${name}" value="${e(value)}" ${attrs}></label>`
export const area = (name, label, value = '', attrs = '') =>
  `<label class="field"><span>${e(label)}</span><textarea id="f-${name}" autocomplete="off" name="${name}" ${attrs}>${e(value)}</textarea></label>`
export const tick = (name, label, attrs = '') =>
  `<label class="tick"><input type="checkbox" name="${name}" ${attrs}><span>${e(label)}</span></label>`
export const opt = (value, text, selected = false) =>
  `<option value="${e(value)}" ${selected ? 'selected' : ''}>${e(text)}</option>`
export const select = (name, label, options, attrs = '') =>
  `<label class="field"><span>${e(label)}</span><select id="f-${name}" name="${name}" ${attrs}>${options}</select></label>`
export const errorState = (msg, action = 'refresh') =>
  empty(
    'TriangleAlert',
    'Nicht verfügbar',
    msg,
    action ? btn(action, 'Erneut versuchen', 'RefreshCw') : ''
  )
export function patch(node, html, force = false) {
  if (!node || (!force && node.__last === html)) return
  const active = document.activeElement,
    wasActive = node.contains(active) && active !== node
  const forFocus = wasActive
    ? { id: active.id, action: active.dataset.do, key: active.dataset.key }
    : null
  const top = node.scrollTop,
    left = node.scrollLeft
  node.innerHTML = html
  node.__last = html
  if (forFocus) {
    const next = forFocus.id
      ? document.getElementById(forFocus.id)
      : forFocus.action
        ? $$('[data-do]', node).find(
            (x) => x.dataset.do === forFocus.action && x.dataset.key === forFocus.key
          )
        : null
    if (next && node.contains(next)) next.focus({ preventScroll: true })
  }
  node.scrollTop = top
  node.scrollLeft = left
}
let toastId
export function toast(message, type = '') {
  const el = $('#toast')
  clearTimeout(toastId)
  el.className = type
  el.textContent = message
  if (message)
    toastId = setTimeout(
      () => {
        el.textContent = ''
      },
      type === 'error' ? 9000 : 4200
    )
}
export function displayError(error) {
  if (error?.code === 'cancelled') return
  if (error?.uncertain) {
    const n = $('#urgent')
    n.innerHTML = hint(say(error), 'warn') + ib('dismiss', 'Warnung schließen', 'X')
  } else toast(say(error), 'error')
}
const modal = $('#dialog'),
  form = $('#dialog-form')
let sheetId = 0,
  pending = null
export function isSheet() {
  return modal.open
}
export function dismiss(result = null) {
  if (!modal.open) return
  const p = pending
  pending = null
  sheetId++
  for (const node of $$('input,textarea', modal)) node.value = ''
  modal.close()
  $('#sheet').replaceChildren()
  $('header', form).replaceChildren()
  $('footer', form).replaceChildren()
  $('#feedback').textContent = ''
  p?.resolve(result)
  if (result === null) p?.cancel?.()
}
export function formError(message) {
  $('#feedback').textContent = message
}
export function sheet({
  title,
  body,
  save = '',
  negative = false,
  cancel = 'Abbrechen',
  submit,
  opened,
  onCancel,
  wide = false,
  command = false,
  tools = '',
  intro = '',
  noClose = false
}) {
  dismiss()
  const ticket = ++sheetId
  modal.className = wide ? 'big' : command ? 'command' : ''
  $('header', form).innerHTML =
    `<div>${intro ? `<div class="eyebrow">${e(intro)}</div>` : ''}<h2 id="dialog-title">${e(title)}</h2></div>${ib('cancel', 'Schließen', 'X')}`
  $('#sheet').innerHTML = body
  $('#feedback').textContent = ''
  $('footer', form).innerHTML =
    tools +
    (noClose ? '' : btn('cancel', save ? cancel : 'Fertig', null, save ? 'quiet' : 'primary')) +
    (save
      ? `<button type="submit" class="${negative ? 'negative' : 'primary'}">${e(save)}</button>`
      : '')
  $('#sheet').scrollTop = 0
  const result = new Promise((resolve) => {
    pending = { resolve, submit, cancel: onCancel, ticket }
  })
  modal.showModal()
  const focus =
    $('[autofocus]', form) || $('footer button[data-do=cancel]', form) || $('header button', form)
  focus?.focus({ preventScroll: true })
  opened?.(form)
  return result
}
export const confirmAction = (title, text, save, params = {}) =>
  sheet({ title, body: `<p>${e(text)}</p>`, save, ...params })
modal.addEventListener('cancel', (event) => {
  event.preventDefault()
  dismiss()
})
form.addEventListener('input', () => formError(''))
form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const work = pending
  if (!work || work.running || !$('button[type=submit]', form)) return
  const button = $('button[type=submit]', form)
  work.running = true
  button.disabled = true
  try {
    const values = Object.fromEntries(new FormData(form))
    const value = work.submit ? await work.submit(values, form) : true
    if (work === pending && work.ticket === sheetId && value !== false) dismiss(value ?? true)
  } catch (error) {
    if (work === pending) formError(say(error))
    else if (error?.uncertain) displayError(error)
  } finally {
    work.running = false
    if (work === pending) button.disabled = false
  }
})
export function download(name, blob) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(blob)
  a.download = name
  a.href = url
  try {
    document.body.appendChild(a)
    a.click()
  } finally {
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 20000)
  }
}
export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value)
    toast('Kopiert.')
  } catch {
    await sheet({
      title: 'Text kopieren',
      body: area('copy', 'Zum Kopieren markieren', value, 'readonly rows="7" autofocus'),
      opened: (f) => f.elements.copy.select()
    })
  }
}
