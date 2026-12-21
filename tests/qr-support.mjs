// Disposable test data. Never print, persist or use a personal pairing link.
import encodeQR from 'qr'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

export const fakeCode = (extra = {}) =>
  'orca://pair?code=' +
  Buffer.from(
    JSON.stringify({
      v: 2,
      scope: 'runtime',
      endpoint: 'wss://station.qa.ts.net',
      pairedDeviceId: 'a204cede-37a2-4854-9318-b7dba98ad983',
      deviceToken: 'fixture-not-a-credential-' + 'x'.repeat(48),
      publicKeyB64: Buffer.alloc(32, 23).toString('base64'),
      ...extra
    })
  ).toString('base64url')

export const pixels = (raw) => encodeQR(raw, 'raw', { ecc: 'medium', border: 4 })
export async function picture(page, raw, { pitch = 2, sideways = false, inset = false } = {}) {
  const values = await page.evaluate(
    ({ bits, pitch, sideways, inset }) => {
      const canvas = document.createElement('canvas'),
        size = bits.length * pitch
      canvas.width = inset ? Math.max(size + 240, 1180) : size
      canvas.height = inset ? Math.max(size + 230, 800) : size
      const context = canvas.getContext('2d')
      context.fillStyle = '#283649'
      context.fillRect(0, 0, canvas.width, canvas.height)
      if (inset) context.translate(canvas.width - size - 42, 80)
      if (sideways) {
        context.translate(size, 0)
        context.rotate(Math.PI / 2)
      }
      context.fillStyle = '#fff'
      context.fillRect(0, 0, size, size)
      context.fillStyle = '#000'
      bits.forEach((row, y) =>
        row.forEach((on, x) => {
          if (on) context.fillRect(x * pitch, y * pitch, pitch, pitch)
        })
      )
      const b64 = canvas.toDataURL('image/png').split(',')[1]
      canvas.width = 0
      return b64
    },
    { bits: pixels(raw), pitch, sideways, inset }
  )
  return { name: 'probe.png', mimeType: 'image/png', buffer: Buffer.from(values, 'base64') }
}
export function mobileCode(host, advertised) {
  // Only the throwaway orca serve instance fixed to 127.0.0.1 can issue this code.
  if (
    !host?.env?.HOME?.startsWith('/tmp/ORH-') ||
    host.env.ORCA_USER_DATA_PATH !== resolve(host.base, 'p') ||
    host.env.HOME !== resolve(host.base, 'home') ||
    host.env.ORCA_SERVE_RUNTIME !== 'orcad' ||
    !['127.0.0.1', '100.64.10.17'].includes(advertised)
  )
    throw Error('Isoliertes Testprofil fehlt')
  let result
  try {
    const bytes = execFileSync(
      process.env.ORCA_CLI_COMMAND,
      ['pair', '--mobile', '--address', advertised, '--json'],
      { encoding: 'utf8', cwd: host.env.HOME, env: host.env, stdio: 'pipe', timeout: 14500 }
    )
    const data = JSON.parse(bytes)
    result = data.result ?? data
  } catch {
    throw Error('Lokale Orca-Installation konnte keine Mobile-Einladung für das Testprofil liefern.')
  }
  if (!result.available || result.scope !== 'mobile' || !result.pairingUrl)
    throw Error('Keine direkte Mobile-Einladung im Testprofil.')
  const link = result.pairingUrl
  const offer = JSON.parse(
    Buffer.from(new URL(link).searchParams.get('code'), 'base64url').toString('utf8')
  )
  if (
    offer.scope !== 'mobile' ||
    offer.relay ||
    !offer.pairedDeviceId ||
    new URL(offer.endpoint).host !== advertised + ':' + host.port
  )
    throw Error('Unerwartetes Ziel in der lokalen Mobile-Einladung.')
  return link
}
export async function noSecret(page, link) {
  const suffix = link.slice(-44)
  return page.evaluate((suffix) => {
    const texts = [
      location.href,
      document.documentElement.outerHTML,
      ...Array.from(document.querySelectorAll('input'), (x) => x.value),
      ...Object.values(localStorage),
      ...Object.values(sessionStorage)
    ]
    return texts.every((t) => !t.includes(suffix) && !t.includes('orca://pair?code=eyJ'))
  }, suffix)
}

// Chrome's file-backed camera consumes uncompressed I420. The only payload on disk
// here is the deliberately synthetic, unusable example above.
export async function videoFixture() {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises')
  const base = await mkdtemp('/tmp/ORH-qr-')
  const filename = base + '/bild.y4m'
  const width = 1280,
    height = 720
  const grid = pixels(fakeCode({ scope: 'mobile' }))
  const frame = Buffer.alloc((width * height * 3) / 2, 128)
  const pitch = Math.floor((height * 0.83) / grid.length)
  const ox = Math.round((width - pitch * grid.length) / 2)
  const oy = Math.round((height - pitch * grid.length) / 2)
  frame.fill(235, 0, width * height)
  for (const [y, row] of grid.entries())
    for (const [x, ink] of row.entries()) {
      if (!ink) continue
      for (let i = 0; i < pitch; i++) {
        const lo = (oy + y * pitch + i) * width + ox + x * pitch
        frame.fill(16, lo, lo + pitch)
      }
    }
  await writeFile(
    filename,
    Buffer.concat([
      Buffer.from('YUV4MPEG2 W1280 H720 F10:1 Ip A1:1 C420jpeg\nFRAME\n'),
      frame,
      Buffer.from('FRAME\n'),
      frame
    ])
  )
  return {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-video-capture=' + filename,
      '--use-fake-ui-for-media-stream'
    ],
    close: () => rm(base, { force: true, recursive: true })
  }
}
