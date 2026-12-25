import { chromium, webkit, firefox } from 'playwright'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { safeError } from './sandbox.mjs'
import { setTimeout as delay } from 'node:timers/promises'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const index = path.resolve(process.env.ORH_FILE || path.join(root, 'index.html'))
export const url = pathToFileURL(index).href
export const sha = createHash('sha256')
  .update(await readFile(index))
  .digest('hex')
export const kit = process.argv[2] || 'chromium'
export const viewport = {
  width: Number(process.env.WIDTH) || 1376,
  height: Number(process.env.HEIGHT) || 896
}
export const proof = process.env.ORH_REPORT
export const launch = (name, opts = {}) =>
  ({ chrome: chromium, chromium, firefox, webkit })[name].launch({
    ...(name === 'chrome' ? { executablePath: process.env.CHROME } : {}),
    ...opts
  })
export async function makeProof(name, version) {
  const data = {
    name,
    engine: kit,
    version,
    viewport,
    sha256: sha,
    checks: [],
    errors: [],
    started: new Date().toISOString()
  }
  const save = async () => {
    if (!proof) return
    await mkdir(proof, { recursive: true })
    const file = path.resolve(proof, name + '-' + kit + '.json')
    await writeFile(
      file,
      JSON.stringify({ ...data, finished: new Date().toISOString() }, null, 2) + '\n'
    )
  }
  const check = (condition, title) => {
    data.checks.push({ title, ok: !!condition })
    if (!condition) throw Error(title)
  }
  return { data, save, check }
}
export function attach(page, report) {
  const { data, check } = report
  const issues = []
  let step = ''
  page.setDefaultTimeout(7500)
  const loc = (selector) => page.locator(selector)
  const dlg = loc('#dialog'),
    main = loc('main')
  const act = (name, scope = page) => scope.locator('[data-do="' + name + '"]:visible').first()
  const click = async (name, scope, wait = 0) => {
    step = name
    await act(name, scope).click()
    if (wait) await delay(wait)
  }
  const row = (name, text, scope = main) =>
    scope
      .locator('[data-do="' + name + '"]:visible')
      .filter({ hasText: text })
      .first()
  const choose = async (name, text, scope = main) => {
    step = name + ' / ' + String(text).slice(0, 40)
    await row(name, text, scope).click()
  }
  const submit = async () => {
    await dlg.locator('button[type=submit]').click()
  }
  const field = (name) => dlg.locator('[name="' + name + '"]')
  const fill = async (name, text) => field(name).fill(text)
  const visible = async (selector, time = 8000) => {
    step = 'visible ' + selector.slice(0, 75)
    return loc(selector).first().waitFor({ state: 'visible', timeout: time })
  }
  const contains = async (selector, s, time = 8000) => {
    step = 'text ' + selector
    return loc(selector).filter({ hasText: s }).first().waitFor({ state: 'visible', timeout: time })
  }
  const checkText = async (selector, s, title, time = 9000) => {
    await contains(selector, s, time)
    check(true, title)
  }
  const eventually = async (fn, ms = 12000) => {
    const until = Date.now() + ms
    do {
      if (await fn()) return true
      await delay(145)
    } while (Date.now() < until)
    return false
  }
  const cancel = async () => {
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'hidden' })
  }
  const view = async (name) => {
    step = 'view ' + name
    await loc('nav [data-do="view"][data-key="' + name + '"]:visible')
      .first()
      .click()
    await visible('main.' + name + ':not([aria-busy])')
  }
  const unlocked = () => loc('#bar [data-do=toggle].active').isVisible()
  const allow = async () => {
    if (!(await unlocked())) {
      await click('toggle')
      await visible('#dialog[open]')
      await submit()
      await visible('#bar [data-do=toggle].active')
    }
  }
  const pair = async (link, name = 'Station', remember = true) => {
    if (await loc('.hero').isVisible()) await click('pair', main)
    else if (await loc('#bar .switch').isVisible()) {
      await click('devices')
      await click('pair', dlg)
    } else await click('pair', main)
    await fill('link', link)
    await submit()
    await visible('#f-name')
    await fill('name', name)
    if (remember) await field('save').check()
    await submit()
    await visible('main.deck .keyboard', 22000)
    await view('overview')
    await visible('main.overview .summary', 22000)
  }
  const pathTo = async (dir) => {
    await allow()
    await click('link-repo', main)
    await fill('path', dir)
    await submit()
    await visible('main.workspace [data-do=tree]', 30000)
  }
  const context = async () => {
    const parts = []
    for (const s of [
      '#feedback',
      '#toast',
      '#urgent',
      '#term-alert',
      'main .hint',
      'main .offline p',
      'main .empty p',
      '#term-light',
      '#dialog-title'
    ]) {
      if (
        await loc(s)
          .first()
          .isVisible()
          .catch(() => false)
      )
        parts.push(await loc(s).first().innerText().then(safeError))
    }
    return parts.join(' / ').slice(0, 560)
  }
  const fail = async (err) => {
    const line = err.stack
      ?.split('\n')
      .find((x) => x.includes('/tests/'))
      ?.split('/')
      .at(-1)
      ?.slice(-60)
    const ctx = await context().catch(() => '')
    const description = [step, safeError(err), line, ctx].join(' · ')
    console.log('FAILED', description)
    data.errors.push(description)
    process.exitCode = 1
  }
  page.on('pageerror', (err) => issues.push('pageerror ' + safeError(err)))
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !/WebSocket|Firefox can[’']t establish a connection to the server at wss?:|NetworkError|NS_ERROR_NET|closed connection|connection refused|failed:.*connect|FetchEvent|ERR_CONNECTION_|WebKitErrorDomain/i.test(
        message.text()
      )
    )
      issues.push('console ' + safeError(message.text()).slice(0, 120))
  })
  const finish = () => {
    check(!issues.length, 'Keine unerwarteten Konsolenfehler')
    check(!data.errors.length, 'Lauf ohne Ausnahmen')
  }
  return {
    loc,
    dlg,
    main,
    act,
    click,
    row,
    choose,
    submit,
    field,
    fill,
    visible,
    contains,
    checkText,
    eventually,
    cancel,
    view,
    allow,
    pair,
    pathTo,
    unlocked,
    issues,
    context,
    fail,
    finish
  }
}
