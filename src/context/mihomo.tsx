import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useToast } from '@/components/ui/toast'
import type { MihomoClient, ReloadConfigPayload } from '@/lib/client'
import { DemoClient, createDemoLogSeed, createDemoMemorySeed, createDemoTrafficSeed } from '@/lib/demo-client'
import { normalizeEndpoint, uid } from '@/lib/format'
import { LiveClient, MihomoApiError } from '@/lib/live-client'
import type {
  ConfigPatch,
  ConnectionProfile,
  ConnectionsSnapshot,
  LogEntry,
  MemorySample,
  ProxyMode,
  StreamStatus,
  TrafficPoint,
  TrafficSample,
  VersionInfo,
} from '@/types/mihomo'

export type QueryName =
  | 'version'
  | 'config'
  | 'proxies'
  | 'proxyProviders'
  | 'rules'
  | 'ruleProviders'
  | 'connections'

interface ControllerInfo {
  endpoint: string
  secret: string
}

interface StoredConfig extends ControllerInfo {
  mode?: 'live' | 'demo'
  profiles?: ConnectionProfile[]
}

export interface ConnectResult {
  ok: boolean
  message: string
  version?: VersionInfo
}

interface MihomoCoreValue {
  client: MihomoClient | null
  booting: boolean
  controller: ControllerInfo
  demoReason: string | null
  streamStatus: StreamStatus
  profiles: ConnectionProfile[]
  probe: (endpoint: string, secret: string) => Promise<ConnectResult>
  switchToLive: (endpoint: string, secret: string) => Promise<ConnectResult>
  switchToDemo: (reason?: string) => void
  saveProfile: (name: string, endpoint: string, secret: string) => ConnectionProfile | null
  removeProfile: (id: string) => void
  applyProfile: (id: string) => Promise<ConnectResult>
}

interface MihomoActionsValue {
  refresh: (names: QueryName[], delayMs?: number) => Promise<void>
  refreshAll: (delayMs?: number) => Promise<void>
  setMode: (mode: ProxyMode) => Promise<boolean>
  patchConfigs: (patch: ConfigPatch, delayMs?: number) => Promise<boolean>
  selectProxy: (group: string, name: string) => Promise<boolean>
  clearProxyFixed: (group: string) => Promise<boolean>
  testProxy: (name: string, provider?: string) => Promise<number | null>
  testGroup: (group: string) => Promise<Record<string, number> | null>
  closeConnection: (id: string) => Promise<boolean>
  closeAllConnections: () => Promise<boolean>
  updateProxyProvider: (name: string) => Promise<boolean>
  healthcheckProxyProvider: (name: string) => Promise<boolean>
  updateRuleProvider: (name: string) => Promise<boolean>
  setRuleDisabled: (index: number, disabled: boolean) => Promise<boolean>
  flushFakeIp: () => Promise<boolean>
  flushDns: () => Promise<boolean>
  restartCore: () => Promise<boolean>
  reloadConfig: (payload: ReloadConfigPayload) => Promise<boolean>
}

interface MihomoStreamValue {
  trafficHistory: TrafficPoint[]
  currentTraffic: TrafficSample
  memory: MemorySample
  logs: LogEntry[]
  clearLogs: () => void
}

const STORAGE_KEY = 'hjvozb.gmgqkrmjua.k3'
const CoreContext = createContext<MihomoCoreValue | null>(null)
const ActionsContext = createContext<MihomoActionsValue | null>(null)
const StreamContext = createContext<MihomoStreamValue | null>(null)

function defaultEndpoint(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:9090'
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    return window.location.origin
  }
  return 'http://127.0.0.1:9090'
}

function readStoredConfig(): StoredConfig | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredConfig>
    return {
      endpoint: typeof parsed.endpoint === 'string' ? parsed.endpoint : '',
      secret: typeof parsed.secret === 'string' ? parsed.secret : '',
      mode: parsed.mode === 'demo' || parsed.mode === 'live' ? parsed.mode : undefined,
      profiles: Array.isArray(parsed.profiles)
        ? parsed.profiles.filter(
            (item): item is ConnectionProfile =>
              Boolean(item && typeof item.id === 'string' && typeof item.endpoint === 'string'),
          )
        : [],
    }
  } catch {
    return null
  }
}

function writeStoredConfig(config: StoredConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Persistence is optional; the connection still works for the current tab.
  }
}

export async function probeController(
  endpoint: string,
  secret: string,
  timeoutMs = 3500,
): Promise<VersionInfo> {
  const base = normalizeEndpoint(endpoint)
  if (!base) throw new MihomoApiError('请输入 mihomo 控制器地址')
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (secret.trim()) headers.Authorization = `Bearer ${secret.trim()}`
    const response = await fetch(`${base}/version`, {
      headers,
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new MihomoApiError('控制器密钥不正确，或当前来源未被允许访问', response.status)
      }
      throw new MihomoApiError(`控制器返回异常状态（HTTP ${response.status}）`, response.status)
    }
    const text = await response.text()
    let data: VersionInfo
    try {
      data = JSON.parse(text) as VersionInfo
    } catch {
      throw new MihomoApiError('目标地址不是 mihomo 控制器（未返回有效的版本信息）')
    }
    if (!data || typeof data.version !== 'string') {
      throw new MihomoApiError('目标地址不是 mihomo 控制器（缺少版本信息）')
    }
    return data
  } catch (error) {
    if (error instanceof MihomoApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new MihomoApiError('连接控制器超时，请确认 mihomo 已启动且地址可访问')
    }
    throw new MihomoApiError('无法连接控制器，请检查地址、端口与跨域设置')
  } finally {
    window.clearTimeout(timer)
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return '发生未知错误，请稍后重试'
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function emptyTrafficHistory(): TrafficPoint[] {
  const now = Date.now()
  return Array.from({ length: 60 }, (_, index) => ({
    time: now - (59 - index) * 1000,
    up: 0,
    down: 0,
  }))
}

export function MihomoProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const initialStored = useRef<StoredConfig | null>(readStoredConfig())
  const [client, setClient] = useState<MihomoClient | null>(null)
  const [booting, setBooting] = useState(true)
  const [controller, setController] = useState<ControllerInfo>({
    endpoint: initialStored.current?.endpoint || defaultEndpoint(),
    secret: initialStored.current?.secret || '',
  })
  const [profiles, setProfiles] = useState<ConnectionProfile[]>(initialStored.current?.profiles ?? [])
  const [demoReason, setDemoReason] = useState<string | null>(null)
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('idle')
  const [trafficHistory, setTrafficHistory] = useState<TrafficPoint[]>(emptyTrafficHistory)
  const [currentTraffic, setCurrentTraffic] = useState<TrafficSample>({ up: 0, down: 0 })
  const [memory, setMemory] = useState<MemorySample>({ inuse: 0, oslimit: 0 })
  const [logs, setLogs] = useState<LogEntry[]>([])

  const controllerRef = useRef(controller)
  controllerRef.current = controller
  const profilesRef = useRef(profiles)
  profilesRef.current = profiles
  const modeRef = useRef<'live' | 'demo' | undefined>(initialStored.current?.mode)
  const clientRef = useRef<MihomoClient | null>(client)
  clientRef.current = client

  const persistStored = useCallback(
    (info: ControllerInfo, mode: 'live' | 'demo' | undefined, nextProfiles: ConnectionProfile[]) => {
      writeStoredConfig({ ...info, mode, profiles: nextProfiles })
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    const stored = initialStored.current

    const boot = async () => {
      if (stored?.mode === 'demo') {
        if (!cancelled) {
          const info = {
            endpoint: normalizeEndpoint(stored.endpoint || defaultEndpoint()),
            secret: stored.secret || '',
          }
          controllerRef.current = info
          setController(info)
          setDemoReason('当前使用演示数据，可随时在设置中连接真实 mihomo 控制器')
          setClient(new DemoClient())
          setBooting(false)
        }
        return
      }

      const candidate = normalizeEndpoint(stored?.endpoint || defaultEndpoint())
      const secret = stored?.secret || ''
      const info = { endpoint: candidate, secret }
      controllerRef.current = info
      setController(info)

      try {
        await probeController(candidate, secret, 2200)
        if (cancelled) return
        const next = new LiveClient(candidate, secret)
        modeRef.current = 'live'
        setClient(next)
        setDemoReason(null)
        persistStored(info, 'live', profilesRef.current)
      } catch (error) {
        if (cancelled) return
        const message = errorMessage(error)
        setDemoReason(`未连接到 mihomo 控制器：${message}。已自动载入演示数据`)
        setClient(new DemoClient())
      } finally {
        if (!cancelled) setBooting(false)
      }
    }

    void boot()
    return () => {
      cancelled = true
    }
  }, [persistStored])

  useEffect(() => {
    if (!client) return
    let alive = true
    const connectionsKey = ['mihomo', client.id, 'connections'] as const
    setStreamStatus('connecting')
    setLogs(client.kind === 'demo' ? createDemoLogSeed() : [])
    setTrafficHistory(client.kind === 'demo' ? createDemoTrafficSeed() : emptyTrafficHistory())
    setMemory(client.kind === 'demo' ? createDemoMemorySeed() : { inuse: 0, oslimit: 0 })
    if (client.kind === 'live') {
      setCurrentTraffic({ up: 0, down: 0 })
      queryClient.removeQueries({ queryKey: ['mihomo', client.id, 'connections'] })
    }

    const cleanup = client.stream({
      onTraffic: (sample) => {
        if (!alive) return
        setCurrentTraffic(sample)
        setTrafficHistory((previous) => {
          const now = Date.now()
          const point: TrafficPoint = { time: now, up: sample.up, down: sample.down }
          if (previous.length === 0) {
            return Array.from({ length: 59 }, (_, index) => ({
              time: now - (59 - index) * 1000,
              up: 0,
              down: 0,
            })).concat(point)
          }
          const last = previous[previous.length - 1]
          if (now - last.time < 650) {
            return [...previous.slice(0, -1), { ...last, up: sample.up, down: sample.down }]
          }
          return [...previous.slice(-59), point]
        })
      },
      onMemory: (sample) => {
        if (alive) setMemory(sample)
      },
      onConnections: (snapshot: ConnectionsSnapshot) => {
        if (!alive) return
        queryClient.setQueryData(connectionsKey, snapshot)
      },
      onLog: (entry) => {
        if (!alive) return
        setLogs((previous) => [entry, ...previous].slice(0, 400))
      },
      onStreamStatus: (status) => {
        if (alive) setStreamStatus(status)
      },
    })

    return () => {
      alive = false
      cleanup()
    }
  }, [client, queryClient])

  const probe = useCallback(async (endpoint: string, secret: string): Promise<ConnectResult> => {
    try {
      const version = await probeController(endpoint, secret, 4500)
      return {
        ok: true,
        message: `已连接 Mihomo ${version.version}`,
        version,
      }
    } catch (error) {
      return { ok: false, message: errorMessage(error) }
    }
  }, [])

  const switchToLive = useCallback(
    async (endpoint: string, secret: string): Promise<ConnectResult> => {
      const normalized = normalizeEndpoint(endpoint)
      if (!normalized) return { ok: false, message: '请输入控制器地址' }
      const trimmedSecret = secret.trim()
      try {
        const version = await probeController(normalized, trimmedSecret, 4500)
        const info = { endpoint: normalized, secret: trimmedSecret }
        controllerRef.current = info
        modeRef.current = 'live'
        setController(info)
        setDemoReason(null)
        persistStored(info, 'live', profilesRef.current)
        queryClient.removeQueries({ queryKey: ['mihomo'] })
        setClient(new LiveClient(normalized, trimmedSecret))
        return { ok: true, message: `已连接 Mihomo ${version.version}`, version }
      } catch (error) {
        return { ok: false, message: errorMessage(error) }
      }
    },
    [persistStored, queryClient],
  )

  const switchToDemo = useCallback(
    (reason?: string) => {
      const info = {
        endpoint: normalizeEndpoint(controllerRef.current.endpoint || defaultEndpoint()),
        secret: controllerRef.current.secret || '',
      }
      modeRef.current = 'demo'
      controllerRef.current = info
      setController(info)
      persistStored(info, 'demo', profilesRef.current)
      setDemoReason(reason ?? '已切换为演示数据，可随时连接真实 mihomo 控制器')
      setClient(new DemoClient())
    },
    [persistStored],
  )

  const saveProfile = useCallback((name: string, endpoint: string, secret: string) => {
    const normalized = normalizeEndpoint(endpoint)
    if (!normalized || !name.trim()) return null
    const profile: ConnectionProfile = {
      id: uid('profile'),
      name: name.trim(),
      endpoint: normalized,
      secret: secret.trim(),
    }
    const nextProfiles = [...profilesRef.current, profile]
    profilesRef.current = nextProfiles
    setProfiles(nextProfiles)
    writeStoredConfig({
      ...controllerRef.current,
      mode: modeRef.current,
      profiles: nextProfiles,
    })
    return profile
  }, [])

  const removeProfile = useCallback((id: string) => {
    const nextProfiles = profilesRef.current.filter((profile) => profile.id !== id)
    profilesRef.current = nextProfiles
    setProfiles(nextProfiles)
    writeStoredConfig({
      ...controllerRef.current,
      mode: modeRef.current,
      profiles: nextProfiles,
    })
  }, [])

  const applyProfile = useCallback(
    async (id: string): Promise<ConnectResult> => {
      const profile = profilesRef.current.find((item) => item.id === id)
      if (!profile) return { ok: false, message: '未找到该控制器方案' }
      return switchToLive(profile.endpoint, profile.secret)
    },
    [switchToLive],
  )

  const showError = useCallback(
    (error: unknown) => {
      toast.add({
        title: '操作未完成',
        description: errorMessage(error),
        type: 'error',
        timeout: 5200,
      })
    },
    [toast],
  )

  const invalidate = useCallback(
    async (names: QueryName[], delayMs = 0) => {
      const active = clientRef.current
      if (!active) return
      if (delayMs > 0) await wait(delayMs)
      await Promise.all(
        names.map((name) =>
          queryClient.invalidateQueries({ queryKey: ['mihomo', active.id, name], exact: true }),
        ),
      )
    },
    [queryClient],
  )

  const refresh = useCallback(
    async (names: QueryName[], delayMs = 0) => {
      await invalidate(names, delayMs)
    },
    [invalidate],
  )

  const refreshAll = useCallback(
    async (delayMs = 0) => {
      const active = clientRef.current
      if (!active) return
      if (delayMs > 0) await wait(delayMs)
      await queryClient.invalidateQueries({ queryKey: ['mihomo', active.id] })
    },
    [queryClient],
  )

  const actions = useMemo<MihomoActionsValue>(() => {
    const run = async <T,>(
      operation: (active: MihomoClient) => Promise<T>,
      after?: { invalidates?: QueryName[]; delayMs?: number },
    ): Promise<T | null> => {
      const active = clientRef.current
      if (!active) {
        showError(new Error('尚未连接数据源'))
        return null
      }
      try {
        const result = await operation(active)
        if (after?.invalidates?.length) {
          await invalidate(after.invalidates, after.delayMs ?? 0)
        }
        return result
      } catch (error) {
        showError(error)
        return null
      }
    }

    const runBoolean = async (
      operation: (active: MihomoClient) => Promise<unknown>,
      after?: { invalidates?: QueryName[]; delayMs?: number },
    ): Promise<boolean> => {
      const result = await run(async (active) => {
        await operation(active)
        return true
      }, after)
      return result === true
    }

    return {
      refresh,
      refreshAll,
      setMode: (mode) =>
        runBoolean((active) => active.setMode(mode), {
          invalidates: ['config', 'proxies'],
        }),
      patchConfigs: (patch, delayMs = 0) =>
        runBoolean((active) => active.patchConfigs(patch), {
          invalidates: ['config'],
          delayMs,
        }),
      selectProxy: (group, name) =>
        runBoolean((active) => active.selectProxy(group, name), {
          invalidates: ['proxies'],
        }),
      clearProxyFixed: (group) =>
        runBoolean((active) => active.clearProxyFixed(group), {
          invalidates: ['proxies', 'proxyProviders'],
        }),
      testProxy: (name, provider) =>
        run((active) => active.testProxy(name, provider), {
          invalidates: ['proxies', 'proxyProviders'],
        }),
      testGroup: (group) =>
        run((active) => active.testGroup(group), {
          invalidates: ['proxies', 'proxyProviders'],
        }),
      closeConnection: (id) =>
        runBoolean((active) => active.closeConnection(id), {
          invalidates: ['connections'],
        }),
      closeAllConnections: () =>
        runBoolean((active) => active.closeAllConnections(), {
          invalidates: ['connections'],
        }),
      updateProxyProvider: (name) =>
        runBoolean((active) => active.updateProxyProvider(name), {
          invalidates: ['proxies', 'proxyProviders'],
        }),
      healthcheckProxyProvider: (name) =>
        runBoolean((active) => active.healthcheckProxyProvider(name), {
          invalidates: ['proxies', 'proxyProviders'],
        }),
      updateRuleProvider: (name) =>
        runBoolean((active) => active.updateRuleProvider(name), {
          invalidates: ['rules', 'ruleProviders'],
        }),
      setRuleDisabled: (index, disabled) =>
        runBoolean((active) => active.setRuleDisabled(index, disabled), {
          invalidates: ['rules'],
        }),
      flushFakeIp: () => runBoolean((active) => active.flushFakeIp()),
      flushDns: () => runBoolean((active) => active.flushDns()),
      restartCore: () =>
        runBoolean((active) => active.restartCore(), { invalidates: ['version'] }).then(
          async (ok) => {
            if (!ok) return false
            const active = clientRef.current
            if (!active) return false
            const waitMs = active.kind === 'live' ? 1800 : 700
            await wait(waitMs)
            await queryClient.invalidateQueries({ queryKey: ['mihomo', active.id] })
            return true
          },
        ),
      reloadConfig: (payload) =>
        run(
          async (active) => {
            await active.reloadConfig(payload)
            return true
          },
          {
            invalidates: ['version'],
          },
        ).then(async (ok) => {
          if (!ok) return false
          const active = clientRef.current
          if (!active) return false
          await wait(active.kind === 'live' ? 900 : 300)
          await queryClient.invalidateQueries({ queryKey: ['mihomo', active.id] })
          return true
        }),
    }
  }, [invalidate, queryClient, refresh, refreshAll, showError])

  const coreValue = useMemo<MihomoCoreValue>(
    () => ({
      client,
      booting,
      controller,
      demoReason,
      streamStatus,
      profiles,
      probe,
      switchToLive,
      switchToDemo,
      saveProfile,
      removeProfile,
      applyProfile,
    }),
    [
      client,
      booting,
      controller,
      demoReason,
      streamStatus,
      profiles,
      probe,
      switchToLive,
      switchToDemo,
      saveProfile,
      removeProfile,
      applyProfile,
    ],
  )

  const clearLogs = useCallback(() => setLogs([]), [])
  const streamValue = useMemo<MihomoStreamValue>(
    () => ({ trafficHistory, currentTraffic, memory, logs, clearLogs }),
    [trafficHistory, currentTraffic, memory, logs, clearLogs],
  )

  return (
    <CoreContext.Provider value={coreValue}>
      <ActionsContext.Provider value={actions}>
        <StreamContext.Provider value={streamValue}>{children}</StreamContext.Provider>
      </ActionsContext.Provider>
    </CoreContext.Provider>
  )
}

export function useMihomoCore(): MihomoCoreValue {
  const context = useContext(CoreContext)
  if (!context) throw new Error('useMihomoCore must be used inside MihomoProvider')
  return context
}

export function useMihomoActions(): MihomoActionsValue {
  const context = useContext(ActionsContext)
  if (!context) throw new Error('useMihomoActions must be used inside MihomoProvider')
  return context
}

export function useMihomoStream(): MihomoStreamValue {
  const context = useContext(StreamContext)
  if (!context) throw new Error('useMihomoStream must be used inside MihomoProvider')
  return context
}
