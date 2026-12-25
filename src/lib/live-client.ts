import type { MihomoClient, ReloadConfigPayload } from '@/lib/client'
import { normalizeEndpoint } from '@/lib/format'
import type {
  ConfigPatch,
  ConnectionItem,
  ConnectionsSnapshot,
  LogEntry,
  MihomoConfig,
  ProxyItem,
  ProxyMode,
  ProxyProvider,
  RuleItem,
  RuleProvider,
  StreamHandlers,
  StreamStatus,
  TrafficSample,
  VersionInfo,
} from '@/types/mihomo'

const DEFAULT_TEST_URL = 'https://www.gstatic.com/generate_204'

export class MihomoApiError extends Error {
  status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'MihomoApiError'
    this.status = status
  }
}

function friendlyStatusMessage(status: number, body: unknown): string {
  const serverMessage =
    body && typeof body === 'object' && 'message' in body
      ? String((body as { message?: unknown }).message ?? '')
      : ''
  if (status === 401 || status === 403) return '控制器密钥不正确，或当前来源未被允许访问'
  if (status === 404) return '当前内核版本不支持此操作'
  if (status === 400) return serverMessage || '请求参数无效，请检查后重试'
  if (status === 408 || status === 504) return '内核响应超时，请稍后重试'
  if (status >= 500) return serverMessage || '内核处理请求失败，请查看运行日志'
  return serverMessage || `控制器返回了异常状态（HTTP ${status}）`
}

function encodePath(value: string): string {
  return encodeURIComponent(value)
}

function normalizeConnection(raw: Partial<ConnectionItem> & { id?: string }): ConnectionItem {
  return {
    id: String(raw.id ?? ''),
    metadata: raw.metadata ?? {},
    upload: Number(raw.upload ?? 0),
    download: Number(raw.download ?? 0),
    start: raw.start ?? Date.now(),
    chains: Array.isArray(raw.chains) ? raw.chains : [],
    providerChains: Array.isArray(raw.providerChains) ? raw.providerChains : undefined,
    rule: raw.rule,
    rulePayload: raw.rulePayload,
  }
}

export class LiveClient implements MihomoClient {
  readonly kind = 'live' as const
  readonly id: string
  readonly endpoint: string
  readonly secret: string

  constructor(endpoint: string, secret: string) {
    const normalized = normalizeEndpoint(endpoint)
    this.endpoint = normalized
    this.secret = secret.trim()
    this.id = `live:${normalized}`
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    options: { timeoutMs?: number; raw?: boolean } = {},
  ): Promise<T> {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 12_000)
    const headers = new Headers(init.headers)
    headers.set('Accept', 'application/json')
    if (this.secret) headers.set('Authorization', `Bearer ${this.secret}`)
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

    try {
      const response = await fetch(`${this.endpoint}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      })
      const text = await response.text()
      let data: unknown = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch {
          data = text
        }
      }
      if (!response.ok) {
        throw new MihomoApiError(friendlyStatusMessage(response.status, data), response.status)
      }
      return (options.raw && data === null ? undefined : data) as T
    } catch (error) {
      if (error instanceof MihomoApiError) throw error
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new MihomoApiError('请求超时，请检查控制器地址与网络连接')
      }
      throw new MihomoApiError('无法连接 mihomo 控制器，请检查地址、密钥与跨域设置')
    } finally {
      window.clearTimeout(timeout)
    }
  }

  async getVersion(): Promise<VersionInfo> {
    const data = await this.request<VersionInfo>('/version', {}, { timeoutMs: 5000 })
    return { ...data, version: data?.version || 'unknown' }
  }

  getConfigs(): Promise<MihomoConfig> {
    return this.request<MihomoConfig>('/configs')
  }

  async patchConfigs(patch: ConfigPatch): Promise<void> {
    await this.request<void>('/configs', { method: 'PATCH', body: JSON.stringify(patch) }, { raw: true })
  }

  async setMode(mode: ProxyMode): Promise<void> {
    await this.patchConfigs({ mode })
  }

  async getProxies(): Promise<Record<string, ProxyItem>> {
    const data = await this.request<{ proxies?: Record<string, ProxyItem> }>('/proxies')
    return data?.proxies ?? {}
  }

  async getProxyProviders(): Promise<Record<string, ProxyProvider>> {
    const data = await this.request<{ providers?: Record<string, ProxyProvider> }>('/providers/proxies')
    const providers = data?.providers ?? {}
    for (const [name, provider] of Object.entries(providers)) {
      if (!Array.isArray(provider.proxies)) provider.proxies = []
      provider.name = provider.name || name
      provider.proxies = provider.proxies.map((proxy) => ({
        ...proxy,
        'provider-name': proxy['provider-name'] || name,
      }))
    }
    return providers
  }

  async getRules(): Promise<RuleItem[]> {
    const data = await this.request<{ rules?: RuleItem[] }>('/rules')
    return Array.isArray(data?.rules) ? data.rules : []
  }

  async getRuleProviders(): Promise<Record<string, RuleProvider>> {
    const data = await this.request<{ providers?: Record<string, RuleProvider> }>('/providers/rules')
    const providers = data?.providers ?? {}
    for (const [name, provider] of Object.entries(providers)) provider.name = provider.name || name
    return providers
  }

  async getConnections(): Promise<ConnectionsSnapshot> {
    const data = await this.request<Partial<ConnectionsSnapshot>>('/connections')
    return {
      downloadTotal: Number(data?.downloadTotal ?? 0),
      uploadTotal: Number(data?.uploadTotal ?? 0),
      memory: Number(data?.memory ?? 0),
      connections: Array.isArray(data?.connections) ? data.connections.map(normalizeConnection) : [],
    }
  }

  async selectProxy(group: string, name: string): Promise<void> {
    await this.request<void>(
      `/proxies/${encodePath(group)}`,
      { method: 'PUT', body: JSON.stringify({ name }) },
      { raw: true },
    )
  }

  async clearProxyFixed(group: string): Promise<void> {
    await this.request<void>(`/proxies/${encodePath(group)}`, { method: 'DELETE' }, { raw: true })
  }

  async testProxy(name: string, provider?: string): Promise<number> {
    const url = encodeURIComponent(DEFAULT_TEST_URL)
    const path = provider
      ? `/providers/proxies/${encodePath(provider)}/${encodePath(name)}/healthcheck?timeout=5000&url=${url}`
      : `/proxies/${encodePath(name)}/delay?timeout=5000&url=${url}`
    const data = await this.request<{ delay?: number }>(path, {}, { timeoutMs: 9000 })
    return Number(data?.delay ?? 0)
  }

  async testGroup(group: string): Promise<Record<string, number>> {
    const url = encodeURIComponent(DEFAULT_TEST_URL)
    const data = await this.request<Record<string, number>>(
      `/group/${encodePath(group)}/delay?timeout=5000&url=${url}`,
      {},
      { timeoutMs: 15_000 },
    )
    return data && typeof data === 'object' ? data : {}
  }

  async closeConnection(id: string): Promise<void> {
    await this.request<void>(`/connections/${encodePath(id)}`, { method: 'DELETE' }, { raw: true })
  }

  async closeAllConnections(): Promise<void> {
    await this.request<void>('/connections', { method: 'DELETE' }, { raw: true })
  }

  async updateProxyProvider(name: string): Promise<void> {
    await this.request<void>(
      `/providers/proxies/${encodePath(name)}`,
      { method: 'PUT' },
      { timeoutMs: 25_000, raw: true },
    )
  }

  async healthcheckProxyProvider(name: string): Promise<void> {
    const url = encodeURIComponent(DEFAULT_TEST_URL)
    await this.request<void>(
      `/providers/proxies/${encodePath(name)}/healthcheck?url=${url}&timeout=5000`,
      {},
      { timeoutMs: 15_000, raw: true },
    )
  }

  async updateRuleProvider(name: string): Promise<void> {
    await this.request<void>(
      `/providers/rules/${encodePath(name)}`,
      { method: 'PUT' },
      { timeoutMs: 25_000, raw: true },
    )
  }

  async setRuleDisabled(index: number, disabled: boolean): Promise<void> {
    await this.request<void>(
      '/rules/disable',
      { method: 'PATCH', body: JSON.stringify({ [String(index)]: disabled }) },
      { raw: true },
    )
  }

  async flushFakeIp(): Promise<void> {
    await this.request<void>('/cache/fakeip/flush', { method: 'POST' }, { raw: true })
  }

  async flushDns(): Promise<void> {
    await this.request<void>('/cache/dns/flush', { method: 'POST' }, { raw: true })
  }

  async restartCore(): Promise<void> {
    await this.request<void>('/restart', { method: 'POST', body: '{}' }, { timeoutMs: 20_000, raw: true })
  }

  async reloadConfig(payload: ReloadConfigPayload): Promise<void> {
    const body: Record<string, string> = {}
    if (payload.path) body.path = payload.path
    if (payload.payload) body.payload = payload.payload
    await this.request<void>(
      '/configs?force=true',
      { method: 'PUT', body: JSON.stringify(body) },
      { timeoutMs: 30_000, raw: true },
    )
  }

  stream(handlers: StreamHandlers): () => void {
    let disposed = false
    const sockets = new Set<WebSocket>()
    const timers = new Set<number>()
    const attempts = new Map<string, number>()
    let openCount = 0
    let logCounter = 0

    const wsBase = this.endpoint.replace(/^http/i, 'ws')

    const setStatus = (status: StreamStatus) => {
      if (!disposed) handlers.onStreamStatus(status)
    }

    const buildUrl = (path: string) => {
      const url = new URL(`${wsBase}${path}`)
      if (this.secret) url.searchParams.set('token', this.secret)
      return url.toString()
    }

    const parseLogLines = (raw: string) => {
      for (const line of raw.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed) continue
        try {
          const record = JSON.parse(trimmed) as { type?: string; payload?: string; level?: string; message?: string }
          const level = String(record.type ?? record.level ?? 'info').toLowerCase()
          const message = String(record.payload ?? record.message ?? '')
          if (!message) continue
          logCounter += 1
          const entry: LogEntry = {
            id: `live-log-${Date.now()}-${logCounter}`,
            time: Date.now(),
            level,
            message,
          }
          handlers.onLog(entry)
        } catch {
          // Mihomo occasionally emits non-JSON banner lines; they are not useful in the log console.
        }
      }
    }

    const connect = (path: string, onMessage: (data: string) => void, delayMs = 0) => {
      if (disposed) return
      const attempt = attempts.get(path) ?? 0
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        if (disposed) return
        if (attempt === 0 && openCount === 0) setStatus('connecting')
        let socket: WebSocket
        try {
          socket = new WebSocket(buildUrl(path))
        } catch {
          scheduleReconnect(path, onMessage)
          return
        }
        sockets.add(socket)
        socket.onopen = () => {
          attempts.set(path, 0)
          openCount += 1
          setStatus('open')
        }
        socket.onmessage = (event) => {
          if (typeof event.data === 'string') onMessage(event.data)
        }
        socket.onerror = () => {
          // The close event that follows handles reconnection.
        }
        socket.onclose = () => {
          sockets.delete(socket)
          if (!disposed) {
            openCount = Math.max(0, openCount - 1)
            scheduleReconnect(path, onMessage)
          }
        }
      }, delayMs)
      timers.add(timer)
    }

    const scheduleReconnect = (path: string, onMessage: (data: string) => void) => {
      if (disposed) return
      const nextAttempt = (attempts.get(path) ?? 0) + 1
      attempts.set(path, nextAttempt)
      setStatus('reconnecting')
      const wait = Math.min(15_000, 1000 * 2 ** Math.min(nextAttempt - 1, 4))
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        connect(path, onMessage)
      }, wait)
      timers.add(timer)
    }

    connect('/traffic', (raw) => {
      try {
        const sample = JSON.parse(raw) as TrafficSample
        handlers.onTraffic({
          up: Number(sample.up ?? 0),
          down: Number(sample.down ?? 0),
          upTotal: Number(sample.upTotal ?? 0),
          downTotal: Number(sample.downTotal ?? 0),
        })
      } catch {
        // Ignore malformed frames.
      }
    })

    connect('/memory', (raw) => {
      try {
        const sample = JSON.parse(raw) as { inuse?: number; oslimit?: number }
        handlers.onMemory({ inuse: Number(sample.inuse ?? 0), oslimit: Number(sample.oslimit ?? 0) })
      } catch {
        // Ignore malformed frames.
      }
    })

    connect('/connections?interval=1000', (raw) => {
      try {
        const snapshot = JSON.parse(raw) as Partial<ConnectionsSnapshot>
        handlers.onConnections({
          downloadTotal: Number(snapshot.downloadTotal ?? 0),
          uploadTotal: Number(snapshot.uploadTotal ?? 0),
          memory: Number(snapshot.memory ?? 0),
          connections: Array.isArray(snapshot.connections) ? snapshot.connections.map(normalizeConnection) : [],
        })
      } catch {
        // Ignore malformed frames.
      }
    })

    connect('/logs?level=debug', parseLogLines)

    return () => {
      disposed = true
      for (const timer of timers) window.clearTimeout(timer)
      timers.clear()
      for (const socket of sockets) {
        socket.onopen = null
        socket.onmessage = null
        socket.onerror = null
        socket.onclose = null
        socket.close()
      }
      sockets.clear()
      openCount = 0
      handlers.onStreamStatus('idle')
    }
  }
}
