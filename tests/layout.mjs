// Resize an isolated page after opening each state. Inspect geometry after layout settles.
import { attach, makeProof, launch, url, kit } from './driver.mjs'
import { mkdir } from 'node:fs/promises'
const browser = await launch(kit)
const proof = await makeProof('layout', browser.version()),
  { data, check } = proof
const widths = [
  [320, 640],
  [390, 844],
  [568, 320],
  [768, 980],
  [820, 900],
  [860, 850],
  [861, 850],
  [1024, 768],
  [1440, 900]
]
const ctx = await browser.newContext({
  hasTouch: true,
  locale: 'de-DE',
  reducedMotion: 'reduce',
  offline: true,
  viewport: { width: 1024, height: 768 }
})
const page = await ctx.newPage(),
  drive = attach(page, proof)
const { main, click, visible, choose, view, submit, fill, cancel, allow, issues, finish } = drive
data.viewport = widths
data.problems = []
let buttons = 0
const padWidths = [
  ...widths,
  [320, 568],
  [375, 667],
  [430, 932],
  [568, 240],
  [844, 390],
  [932, 430],
  [1024, 1366],
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
  [3840, 2160]
]
async function audit(view) {
  for (const [w, h] of view === 'Tasten' ? padWidths : widths) {
    await page.setViewportSize({ width: w, height: h })
    for (const zoom of [100, 135]) {
      const { count, problems } = await page.evaluate(async (zoom) => {
        document.documentElement.style.fontSize = ''
        if (zoom !== 100)
          document.documentElement.style.fontSize =
            (parseFloat(getComputedStyle(document.documentElement).fontSize) * zoom) / 100 + 'px'
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
        const visible = (n) => !!n?.getClientRects().length && !!n.clientWidth
        const problems = []
        const dialog = document.querySelector('#dialog')
        const root = dialog.open ? dialog : document.querySelector('#app')
        if (root.querySelector('.desk.focus')) {
          const pad = root.querySelector('.focus .hardware').getBoundingClientRect()
          const main = root.querySelector('main')
          const controls = [...main.querySelectorAll('.key-grid button')].filter(visible)
          if (
            main.scrollHeight > main.clientHeight + 1 ||
            controls.length !== 15 ||
            pad.width < innerWidth * 0.9 ||
            pad.height < innerHeight - 172
          )
            problems.push(['Tastenfeld', 'Füllt das Fenster nicht', pad.width, pad.height])
          for (const button of controls) {
            const r = button.getBoundingClientRect()
            if (r.top < 0 || r.bottom > innerHeight)
              problems.push([button.dataset.do, 'Außerhalb des Bildschirms'])
          }
        }
        for (const n of [
          document.documentElement,
          root,
          ...root.querySelectorAll(
            '#dialog-form,#sheet,#dialog-form>header,#dialog-form>footer,#notice,#bar,#narrow-actions,main,.reader,.subline,.composer,.compose-controls,.section-head,.tools,.demo-strip,.field,.controls,#requests,#compose,#toast,#rail'
          )
        ].filter(visible)) {
          if (n.scrollWidth > n.clientWidth + 1)
            problems.push([
              n.id || String(n.className || n.tagName),
              'Überbreite',
              n.scrollWidth - n.clientWidth
            ])
          if ((n.id === 'dialog-form' || n.id === 'app') && n.scrollHeight > n.clientHeight + 1)
            problems.push([n.id, 'Höhe', n.scrollHeight - n.clientHeight])
        }
        const all = [...root.querySelectorAll('button,a[href],label.tick,summary')].filter(visible)
        for (const n of all) {
          const rc = n.getBoundingClientRect()
          const tag = [n.dataset.do || n.tagName, n.dataset.key || '', n.textContent.trim().slice(0, 20)]
            .join(' ')
            .trim()
          if (rc.left < -1.5 || rc.right > innerWidth + 1.5)
            problems.push([tag, 'Seitenrand', Math.floor(rc.left), Math.ceil(rc.right)])
          if (
            (rc.width < 43.8 || rc.height < 43.8) &&
            matchMedia('(pointer:coarse)').matches &&
            !n.closest('#sheet details')
          )
            problems.push([tag, 'Touch', Math.floor(rc.width), Math.floor(rc.height)])
          const x = rc.left + rc.width / 2,
            y = rc.top + rc.height / 2
          if (y > 0 && y < innerHeight && x > 0 && x < innerWidth) {
            let visible = true
            for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
              const box = p.getBoundingClientRect()
              if (getComputedStyle(p).overflowY !== 'visible' && (y < box.top || y > box.bottom))
                visible = false
            }
            // Probe one whole CSS pixel. A fractional pixel can also intersect the adjacent nav.
            const top = document.elementFromPoint(Math.floor(x), Math.floor(y))
            if (visible && !n.disabled && !n.contains(top))
              problems.push([
                tag,
                'Verdeckt',
                top?.className?.baseVal || String(top?.className || top?.tagName)
              ])
          }
          if (n.scrollWidth > n.clientWidth + 1)
            problems.push([tag, 'Inhalt zu breit', n.scrollWidth - n.clientWidth])
        }
        return { count: all.length, problems }
      }, zoom)
      buttons += count
      const title = view + ' · ' + w + ' × ' + h + ' · Schrift ' + zoom + ' %'
      if (problems.length) {
        data.problems.push({ title, problems })
        if (process.env.LAYOUT_IMAGES) {
          await mkdir(process.env.LAYOUT_IMAGES, { recursive: true })
          await page.screenshot({
            path: process.env.LAYOUT_IMAGES + '/' + [kit, view, w, zoom].join('-') + '.png'
          })
        }
      }
      data.checks.push({ title, ok: !problems.length, controls: count })
    }
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ''))
  await page.setViewportSize({ width: 1024, height: 768 })
}
try {
  await page.goto(url)
  await visible('.hero')
  await audit('Start')
  await click('pair', main)
  await fill('link', 'orca://pair?code=Nein')
  await submit()
  await visible('#feedback')
  await audit('Koppeln')
  await cancel()
  await click('demo', main)
  await visible('main.deck .desk.focus')
  await audit('Tasten')
  await click('pad-show')
  await visible('main.deck #requests button')
  await audit('Tasten und Chat')
  await view('overview')
  await visible('.summary')
  await audit('Rechner')
  await choose('workspace', 'Gezeiten')
  await visible('main.workspace')
  await audit('Projekt')
  await allow()
  await click('launch', main)
  await audit('Agent')
  await cancel()
  await view('agents')
  await choose('chat', 'Vorschau')
  await visible('#requests [data-do=answer]')
  await audit('Chat')
  await view('terms')
  await choose('terminal', 'Entwicklung')
  await visible('#term-light')
  await audit('Konsole')
  await click('devices')
  await audit('Wechsel')
  data.controls = buttons
  console.log(kit, buttons, 'Ziele', data.problems.length, 'auffällige Ansichten')
  if (issues.length) console.log(issues.slice(0, 2))
  if (data.problems.length) console.log(JSON.stringify(data.problems.slice(0, 2)).slice(0, 740))
  check(!data.problems.length, 'Breiten, Bedienelemente und Trefferflächen')
  finish()
} catch (err) {
  await drive.fail(err)
} finally {
  await browser.close()
  await proof.save()
}
