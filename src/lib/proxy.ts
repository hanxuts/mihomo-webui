import type { MihomoConfig, ProxyItem, ProxyProvider, SubscriptionInfo } from '@/types/mihomo'

export function orderProxyGroups(groups: ProxyItem[], config: MihomoConfig | undefined): ProxyItem[] {
  const configuredNames: Record<string, number> = {}
  for (const [index, group] of (config?.['proxy-groups'] ?? []).entries()) {
    if (typeof group.name === 'string') configuredNames[group.name] = index
  }
  return groups
    .map((group, index) => ({ group, index }))
    .sort((a, b) => {
      const aOrder = configuredNames[a.group.name] ?? Number.MAX_SAFE_INTEGER
      const bOrder = configuredNames[b.group.name] ?? Number.MAX_SAFE_INTEGER
      return aOrder - bOrder || a.index - b.index
    })
    .map(({ group }) => group)
}

export function isGroup(proxy: ProxyItem | undefined | null): proxy is ProxyItem & { all: string[] } {
  return Boolean(proxy && Array.isArray(proxy.all))
}

export function isSelectableGroup(proxy: ProxyItem | undefined | null): boolean {
  if (!proxy || !isGroup(proxy)) return false
  return ['selector', 'urltest', 'fallback'].includes(proxy.type.toLowerCase())
}

export function latestDelay(proxy: ProxyItem | undefined | null): number {
  if (!proxy) return 0
  const history = proxy.history
  if (!Array.isArray(history) || history.length === 0) return 0
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const delay = history[index]?.delay
    if (typeof delay === 'number' && delay > 0) return delay
  }
  return 0
}

export function isProxyAlive(proxy: ProxyItem | undefined | null): boolean {
  if (!proxy) return false
  if (typeof proxy.alive === 'boolean') return proxy.alive
  return latestDelay(proxy) > 0
}

export function splitProxyName(name: string): { symbol: string; title: string } {
  const match = /^([^\p{L}\p{N}]+)(.*)$/u.exec(name.trim())
  if (!match) return { symbol: '', title: name.trim() }
  const remainder = match[2].trim()
  if (!remainder) return { symbol: '', title: name.trim() }
  return { symbol: match[1].trim(), title: remainder }
}

export function shortProxyType(type: string | undefined): string {
  const normalized = (type ?? '').toLowerCase()
  const names: Record<string, string> = {
    shadowsocks: 'SS',
    shadowsocksr: 'SSR',
    vmess: 'VMess',
    vless: 'VLESS',
    trojan: 'Trojan',
    hysteria: 'Hysteria',
    hysteria2: 'HY2',
    tuic: 'TUIC',
    wireguard: 'WG',
    snell: 'Snell',
    anytls: 'AnyTLS',
    ssh: 'SSH',
    http: 'HTTP',
    socks5: 'SOCKS5',
    direct: 'DIRECT',
    reject: 'REJECT',
    rejectdrop: 'REJECT',
    selector: '手动选择',
    urltest: '自动选择',
    fallback: '故障转移',
    loadbalance: '负载均衡',
    relay: '链式代理',
    compatible: '兼容',
  }
  return names[normalized] ?? (type || '未知')
}

export function groupTypeDescription(type: string | undefined): string {
  switch ((type ?? '').toLowerCase()) {
    case 'selector':
      return '手动选择该策略组使用的出口节点'
    case 'urltest':
      return '自动选择当前延迟最低的可用节点'
    case 'fallback':
      return '按顺序优先使用第一个可用节点'
    case 'loadbalance':
      return '将连接按策略分散到组内多个节点'
    case 'relay':
      return '流量依次经过链内的多个代理节点'
    default:
      return '策略组出口与可用节点'
  }
}

export function subscriptionValues(info: SubscriptionInfo | undefined | null): {
  upload: number
  download: number
  used: number
  total: number
  expire: number
} {
  const upload = Number(info?.Upload ?? info?.upload ?? 0) || 0
  const download = Number(info?.Download ?? info?.download ?? 0) || 0
  const total = Number(info?.Total ?? info?.total ?? 0) || 0
  const expire = Number(info?.Expire ?? info?.expire ?? 0) || 0
  return { upload, download, used: upload + download, total, expire }
}

export function providerVehicleLabel(vehicleType: string | undefined, type?: string): string {
  const vehicle = (vehicleType ?? '').toLowerCase()
  if (vehicle === 'http') return '远程订阅'
  if (vehicle === 'file') return '本地文件'
  if (vehicle === 'compatible') return '兼容提供者'
  return type || '代理集合'
}

export function providerNodeSummary(provider: ProxyProvider): { total: number; alive: number } {
  const proxies = Array.isArray(provider.proxies) ? provider.proxies : []
  let alive = 0
  for (const proxy of proxies) {
    if (typeof proxy.alive === 'boolean' ? proxy.alive : latestDelay(proxy) > 0) alive += 1
  }
  return { total: proxies.length, alive }
}
