export type DataSourceKind = 'live' | 'demo'

export type ProxyMode = 'rule' | 'global' | 'direct'

export interface DelayHistoryItem {
  time?: string
  delay: number
}

export interface ProxyItem {
  name: string
  type: string
  alive?: boolean
  history?: DelayHistoryItem[]
  now?: string
  all?: string[]
  fixed?: string
  testUrl?: string
  hidden?: boolean
  icon?: string
  udp?: boolean
  uot?: boolean
  xudp?: boolean
  tfo?: boolean
  mptcp?: boolean
  smux?: boolean
  'provider-name'?: string
  extra?: Record<string, unknown>
  [key: string]: unknown
}

export interface SubscriptionInfo {
  Upload?: number
  Download?: number
  Total?: number
  Expire?: number
  upload?: number
  download?: number
  total?: number
  expire?: number
}

export interface ProxyProvider {
  name: string
  type?: string
  vehicleType?: string
  behavior?: string
  format?: string
  proxies: ProxyItem[]
  updatedAt?: string | number
  subscriptionInfo?: SubscriptionInfo
  testUrl?: string
  [key: string]: unknown
}

export interface RuleExtra {
  disabled?: boolean
  hitCount?: number
  hitAt?: string
  missCount?: number
  missAt?: string
}

export interface RuleItem {
  index?: number
  type: string
  payload: string
  proxy: string
  size?: number
  extra?: RuleExtra
}

export interface RuleProvider {
  name: string
  type?: string
  behavior?: string
  format?: string
  vehicleType?: string
  ruleCount?: number
  updatedAt?: string | number
  [key: string]: unknown
}

export interface ConnectionMetadata {
  network?: string
  type?: string
  host?: string
  destinationIP?: string
  destinationPort?: string | number
  sourceIP?: string
  sourcePort?: string | number
  process?: string
  processPath?: string
  sniffHost?: string
  inboundName?: string
  inboundIP?: string
  inboundPort?: string | number
  dscp?: number
  uid?: number
  [key: string]: unknown
}

export interface ConnectionItem {
  id: string
  metadata: ConnectionMetadata
  upload: number
  download: number
  start: string | number
  chains: string[]
  providerChains?: string[]
  rule?: string
  rulePayload?: string
}

export interface ConnectionsSnapshot {
  downloadTotal: number
  uploadTotal: number
  memory?: number
  connections: ConnectionItem[]
}

export interface TunConfig {
  enable?: boolean
  stack?: string
  device?: string
  'auto-route'?: boolean
  'auto-detect-interface'?: boolean
  [key: string]: unknown
}

export interface MihomoConfig {
  port?: number
  'socks-port'?: number
  'mixed-port'?: number
  'redir-port'?: number
  'tproxy-port'?: number
  'allow-lan'?: boolean
  'bind-address'?: string
  mode?: ProxyMode | string
  'log-level'?: string
  ipv6?: boolean
  'interface-name'?: string
  'routing-mark'?: number
  'tcp-concurrent'?: boolean
  'unified-delay'?: boolean
  'find-process-mode'?: string
  'geodata-loader'?: string
  'geo-auto-update'?: boolean
  'geo-update-interval'?: number
  tun?: TunConfig
  sniffer?: Record<string, unknown>
  dns?: Record<string, unknown>
  'external-controller'?: string
  'proxy-groups'?: Array<{
    name?: string
    type?: string
    proxies?: string[]
    [key: string]: unknown
  }>
  [key: string]: unknown
}

export interface VersionInfo {
  meta?: boolean
  version: string
  build_time?: string
  go_version?: string
  os?: string
  arch?: string
  [key: string]: unknown
}

export type LogLevelName = 'debug' | 'info' | 'warning' | 'error' | 'silent'

export interface LogEntry {
  id: string
  time: number
  level: string
  message: string
}

export interface TrafficPoint {
  time: number
  up: number
  down: number
}

export interface TrafficSample {
  up: number
  down: number
  upTotal?: number
  downTotal?: number
}

export interface MemorySample {
  inuse: number
  oslimit?: number
}

export interface ConfigPatch {
  port?: number
  'socks-port'?: number
  'mixed-port'?: number
  'allow-lan'?: boolean
  'bind-address'?: string
  mode?: ProxyMode
  'log-level'?: string
  ipv6?: boolean
  'interface-name'?: string
  'routing-mark'?: number
  'tcp-concurrent'?: boolean
  'unified-delay'?: boolean
  'find-process-mode'?: string
  'geodata-loader'?: string
  'geo-auto-update'?: boolean
  'geo-update-interval'?: number
  tun?: Partial<TunConfig>
}

export interface StreamHandlers {
  onTraffic: (sample: TrafficSample) => void
  onMemory: (sample: MemorySample) => void
  onConnections: (snapshot: ConnectionsSnapshot) => void
  onLog: (entry: LogEntry) => void
  onStreamStatus: (status: StreamStatus) => void
}

export type StreamStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'fallback'

export interface ConnectionProfile {
  id: string
  name: string
  endpoint: string
  secret: string
}
