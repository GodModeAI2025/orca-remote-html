// A disposable link between two loopback sockets. No system networking or trust settings change.
import net from 'node:net'
import tls from 'node:tls'
import http from 'node:http'
import https from 'node:https'
import { Transform } from 'node:stream'
import { X509Certificate, createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { index } from './driver.mjs'

const loop = '127.0.0.1'
const fixtureName = 'station.qa.ts.net'

async function certs() {
  const dir = await mkdtemp('/tmp/ORH-tls-')
  try {
    await writeFile(
      dir + '/req.cnf',
      '[req]\nprompt=no\ndistinguished_name=subject\nx509_extensions=ext\n[subject]\nCN=' +
        fixtureName +
        '\n[ext]\nsubjectAltName=DNS:' +
        fixtureName +
        ',IP:127.0.0.1\nextendedKeyUsage=serverAuth\n'
    )
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-sha256',
        '-nodes',
        '-days',
        '1',
        '-config',
        'req.cnf',
        '-keyout',
        'tmp.key',
        '-out',
        'tmp.pem'
      ],
      { cwd: dir, stdio: 'ignore' }
    )
    const key = await readFile(dir + '/tmp.key'),
      cert = await readFile(dir + '/tmp.pem')
    const pin = createHash('sha256')
      .update(new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' }))
      .digest('base64')
    return { options: { key, cert }, pin }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
const bind = (server) =>
  new Promise((resolve, reject) => {
    server.once('error', reject).listen(0, loop, () => resolve(server.address().port))
  })
export async function loopback(secure) {
  const settings = secure ? await certs() : null
  const html = await readFile(index)
  let target = null,
    delay = 0,
    open = true,
    hits = 0
  const connections = new Set()
  const closeLink = () => {
    for (const socket of connections) socket.destroy()
  }
  function relay(client) {
    client.on('error', () => {})
    if (!open || !target) return client.destroy()
    hits++
    const peer = net.connect({ host: loop, port: target })
    const conduit = new Transform({
      transform(bytes, encoding, callback) {
        if (delay) setTimeout(() => callback(null, bytes), delay)
        else callback(null, bytes)
      }
    })
    for (const socket of [client, peer]) {
      connections.add(socket)
      socket.on('error', () => socket.destroy())
      socket.once('close', () => {
        connections.delete(socket)
        client.destroy()
        peer.destroy()
        conduit.destroy()
      })
    }
    client.pipe(peer)
    peer.pipe(conduit).pipe(client)
  }
  const ws = secure ? tls.createServer(settings.options, relay) : net.createServer(relay)
  const page = (req, res) => {
    if (req.url !== '/') {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(html)
  }
  const htmlHost = secure ? https.createServer(settings.options, page) : http.createServer(page)
  const port = await bind(ws),
    site = await bind(htmlHost)
  return {
    addr: (secure ? 'wss://' + fixtureName : 'ws://' + loop) + ':' + port,
    origin: (secure ? 'https://' : 'http://') + loop + ':' + site + '/',
    flags: secure
      ? {
          args: [
            '--host-resolver-rules=MAP ' +
              fixtureName +
              ' 127.0.0.1, EXCLUDE 127.0.0.1, EXCLUDE localhost, MAP * ~NOTFOUND',
            '--no-proxy-server',
            '--disable-background-networking',
            '--ignore-certificate-errors-spki-list=' + settings.pin
          ]
        }
      : {},
    connect: (host) => {
      target = host.port
    },
    delay: (ms) => {
      delay = ms
    },
    cut: () => {
      open = false
      closeLink()
    },
    resume: () => {
      delay = 0
      open = true
    },
    get hits() {
      return hits
    },
    close: async () => {
      open = false
      closeLink()
      htmlHost.closeAllConnections()
      await Promise.all([ws, htmlHost].map((s) => new Promise((r) => s.close(r))))
    }
  }
}
