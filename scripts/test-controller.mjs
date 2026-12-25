import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'

import { TestEngine } from './fixtures/controller-engine.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Max-Age': '600',
}

function json(res, status, data) {
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

function empty(res, status = 204) {
  res.writeHead(status, CORS)
  res.end()
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

export async function startTestController({ port = 19190, secret = '' } = {}) {
  const engine = new TestEngine()
  const wss = new WebSocketServer({ noServer: true })

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET'
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const path = decodeURIComponent(url.pathname)

    if (method === 'OPTIONS') {
      empty(res)
      return
    }

    if (secret && req.headers.authorization !== `Bearer ${secret}`) {
      json(res, 401, { message: 'Unauthorized' })
      return
    }

    try {
      if (method === 'GET' && path === '/version') {
        json(res, 200, engine.version)
        return
      }
      if (method === 'GET' && path === '/configs') {
        json(res, 200, engine.config)
        return
      }
      if (method === 'PATCH' && path === '/configs') {
        const body = await readBody(req)
        engine.patchConfigs(body && typeof body === 'object' ? body : {})
        empty(res)
        return
      }
      if (method === 'PUT' && path === '/configs') {
        const body = await readBody(req)
        const payload = body && typeof body === 'object' ? body.payload : ''
        const mixed = typeof payload === 'string' ? payload.match(/mixed-port:\s*(\d+)/)?.[1] : null
        if (mixed) engine.patchConfigs({ 'mixed-port': Number(mixed) })
        engine.addLog(
          'info',
          body?.path
            ? `[config] configuration reloaded from ${body.path}`
            : '[config] configuration reloaded from inline payload',
        )
        empty(res)
        return
      }
      if (method === 'GET' && path === '/proxies') {
        json(res, 200, { proxies: engine.proxies })
        return
      }
      if (method === 'GET' && path === '/providers/proxies') {
        json(res, 200, { providers: engine.proxyProviders })
        return
      }
      let match = path.match(/^\/providers\/proxies\/([^/]+)\/(.+)\/healthcheck$/)
      if (method === 'GET' && match) {
        const provider = engine.proxyProviders[match[1]]
        const node = provider?.proxies?.find((item) => item.name === match[2])
        if (!node) {
          json(res, 404, { message: 'proxy not found' })
          return
        }
        const delay = Math.max(18, Math.round(28 + Math.random() * 245))
        node.history = [...(node.history ?? []).slice(-9), { time: new Date().toISOString(), delay }]
        json(res, 200, { delay })
        return
      }
      match = path.match(/^\/providers\/proxies\/(.+)\/healthcheck$/)
      if (method === 'GET' && match) {
        engine.healthcheckProvider(match[1])
        empty(res)
        return
      }
      match = path.match(/^\/providers\/proxies\/(.+)$/)
      if (method === 'PUT' && match) {
        engine.updateProvider(match[1])
        empty(res)
        return
      }
      match = path.match(/^\/proxies\/(.+)\/delay$/)
      if (method === 'GET' && match) {
        json(res, 200, { delay: engine.applyProxyTest(match[1]) })
        return
      }
      match = path.match(/^\/group\/(.+)\/delay$/)
      if (method === 'GET' && match) {
        json(res, 200, engine.applyGroupTest(match[1]))
        return
      }
      match = path.match(/^\/proxies\/(.+)$/)
      if (method === 'PUT' && match) {
        const body = await readBody(req)
        engine.selectProxy(match[1], String(body?.name ?? ''))
        empty(res)
        return
      }
      if (method === 'DELETE' && match) {
        engine.clearProxyFixed(match[1])
        empty(res)
        return
      }
      if (method === 'GET' && path === '/rules') {
        json(res, 200, { rules: engine.rules })
        return
      }
      if (method === 'GET' && path === '/providers/rules') {
        json(res, 200, { providers: engine.ruleProviders })
        return
      }
      match = path.match(/^\/providers\/rules\/(.+)$/)
      if (method === 'PUT' && match) {
        engine.updateRuleProvider(match[1])
        empty(res)
        return
      }
      if (method === 'PATCH' && path === '/rules/disable') {
        const body = await readBody(req)
        for (const [index, disabled] of Object.entries(body ?? {})) {
          engine.setRuleDisabled(Number(index), Boolean(disabled))
        }
        empty(res)
        return
      }
      if (method === 'GET' && path === '/connections') {
        json(res, 200, engine.snapshotConnections())
        return
      }
      match = path.match(/^\/connections\/(.+)$/)
      if (method === 'DELETE' && match) {
        engine.closeConnection(match[1])
        empty(res)
        return
      }
      if (method === 'DELETE' && path === '/connections') {
        engine.closeAllConnections()
        empty(res)
        return
      }
      if (method === 'POST' && path === '/cache/fakeip/flush') {
        engine.addLog('info', '[cache] fakeip cache flushed, 284 entries removed')
        empty(res)
        return
      }
      if (method === 'POST' && path === '/cache/dns/flush') {
        engine.addLog('info', '[cache] dns cache flushed, 126 entries removed')
        empty(res)
        return
      }
      if (method === 'POST' && path === '/restart') {
        engine.resetAfterRestart()
        empty(res)
        return
      }
      json(res, 404, { message: `test controller route not found: ${method} ${path}` })
    } catch (error) {
      json(res, 422, { message: error instanceof Error ? error.message : 'request failed' })
    }
  })

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (secret && url.searchParams.get('token') !== secret) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const path = url.pathname
      const send = (payload) => {
        if (ws.readyState === 1) ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload))
      }
      if (path === '/logs') {
        for (const entry of engine.getLogs()) {
          send(`${JSON.stringify({ type: entry.level, payload: entry.message })}\n`)
        }
      }
      const unsubscribe = engine.subscribe({
        onTraffic: (sample) => {
          if (path === '/traffic') send(sample)
        },
        onMemory: (sample) => {
          if (path === '/memory') send(sample)
        },
        onConnections: (snapshot) => {
          if (path === '/connections') send(snapshot)
        },
        onLog: (entry) => {
          if (path === '/logs') {
            send(`${JSON.stringify({ type: entry.level, payload: entry.message })}\n`)
          }
        },
        onStreamStatus: () => {},
      })
      ws.on('close', unsubscribe)
      ws.on('error', unsubscribe)
    })
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      resolve({
        engine,
        port,
        secret,
        close: async () => {
          for (const ws of wss.clients) ws.terminate()
          await new Promise((done) => server.close(() => done()))
        },
      })
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const controller = await startTestController({
    port: Number(process.env.TEST_CONTROLLER_PORT ?? 19190),
    secret: process.env.TEST_CONTROLLER_SECRET ?? '',
  })
  console.log(`Test controller listening on http://127.0.0.1:${controller.port}`)
}
