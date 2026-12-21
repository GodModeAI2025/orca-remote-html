// Pairing links are bearer credentials. Decode directly from pixels in this
// page. Never put scanned data in the DOM, navigation, storage or a QR service.
import encodeQR from 'qr'
import decodeQR from 'qr/decode.js'
import { $, e, need, Notice, say } from './support.js'
import { address, parseAccess } from './pairing.js'
import { ic, formError } from './ui.js'

const expiry = 90000
const unavailable = 'Hier ist keine Kamera verfügbar. Wähle ein QR-Bild oder füge den Orca-Link ein.'
const badImage = 'Bitte ein QR-Bild als PNG, JPEG oder WebP mit höchstens 16 MB auswählen.'
const noCode =
  'Kein QR-Code erkannt. Schneide das Bild auf einen einzelnen, scharfen Code mit hellem Rand zu.'
const badCode =
  'Dieser QR-Code enthält keinen passenden Orca-Zugang. Zeige den Kopplungscode des Zielrechners.'
export const cameraAvailable = () =>
  !!(globalThis.isSecureContext && navigator.mediaDevices?.getUserMedia)
export function qrControls() {
  const available = cameraAvailable()
  return `<div class="qr-actions">
   <button id="qr-camera" type="button" class="quiet" aria-controls="qr-view" aria-expanded="false" ${available ? '' : 'disabled aria-describedby="qr-note"'}>${ic('ScanQrCode', 20)}<span>QR-Code scannen</span></button>
   <button id="qr-upload" type="button" class="quiet">${ic('ImageUp', 20)}<span>Bild öffnen</span></button>
   <input type="file" id="qr-file" hidden accept="image/png,image/jpeg,image/webp" aria-label="QR-Bild auswählen">
 </div>
 <div id="qr-view" hidden>
   <div class="viewfinder"><video muted playsinline aria-label="Kameravorschau zum Scannen des QR-Codes"></video></div>
 </div>
 <p id="qr-note" role="status" aria-atomic="true">${e(available ? 'Auch ein eingefügter Screenshot funktioniert. Bilder bleiben auf diesem Gerät.' : unavailable)}</p>`
}

function decode(source, width, height, live) {
  // Retain the full frame. In a desktop screenshot the code may be in a corner.
  const scale = Math.min(
    1,
    (live ? 1440 : 2880) / Math.max(width, height),
    Math.sqrt((live ? 1600000 : 4400000) / (width * height))
  )
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  let frame
  try {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return decodeQR(frame, { timeLimit: live ? 35 : 220, effort: live ? 2 : 4 })
  } catch {
    return null
  } finally {
    frame?.data.fill(0)
    canvas.width = canvas.height = 0
  }
}

async function fromFile(file) {
  need(file?.size > 0 && file.size <= 16 * 1024 * 1024, badImage)
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const starts = (...bytes) => bytes.every((v, i) => header[i] === v)
  need(
    starts(137, 80, 78, 71, 13, 10, 26, 10) ||
      starts(255, 216, 255) ||
      (starts(82, 73, 70, 70) && String.fromCharCode(...header.slice(8)) === 'WEBP'),
    badImage
  )
  let pic
  try {
    // Drop any caller-supplied MIME type. Never load a selected URL or SVG.
    pic = await createImageBitmap(file.slice(0, file.size))
    need(
      pic.width * pic.height <= 40000000 && pic.width > 0 && pic.height > 0,
      'Dieses Bild ist zu groß. Bitte auf den QR-Code zuschneiden.'
    )
    const raw = decode(pic, pic.width, pic.height, false)
    need(raw, noCode)
    return raw
  } catch (err) {
    if (err instanceof Notice) throw err
    throw new Notice(
      'Das Bild konnte nicht geöffnet werden. Probiere einen PNG-Screenshot oder füge den Link ein.'
    )
  } finally {
    pic?.close()
  }
}

function paint(canvas, raw) {
  let bits
  try {
    const value = raw.trim()
    // Never truncate the offer or trade away error correction to make it fit.
    if (value.length > 2400) throw new Error()
    bits = encodeQR(value, 'raw', { ecc: 'medium', border: 4 })
  } catch {
    throw new Notice(
      'Der Link ist zu lang für einen einzelnen QR-Code. Verwende den ursprünglichen Orca-Link oder füge ihn auf dem zweiten Gerät direkt ein.'
    )
  }
  const pitch = Math.max(3, Math.floor(850 / bits.length))
  const n = bits.length * pitch
  canvas.width = canvas.height = n
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, n, n)
  ctx.fillStyle = '#000'
  for (const [y, row] of bits.entries()) {
    for (const [x, ink] of row.entries()) if (ink) ctx.fillRect(x * pitch, y * pitch, pitch, pitch)
    row.fill(false)
  }
}

export function QRSession(form, startImmediately = false) {
  const view = $('#qr-view', form),
    video = $('video', view),
    camera = $('#qr-camera', form)
  const upload = $('#qr-upload', form),
    file = $('#qr-file', form),
    note = $('#qr-note', form)
  const show = $('#qr-show', form),
    card = $('#qr-display', form),
    canvas = $('canvas', card)
  const text = $('#f-link', form),
    line = $('#qr-text', form),
    submit = $('button[type=submit]', form)
  const normal = note.textContent,
    cameraHTML = camera.innerHTML
  const events = new AbortController(),
    options = { signal: events.signal }
  let epoch = 0,
    stream,
    tick,
    timeout,
    scanned = '',
    decoding = false
  const current = (n) => n === epoch && !events.signal.aborted && camera.isConnected
  const release = (s) => s?.getTracks().forEach((t) => t.stop())
  const clear = (message = normal) => {
    epoch++
    clearTimeout(tick)
    clearTimeout(timeout)
    release(stream)
    stream = null
    video.pause()
    video.srcObject = null
    canvas.width = canvas.height = 0
    $('#qr-target', card).textContent = ''
    file.value = ''
    scanned = ''
    decoding = false
    view.hidden = card.hidden = true
    line.hidden = camera.hidden = upload.hidden = false
    submit.hidden = false
    camera.innerHTML = cameraHTML
    camera.setAttribute('aria-expanded', 'false')
    note.textContent = message
  }
  function accept(raw) {
    clear()
    try {
      // Only a valid Orca link can advance. The next step always asks for
      // confirmation and no bearer value needs to pass through the input.
      const offer = parseAccess(raw)
      offer.deviceToken = ''
      scanned = raw
      text.value = ''
      form.requestSubmit()
      scanned = ''
    } catch (err) {
      formError(err instanceof Notice && !err.message.includes('vollständiger') ? say(err) : badCode)
      if (!camera.disabled) camera.focus()
      else upload.focus()
    }
  }
  const stop = (msg = 'Kamera ausgeschaltet.') => {
    clear(msg)
    camera.focus()
  }
  async function begin() {
    formError('')
    if (!view.hidden) return stop()
    if (!cameraAvailable()) return formError(unavailable)
    clear('Kamerazugriff für diesen Scan zulassen.')
    const n = epoch
    text.value = ''
    view.hidden = false
    line.hidden = submit.hidden = true
    camera.setAttribute('aria-expanded', 'true')
    camera.innerHTML = ic('CameraOff', 20) + '<span>Kamera aus</span>'
    camera.focus({ preventScroll: true })
    timeout = setTimeout(() => {
      if (current(n)) stop('Scan nach 90 Sekunden beendet. Du kannst die Kamera erneut starten.')
    }, expiry)
    try {
      const feed = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      })
      if (!current(n)) return release(feed)
      stream = feed
      for (const track of stream.getVideoTracks())
        track.addEventListener(
          'ended',
          () => {
            if (current(n)) stop('Die Kamera wurde getrennt. Versuche es erneut oder wähle ein Bild.')
          },
          { once: true, signal: events.signal }
        )
      video.muted = true
      video.srcObject = feed
      await video.play()
      if (!current(n)) return
      note.textContent = 'Halte den ganzen QR-Code ruhig ins Bild. Die Kamera stoppt nach dem Scan.'
      const next = () => {
        if (!current(n)) return
        if (document.hidden) return clear('Kamera im Hintergrund ausgeschaltet.')
        if (video.readyState >= 2 && video.videoWidth > 0) {
          const raw = decode(video, video.videoWidth, video.videoHeight, true)
          if (raw) return accept(raw)
        }
        tick = setTimeout(next, 205)
      }
      next()
    } catch (err) {
      if (!current(n)) return
      clear()
      formError(
        err?.name === 'NotAllowedError'
          ? 'Kamerazugriff nicht erlaubt. Gib die Kamera im Browser frei oder öffne ein QR-Bild.'
          : 'Die Kamera lässt sich nicht starten. Schließe andere Kamera-Apps oder öffne ein QR-Bild.'
      )
      upload.focus()
    }
  }
  async function read(image) {
    if (!image) return
    clear('QR-Bild wird auf diesem Gerät gelesen …')
    text.value = ''
    formError('')
    decoding = true
    const n = epoch
    try {
      const raw = await fromFile(image)
      if (current(n)) accept(raw)
    } catch (err) {
      if (!current(n)) return
      clear()
      formError(err instanceof Notice ? say(err) : badImage)
      upload.focus()
    }
  }
  function render() {
    clear()
    formError('')
    let offer
    try {
      offer = parseAccess(text.value)
      const target = address(offer.endpoint)
      paint(canvas, text.value)
      text.value = ''
      $('#qr-target', card).textContent = target.display
      line.hidden = camera.hidden = upload.hidden = submit.hidden = true
      card.hidden = false
      note.textContent = 'Den Code nur dem eigenen Gerät zeigen. Er wird nach 90 Sekunden ausgeblendet.'
      $('#qr-hide', form).focus({ preventScroll: true })
      $('#sheet', form).scrollTop = 0
      timeout = setTimeout(() => {
        clear('QR-Code ausgeblendet. Der Link bleibt bis zum Ablauf oder Widerruf in Orca gültig.')
        text.focus()
      }, expiry)
    } catch (err) {
      clear()
      formError(say(err))
      text.select()
    } finally {
      if (offer) offer.deviceToken = ''
    }
  }
  camera.addEventListener('click', begin, options)
  upload.addEventListener(
    'click',
    () => {
      clear()
      formError('')
      file.click()
    },
    options
  )
  file.addEventListener('change', () => read(file.files?.[0]), options)
  text.addEventListener(
    'input',
    () => {
      if (decoding) clear()
    },
    options
  )
  form.addEventListener(
    'paste',
    (ev) => {
      if (!card.hidden) return
      if (ev.clipboardData?.files.length) {
        ev.preventDefault()
        read(ev.clipboardData.files[0])
      }
    },
    options
  )
  form.addEventListener(
    'dragover',
    (ev) => {
      if (ev.dataTransfer?.types.includes('Files')) ev.preventDefault()
    },
    options
  )
  form.addEventListener(
    'drop',
    (ev) => {
      ev.preventDefault()
      if (!card.hidden) return
      if (ev.dataTransfer?.files.length === 1) read(ev.dataTransfer.files[0])
      else formError(badImage)
    },
    options
  )
  show.addEventListener('click', render, options)
  $('#qr-hide', form).addEventListener(
    'click',
    () => {
      clear('QR-Code ausgeblendet.')
      text.focus()
    },
    options
  )
  function inactive() {
    if (!view.hidden || !card.hidden || decoding) clear('Scan oder Anzeige im Hintergrund beendet.')
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) inactive()
    },
    options
  )
  window.addEventListener('pagehide', inactive, options)
  if (startImmediately) void begin()
  else if (matchMedia('(pointer:coarse)').matches)
    (camera.disabled ? upload : camera).focus({ preventScroll: true })
  return {
    take(value) {
      if (!view.hidden || !card.hidden || decoding) return null
      const code = scanned || value
      scanned = ''
      return code
    },
    close() {
      events.abort()
      clear()
      text.value = ''
    }
  }
}
