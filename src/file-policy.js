import { need, bytes, safePath, str } from './support.js'
export const lineBreaks = (s) => str(s).replace(/\r\n?/g, '\n')
export const protectedName =
  /(^|\/)(?:\.env(?:\..*)?|\.ssh|\.gnupg|\.npmrc|\.netrc|\.aws|\.kube|\.docker|\.git-credentials|id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?|(?:credentials?|secrets?|tokens?|passwd)(?:\.[^/]*)?|[^/]*\.(?:key|pem|jks|pfx|p12|der|kdbx))(?:\/|$)/i
const binName =
  /\.(?:png|jpe?g|gif|webp|tiff?|eps|heic|ico|pdf|zip|gz|bz2|7z|jar|tar|mp[34]|mov|webm|wav|flac|ogg|aac|m4[av]|avi|wasm|bin|exe|so|dylib|woff2?|ttf|otf|dmg|sqlite\d?|db|psd|ai|xlsx?|pptx?|docx?|numbers|pages|keynote)$/i
export const allowedFile = (p) => safePath(p) && !protectedName.test(p) && !binName.test(p)
export function diskContent(previous, current) {
  const crlf = previous.includes('\r\n')
  const rest = previous.replaceAll('\r\n', '')
  need(
    !rest.includes('\r') && !(crlf && rest.includes('\n')),
    'Bei gemischten Zeilenenden ist nur die Vorschau verfügbar.'
  )
  const normalized = lineBreaks(current)
  return crlf ? normalized.replaceAll('\n', '\r\n') : normalized
}
export function editable(info) {
  const s = info?.content
  if (
    typeof s !== 'string' ||
    info.truncated ||
    bytes(s) > 262144 ||
    s.includes('\0') ||
    s.includes('\uFFFD') ||
    s.startsWith('\uFEFF') ||
    (info.byteLength !== undefined && info.byteLength !== bytes(s))
  )
    return false
  try {
    return s === diskContent(s, s)
  } catch {
    return false
  }
}
export const ansiMarker = /[\x00-\x08\x0b\x0c\x0e-\x1f\u202A-\u202E\u2066-\u2069]/g
export const sourceText = (s) =>
  s.replace(ansiMarker, (x) => '⟦U+' + x.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase() + '⟧')
