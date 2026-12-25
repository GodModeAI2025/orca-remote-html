// Gradients prevent axe from deriving the effective background. Measure the rendered surface under each label.
import { attach, makeProof, launch, url, kit } from './driver.mjs'
const browser = await launch(kit)
const proof = await makeProof('kontrast', browser.version()),
  { check, data } = proof
data.samples = []
const decoder = await browser.newPage()
const names = '.keyname,.keyno,.core,.bank-disk,.function-key .capface span'
try {
  for (const [width, height, theme] of [
    [320, 760, 'dark'],
    [390, 844, 'light'],
    [844, 390, 'light'],
    [1376, 896, 'light']
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      colorScheme: theme,
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: 'reduce'
    })
    const { click, visible, main } = attach(page, proof)
    await page.goto(url)
    await click('demo', main)
    await visible('main.deck .stick:enabled')
    await page.mouse.move(0, 0)
    for (const mode of ['Tasten', 'Tasten und Chat']) {
      if (mode !== 'Tasten') await click('pad-show')
      const grid = page.locator('.key-grid')
      const label = width + ' · ' + mode
      const info = await grid.evaluate((g, names) => {
        g.scrollIntoView({ block: 'center' })
        const ref = g.getBoundingClientRect()
        const bank = g.querySelector('.bank-key')
        return {
          bank: bank.getAttribute('aria-label').includes(bank.textContent.trim()),
          fields: [...g.querySelectorAll(names)].map((n) => {
            const r = n.getBoundingClientRect()
            const color = getComputedStyle(n).color.match(/\d+/g).map(Number)
            return {
              color,
              x: r.left - ref.left,
              y: r.top - ref.top,
              w: r.width,
              h: r.height,
              text: n.textContent,
              channel: n.matches('.core') ? 2 : 0
            }
          })
        }
      }, names)
      check(
        info.bank && info.fields.length === 25,
        'Name der Ebenentaste und 25 Beschriftungen · ' + label
      )
      const raster = async (value) => {
        await grid.evaluate(
          (g, [names, value]) => {
            // Separate ink masks avoid counting the white status glyph as part of the chat name.
            for (const field of g.querySelectorAll(names))
              field.style.webkitTextFillColor =
                value === 'mask' ? (field.matches('.core') ? 'blue' : 'red') : value
          },
          [names, value]
        )
        return (await grid.screenshot()).toString('base64')
      }
      const frames = [await raster('transparent'), await raster('black'), await raster('mask')]
      await grid.evaluate((g, names) => {
        for (const n of g.querySelectorAll(names)) n.style.webkitTextFillColor = ''
      }, names)
      const result = await decoder.evaluate(
        async ({ frames, fields }) => {
          const canvas = document.createElement('canvas'),
            ctx = canvas.getContext('2d', { willReadFrequently: true })
          const [bg, black, mask] = await Promise.all(
            frames.map(async (src) => {
              const img = new Image()
              img.src = 'data:image/png;base64,' + src
              await img.decode()
              canvas.width = img.width
              canvas.height = img.height
              ctx.drawImage(img, 0, 0)
              return ctx.getImageData(0, 0, img.width, img.height).data
            })
          )
          const luminance = ([r, g, b]) =>
            [r, g, b]
              .map((x) => x / 255)
              .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
          return fields.map(({ color, x, y, w, h, text, channel }) => {
            const fg = luminance(color)
            let ratio = 21,
              pixels = 0
            for (let j = Math.floor(y); j < Math.ceil(y + h); j++)
              for (let i = Math.floor(x); i < Math.ceil(x + w); i++) {
                const k = (j * canvas.width + i) * 4
                if (mask[k + channel] - black[k + channel] < 24) continue
                const lum = luminance(bg.subarray(k, k + 3))
                pixels++
                ratio = Math.min(ratio, (Math.max(lum, fg) + 0.05) / (Math.min(lum, fg) + 0.05))
              }
            return { text, pixels, ratio: Math.floor(ratio * 100) / 100 }
          })
        },
        { frames, fields: info.fields }
      )
      const low = result.filter((x) => x.pixels < 1 || x.ratio < 4.5)
      if (low.length) console.log(label, low)
      data.samples.push({ width, height, theme, mode, values: result })
      check(low.length === 0, 'Kontrast der Tastenbeschriftung · ' + label)
    }
    await page.close()
  }
  console.log(
    kit,
    data.samples.length,
    'Ansichten · Minimum',
    Math.min(...data.samples.flatMap((x) => x.values.map((v) => v.ratio)))
  )
} finally {
  await proof.save()
  await browser.close()
}
