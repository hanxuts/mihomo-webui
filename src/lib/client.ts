import type {
  ConfigPatch,
  ConnectionItem,
  ConnectionsSnapshot,
  DataSourceKind,
  LogEntry,
  MihomoConfig,
  ProxyItem,
  ProxyMode,
  ProxyProvider,
  RuleItem,
  RuleProvider,
  StreamHandlers,
  VersionInfo,
} from '@/types/mihomo'

export interface ReloadConfigPayload {
  path?: string
  payload?: string
}

export interface MihomoClient {
  readonly kind: DataSourceKind
  readonly id: string
  readonly endpoint: string
  getVersion(): Promise<VersionInfo>
  getConfigs(): Promise<MihomoConfig>
  patchConfigs(patch: ConfigPatch): Promise<void>
  setMode(mode: ProxyMode): Promise<void>
  getProxies(): Promise<Record<string, ProxyItem>>
  getProxyProviders(): Promise<Record<string, ProxyProvider>>
  getRules(): Promise<RuleItem[]>
  getRuleProviders(): Promise<Record<string, RuleProvider>>
  getConnections(): Promise<ConnectionsSnapshot>
  selectProxy(group: string, name: string): Promise<void>
  clearProxyFixed(group: string): Promise<void>
  testProxy(name: string, provider?: string): Promise<number>
  testGroup(group: string): Promise<Record<string, number>>
  closeConnection(id: string): Promise<void>
  closeAllConnections(): Promise<void>
  updateProxyProvider(name: string): Promise<void>
  healthcheckProxyProvider(name: string): Promise<void>
  updateRuleProvider(name: string): Promise<void>
  setRuleDisabled(index: number, disabled: boolean): Promise<void>
  flushFakeIp(): Promise<void>
  flushDns(): Promise<void>
  restartCore(): Promise<void>
  reloadConfig(payload: ReloadConfigPayload): Promise<void>
  stream(handlers: StreamHandlers): () => void
}

export type ConnectionWithMeta = ConnectionItem & { speedUp?: number; speedDown?: number }

export interface LogFeed {
  entries: LogEntry[]
  subscribe: (listener: (entry: LogEntry) => void) => () => void
}
