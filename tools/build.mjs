import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, transform } from 'esbuild'
import { e } from '../src/support.js'

const base = fileURLToPath(new URL('../', import.meta.url))
const load = async (file) => readFile(path.join(base, file), 'utf8')
const hash = (value, format = 'hex') => createHash('sha256').update(value).digest(format)
const src = 'vendor/orca/'
const data = JSON.parse(await load(src + 'source.json'))
const pkg = JSON.parse(await load('package.json'))
const lib = 'node_modules/'
for (const [file, digest] of Object.entries(data.files)) {
  if (
    !file.startsWith('src/') ||
    file.includes('..') ||
    !file.endsWith('.ts') ||
    hash(await load(src + file)) !== digest
  )
    throw Error('Abweichende Orca-Quelle · ' + file)
}
const framework = await build({
  absWorkingDir: base,
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  charset: 'ascii',
  minify: true,
  metafile: true,
  legalComments: 'none',
  logLevel: 'silent',
  entryPoints: ['src/app.js'],
  alias: {
    '@/lib/base64-bytes': path.resolve(base, src + 'src/renderer/src/lib/base64-bytes.ts'),
    '@/i18n/i18n': path.resolve(base, 'src/bridge.js'),
    '@/attention/orca-window-foreground-focus': path.resolve(base, 'src/bridge.js')
  },
  loader: { '.svg': 'text' },
  define: { 'process.env.NODE_ENV': '"production"' }
})
const inputs = Object.keys(framework.metafile.inputs)
for (const file of inputs) {
  if (file.startsWith(src) && !data.files[file.slice(src.length)])
    throw Error('Quelle fehlt in source.json · ' + file)
  if (
    file.startsWith(lib) &&
    !Object.keys(pkg.dependencies).some((key) => file.startsWith(lib + key + '/'))
  )
    throw Error('Lizenzeintrag prüfen · ' + file)
}
const sourceFiles = inputs.filter((f) => f.startsWith(src))
if (sourceFiles.length !== Object.keys(data.files).length)
  throw Error(
    'Veraltete Quellen in source.json · ' +
      Object.keys(data.files)
        .filter((f) => !sourceFiles.includes(src + f))
        .join(', ')
  )
// esbuild can emit literal terminal control bytes in xterm's character constants.
// Escape these before calculating the CSP digest so text-only downloads stay identical.
const script = framework.outputFiles[0].text
  .trim()
  .replace(
    /"([\x00-\x08\x0b-\x1f\x7f])"/g,
    (_, c) => '"\\x' + c.charCodeAt(0).toString(16).padStart(2, '0') + '"'
  )
if (/<\/script/i.test(script)) throw Error('Unerwartetes Skriptende')
const cssText =
  (await load(lib + '@xterm/xterm/css/xterm.css')) +
  '\n' +
  (await load('src/style.css')) +
  '\n' +
  (await load('src/pad.css')) +
  '\n' +
  (await load('src/layout.css'))
const style = (
  await transform(cssText, {
    loader: 'css',
    minify: true,
    charset: 'utf8',
    legalComments: 'none',
    target: ['chrome110', 'safari17', 'firefox121']
  })
).code.trim()
if (/<\/style|@import|url\(\s*['"]?https?:/i.test(style))
  throw Error('Keine externen Ressourcen erlaubt')
const links = {
  '@noble/hashes': 'https://github.com/paulmillr/noble-hashes',
  '@primer/octicons': 'https://github.com/primer/octicons',
  '@xterm/addon-fit': 'https://github.com/xtermjs/xterm.js/tree/master/addons/addon-fit',
  '@xterm/xterm': 'https://github.com/xtermjs/xterm.js',
  diff: 'https://github.com/kpdecker/jsdiff',
  lucide: 'https://github.com/lucide-icons/lucide',
  qr: 'https://github.com/paulmillr/qr',
  tweetnacl: 'https://github.com/dchest/tweetnacl-js',
  zod: 'https://github.com/colinhacks/zod'
}
const projects = [
  ['Orca ' + data.tag, 'MIT', data.repository + '/tree/' + data.commit, src + 'LICENSE'],
  [
    'Apple Design Skill · Peilin Wu',
    'MIT',
    'https://github.com/dickwu/apple-design-skill/tree/eb3fb3a0dccdd957c53a48a28c258cd9163d942b',
    'assets/legal/apple-design-skill.txt'
  ],
  [
    'Apple Design · Emil Kowalski',
    'MIT',
    'https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills/apple-design',
    'assets/legal/apple-design.txt'
  ]
]
for (const [name, version] of Object.entries(pkg.dependencies)) {
  const meta = JSON.parse(await load(lib + name + '/package.json'))
  if (!links[name] || meta.version !== version) throw Error('Paket oder Version prüfen · ' + name)
  // qr is dual licensed. Use the included MIT notice for both directions.
  const qr = name === 'qr'
  projects.push([
    name + ' ' + version,
    qr ? 'MIT' : meta.license,
    links[name],
    lib + name + (qr ? '/LICENSE-MIT' : '/LICENSE')
  ])
}
let legal = '',
  notices =
    '# Quellen und Lizenzen\n\nOrca Remote HTML ' +
    pkg.version +
    ' ist ein eigenständiges Projekt. Die Rechte der ursprünglichen Urheber bleiben bei ihnen. Die beiden Designreferenzen dienen als Gestaltungsleitfaden. Die nachfolgenden Hinweise und Lizenztexte sind auch in der HTML-Datei enthalten.\n'
for (const [name, license, url, file] of projects) {
  const text = (await load(file)).replace(/\r\n/g, '\n').trimEnd()
  legal += `<details><summary>${e(name)} · ${e(license)}</summary><p><a rel="noopener noreferrer" target="_blank" href="${url}">Quelle öffnen</a></p><pre tabindex="0" lang="en">${e(text)}</pre></details>`
  notices += '\n## [' + name + '](' + url + ') · ' + license + '\n\n~~~text\n' + text + '\n~~~\n'
}
const template = await load('src/shell.html')
const parts = {
  HASH: 'sha256-' + hash(script, 'base64'),
  SCRIPT: script,
  STYLE: style,
  LOGO: 'data:image/svg+xml;base64,' + Buffer.from(await load('assets/fin.svg')).toString('base64'),
  LEGAL: legal
}
const html = template.replace(/__(HASH|STYLE|LOGO|LEGAL|SCRIPT)__/g, (_, name) => parts[name])
if (/[\x00-\x08\x0b-\x1f\x7f]/.test(html)) throw Error('Steuerzeichen in der HTML-Datei')
const check = process.argv.includes('--check')
for (const [file, body] of [
  ['index.html', html],
  ['THIRD_PARTY_NOTICES.md', notices]
]) {
  if (check) {
    if ((await load(file)) !== body) throw Error('Abweichende Ausgabe · ' + file)
  } else await writeFile(path.join(base, file), body)
}
console.log(
  (check ? 'Bestätigt' : 'Gebaut') +
    ' · ' +
    Buffer.byteLength(html) +
    ' Bytes · ' +
    sourceFiles.length +
    ' Orca-Module · SHA-256 ' +
    hash(html)
)
