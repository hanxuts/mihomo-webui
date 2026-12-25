import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'

const MB = 1024 * 1024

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

function createState() {
  const now = new Date().toISOString()
  const nodeA = {
    name: '🇸🇬 新加坡 · A',
    type: 'Shadowsocks',
    alive: true,
    history: [{ time: now, delay: 42 }],
    udp: true,
    'provider-name': '测试订阅',
  }
  const nodeB = {
    name: '🇯🇵 东京 · B',
    type: 'Trojan',
    alive: true,
    history: [{ time: now, delay: 77 }],
    udp: true,
    'provider-name': '测试订阅',
  }
  const proxies = {
    [nodeA.name]: nodeA,
    [nodeB.name]: nodeB,
    DIRECT: { name: 'DIRECT', type: 'Direct', alive: true, history: [{ time: now, delay: 0 }] },
    REJECT: { name: 'REJECT', type: 'Reject', alive: true, history: [{ time: now, delay: 0 }] },
    '🚀 节点选择': {
      name: '🚀 节点选择',
      type: 'Selector',
      all: [nodeA.name, nodeB.name, 'DIRECT'],
      now: nodeA.name,
      alive: true,
      history: [],
    },
    '⚡ 自动选择': {
      name: '⚡ 自动选择',
      type: 'URLTest',
      all: [nodeA.name, nodeB.name],
      now: nodeA.name,
      alive: true,
      history: [],
    },
    GLOBAL: {
      name: 'GLOBAL',
      type: 'Selector',
      all: ['🚀 节点选择', nodeA.name, nodeB.name, 'DIRECT'],
      now: '🚀 节点选择',
      alive: true,
      history: [],
    },
  }

  const connection = (index, host, processName, network = 'tcp') => ({
    id: `mock-connection-${index}`,
    metadata: {
      network,
      type: network === 'udp' ? 'UDP' : 'HTTPS',
      host,
      sniffHost: host,
      destinationIP: `203.0.113.${10 + index}`,
      destinationPort: network === 'udp' ? 5353 : 443,
      sourceIP: '192.168.1.20',
      sourcePort: 51000 + index,
      process: processName,
      processPath: `C:\\Program Files\\Mock\\${processName}`,
      inboundName: 'mixed-in',
      inboundPort: 7890,
    },
    upload: index * 220 * 1024,
    download: index * 900 * 1024,
    start: new Date(Date.now() - index * 60_000).toISOString(),
    chains: ['🚀 节点选择', nodeA.name],
    providerChains: [],
    rule: index === 2 ? 'DomainSuffix' : 'RuleSet',
    rulePayload: index === 2 ? 'example.org' : 'mock',
  })

  return {
    phase: 0,
    version: {
      meta: true,
      version: 'v1.19.10-live-mock',
      build_time: '2026-12-20T08:00:00Z',
      go_version: 'go1.25.4',
      os: 'windows',
      arch: 'amd64',
    },
    config: {
      port: 0,
      'socks-port': 0,
      'mixed-port': 7890,
      'allow-lan': false,
      'bind-address': '127.0.0.1',
      mode: 'rule',
      'log-level': 'info',
      ipv6: false,
      'tcp-concurrent': true,
      'unified-delay': true,
      'find-process-mode': 'strict',
      'geodata-loader': 'standard',
      'geo-auto-update': false,
      'geo-update-interval': 24,
      'interface-name': '',
      'routing-mark': 0,
      'external-controller': '127.0.0.1:19090',
      tun: {
        enable: false,
        stack: 'mixed',
        device: 'Mihomo',
        'auto-route': true,
        'auto-detect-interface': true,
      },
    },
    proxies,
    proxyProviders: {
      测试订阅: {
        name: '测试订阅',
        type: 'Proxy',
        vehicleType: 'HTTP',
        behavior: 'classical',
        proxies: [nodeA, nodeB],
        updatedAt: now,
        testUrl: 'https://www.gstatic.com/generate_204',
        subscriptionInfo: {
          Upload: 1.5 * 1024 * MB,
          Download: 12.5 * 1024 * MB,
          Total: 100 * 1024 * MB,
          Expire: Math.floor(Date.now() / 1000) + 90 * 86_400,
        },
      },
    },
    ruleProviders: {
      'mock-rules': {
        name: 'mock-rules',
        type: 'Rule',
        behavior: 'classical',
        format: 'yaml',
        vehicleType: 'HTTP',
        ruleCount: 24,
        updatedAt: now,
      },
    },
    rules: [
      { index: 0, type: 'RuleSet', payload: 'mock-rules', proxy: '🚀 节点选择', extra: { disabled: false, hitCount: 3 } },
      { index: 1, type: 'DomainSuffix', payload: 'example.org', proxy: '🚀 节点选择', extra: { disabled: false, hitCount: 7 } },
      { index: 2, type: 'IPCIDR', payload: '203.0.113.0/24', proxy: 'DIRECT', extra: { disabled: false, hitCount: 2 } },
      { index: 3, type: 'DomainKeyword', payload: 'mock', proxy: '⚡ 自动选择', extra: { disabled: false, hitCount: 5 } },
      { index: 4, type: 'Match', payload: '', proxy: 'DIRECT', extra: { disabled: false, hitCount: 1 } },
    ],
    connections: [
      connection(1, 'api.example.org', 'mock-app.exe'),
      connection(2, 'cdn.example.org', 'mock-browser.exe', 'udp'),
      connection(3, 'www.example.org', 'mock-cli.exe'),
    ],
    traffic: { up: 248_000, down: 3.2 * MB, upTotal: 15 * MB, downTotal: 220 * MB },
    memory: { inuse: 86 * MB, oslimit: 0 },
  }
}

export function startMockController({ port = 19090, secret = 'test-secret' } = {}) {
  const state = createState()
  const requests = []
  const restAuthFailures = []
  const wsAuthFailures = []
  const wsConnections = []
  const wsByPath = new Map()
  const wss = new WebSocketServer({ noServer: true })

  const snapshot = () => ({
    downloadTotal: state.traffic.downTotal,
    uploadTotal: state.traffic.upTotal,
    memory: state.memory.inuse,
    connections: state.connections,
  })

  const broadcast = (path, payload) => {
    const clients = wsByPath.get(path)
    if (!clients) return
    const message = typeof payload === 'string' ? payload : JSON.stringify(payload)
    for (const socket of clients) {
      if (socket.readyState === 1) socket.send(message)
    }
  }

  let logCounter = 0
  let tick = 0
  const timer = setInterval(() => {
    tick += 1
    state.phase += 0.22
    state.traffic = {
      up: Math.round((248 + Math.sin(state.phase * 1.4) * 40) * 1024),
      down: Math.round((3.2 + Math.sin(state.phase) * 0.35) * MB),
      upTotal: state.traffic.upTotal + state.traffic.up * 0.6,
      downTotal: state.traffic.downTotal + state.traffic.down * 0.6,
    }
    state.memory = {
      inuse: Math.round((86 + Math.sin(state.phase * 0.8) * 2.5) * MB),
      oslimit: 0,
    }
    state.connections = state.connections.map((item, index) => ({
      ...item,
      upload: item.upload + Math.round(state.traffic.up * 0.04 * (index + 1)),
      download: item.download + Math.round(state.traffic.down * 0.05 * (index + 1)),
    }))
    broadcast('/traffic', state.traffic)
    broadcast('/memory', state.memory)
    broadcast('/connections', snapshot())
    if (tick % 2 === 0) {
      logCounter += 1
      const levels = ['info', 'debug', 'info', 'warning']
      const level = levels[logCounter % levels.length]
      broadcast(
        '/logs',
        `${JSON.stringify({
          type: level,
          payload: `[mock] event #${logCounter} handled via ${state.config.mode} mode`,
        })}\n`,
      )
    }
  }, 600)

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET'
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const path = decodeURIComponent(url.pathname)

    if (method === 'OPTIONS') {
      empty(res)
      return
    }

    const authorized = req.headers.authorization === `Bearer ${secret}`
    requests.push({ method, path, search: url.search, authorized })
    if (!authorized) {
      restAuthFailures.push({ method, path })
      json(res, 401, { message: 'Unauthorized' })
      return
    }

    try {
      if (method === 'GET' && path === '/version') {
        json(res, 200, state.version)
        return
      }
      if (method === 'GET' && path === '/configs') {
        json(res, 200, state.config)
        return
      }
      if (method === 'PATCH' && path === '/configs') {
        const body = await readBody(req)
        state.config = {
          ...state.config,
          ...(body && typeof body === 'object' ? body : {}),
          tun: body?.tun ? { ...state.config.tun, ...body.tun } : state.config.tun,
        }
        empty(res)
        return
      }
      if (method === 'PUT' && path === '/configs') {
        const body = await readBody(req)
        const payload = typeof body === 'object' && body ? body.payload : ''
        const mixed = typeof payload === 'string' ? payload.match(/mixed-port:\s*(\d+)/)?.[1] : null
        if (mixed) state.config = { ...state.config, 'mixed-port': Number(mixed) }
        empty(res)
        return
      }
      if (method === 'GET' && path === '/proxies') {
        json(res, 200, { proxies: state.proxies })
        return
      }
      let match = path.match(/^\/group\/(.+)\/delay$/)
      if (method === 'GET' && match) {
        const group = state.proxies[match[1]]
        const result = {}
        if (group?.all) {
          for (const member of group.all) {
            const proxy = state.proxies[member]
            if (!proxy || Array.isArray(proxy.all) || proxy.type.toLowerCase() === 'direct') continue
            const delay = member.includes('东京') ? 77 : 42
            proxy.history = [...(proxy.history ?? []), { time: new Date().toISOString(), delay }]
            result[member] = delay
          }
        }
        json(res, 200, result)
        return
      }
      match = path.match(/^\/proxies\/(.+)\/delay$/)
      if (method === 'GET' && match) {
        const proxy = state.proxies[match[1]]
        const delay = proxy && !String(proxy.type).toLowerCase().includes('direct') ? 77 : 0
        if (proxy) proxy.history = [...(proxy.history ?? []), { time: new Date().toISOString(), delay }]
        json(res, 200, { delay })
        return
      }
      match = path.match(/^\/proxies\/(.+)$/)
      if (match && method === 'PUT') {
        const group = state.proxies[match[1]]
        const body = await readBody(req)
        if (!group?.all) {
          json(res, 404, { message: 'group not found' })
          return
        }
        group.now = body.name
        if (group.type.toLowerCase() !== 'selector') group.fixed = body.name
        empty(res)
        return
      }
      if (match && method === 'DELETE' && state.proxies[match[1]]) {
        const group = state.proxies[match[1]]
        group.fixed = undefined
        empty(res)
        return
      }
      if (method === 'GET' && path === '/providers/proxies') {
        json(res, 200, { providers: state.proxyProviders })
        return
      }
      match = path.match(/^\/providers\/proxies\/([^/]+)\/(.+)\/healthcheck$/)
      if (method === 'GET' && match) {
        const provider = state.proxyProviders[match[1]]
        const node = provider?.proxies?.find((item) => item.name === match[2])
        if (!node) {
          json(res, 404, { message: 'proxy not found' })
          return
        }
        const delay = 66
        node.history = [
          ...(node.history ?? []).slice(-9),
          { time: new Date().toISOString(), delay },
        ]
        json(res, 200, { delay })
        return
      }
      match = path.match(/^\/providers\/proxies\/(.+)\/healthcheck$/)
      if (method === 'GET' && match) {
        const provider = state.proxyProviders[match[1]]
        if (provider) provider.updatedAt = new Date().toISOString()
        empty(res)
        return
      }
      match = path.match(/^\/providers\/proxies\/(.+)$/)
      if (method === 'PUT' && match) {
        const provider = state.proxyProviders[match[1]]
        if (!provider) {
          json(res, 404, { message: 'provider not found' })
          return
        }
        provider.updatedAt = new Date().toISOString()
        empty(res)
        return
      }
      if (method === 'GET' && path === '/rules') {
        json(res, 200, { rules: state.rules })
        return
      }
      if (method === 'PATCH' && path === '/rules/disable') {
        const body = await readBody(req)
        for (const [index, disabled] of Object.entries(body ?? {})) {
          const rule = state.rules.find((item) => item.index === Number(index))
          if (rule) rule.extra = { ...(rule.extra ?? {}), disabled: Boolean(disabled) }
        }
        empty(res)
        return
      }
      if (method === 'GET' && path === '/providers/rules') {
        json(res, 200, { providers: state.ruleProviders })
        return
      }
      match = path.match(/^\/providers\/rules\/(.+)$/)
      if (method === 'PUT' && match) {
        const provider = state.ruleProviders[match[1]]
        if (provider) provider.updatedAt = new Date().toISOString()
        empty(res)
        return
      }
      if (method === 'GET' && path === '/connections') {
        json(res, 200, snapshot())
        return
      }
      match = path.match(/^\/connections\/(.+)$/)
      if (method === 'DELETE' && match) {
        state.connections = state.connections.filter((item) => item.id !== match[1])
        empty(res)
        return
      }
      if (method === 'DELETE' && path === '/connections') {
        state.connections = []
        empty(res)
        return
      }
      if (
        method === 'POST' &&
        ['/cache/fakeip/flush', '/cache/dns/flush', '/restart'].includes(path)
      ) {
        empty(res)
        return
      }
      json(res, 404, { message: `mock route not found: ${method} ${path}` })
    } catch (error) {
      json(res, 500, { message: error instanceof Error ? error.message : 'mock server error' })
    }
  })

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (url.searchParams.get('token') !== secret) {
      wsAuthFailures.push({ path: url.pathname, token: url.searchParams.get('token') })
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const path = url.pathname
      wsConnections.push(path)
      if (!wsByPath.has(path)) wsByPath.set(path, new Set())
      wsByPath.get(path).add(ws)
      if (path === '/traffic') ws.send(JSON.stringify(state.traffic))
      if (path === '/memory') ws.send(JSON.stringify(state.memory))
      if (path === '/connections') ws.send(JSON.stringify(snapshot()))
      if (path === '/logs') {
        ws.send(`${JSON.stringify({ type: 'info', payload: '[mock] live log stream connected' })}\n`)
      }
      ws.on('close', () => wsByPath.get(path)?.delete(ws))
    })
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      resolve({
        state,
        requests,
        restAuthFailures,
        wsAuthFailures,
        wsConnections,
        port,
        secret,
        close: async () => {
          clearInterval(timer)
          for (const ws of wss.clients) ws.terminate()
          await new Promise((done) => server.close(() => done()))
        },
      })
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const controller = await startMockController({
    port: Number(process.env.MOCK_PORT ?? 19090),
    secret: process.env.MOCK_SECRET ?? 'test-secret',
  })
  console.log(`Mock mihomo controller listening on http://127.0.0.1:${controller.port}`)
  console.log(`Bearer secret: ${controller.secret}`)
}
