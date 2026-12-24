import { uid } from '@/lib/format'
import type {
  ConfigPatch,
  ConnectionItem,
  ConnectionsSnapshot,
  LogEntry,
  MemorySample,
  MihomoConfig,
  ProxyItem,
  ProxyMode,
  ProxyProvider,
  RuleItem,
  RuleProvider,
  StreamHandlers,
  TrafficPoint,
  TrafficSample,
  VersionInfo,
} from '@/types/mihomo'

const MB = 1024 * 1024
const GB = 1024 * MB

function clone<T>(value: T): T {
  return structuredClone(value)
}

function isoTime(ms: number): string {
  return new Date(ms).toISOString()
}

interface ConnectionSeed {
  host: string
  ip: string
  port: number
  network: 'tcp' | 'udp'
  type: string
  chains: string[]
  rule: string
  rulePayload: string
  process: string
  upload: number
  download: number
  age: number
  sniffHost?: string
}

const NODE_SEEDS: Array<{ name: string; type: string; delay: number; alive?: boolean; provider: string }> = [
  { name: '🇸🇬 新加坡 · 星河 01', type: 'Shadowsocks', delay: 42, provider: 'ColorBoard 节点' },
  { name: '🇸🇬 新加坡 · 星河 02', type: 'Trojan', delay: 68, provider: 'ColorBoard 节点' },
  { name: '🇯🇵 东京 · 樱雾 01', type: 'VMess', delay: 56, provider: 'ColorBoard 节点' },
  { name: '🇯🇵 东京 · 樱雾 02', type: 'VLESS', delay: 74, provider: 'ColorBoard 节点' },
  { name: '🇭🇰 香港 · 维港 01', type: 'Hysteria2', delay: 38, provider: 'ColorBoard 节点' },
  { name: '🇭🇰 香港 · 维港 02', type: 'Trojan', delay: 51, provider: 'ColorBoard 节点' },
  { name: '🇹🇼 台北 · 晴空 01', type: 'Shadowsocks', delay: 88, provider: 'ColorBoard 节点' },
  { name: '🇺🇸 洛杉矶 · 星港 01', type: 'VLESS', delay: 146, provider: 'ColorBoard 节点' },
  { name: '🇺🇸 圣何塞 · 硅谷 02', type: 'VMess', delay: 182, provider: 'ColorBoard 节点' },
  { name: '🇬🇧 伦敦 · 雾都 01', type: 'Trojan', delay: 224, provider: 'ColorBoard 节点' },
  { name: '🇩🇪 法兰克福 · 莱茵 01', type: 'Hysteria2', delay: 262, provider: 'ColorBoard 节点' },
  { name: '🇰🇷 首尔 · 汉江 01', type: 'TUIC', delay: 96, provider: '自建节点' },
  { name: '🇦🇺 悉尼 · 南十字 01', type: 'WireGuard', delay: 318, provider: '自建节点' },
]

const CONNECTION_SEEDS: ConnectionSeed[] = [
  {
    host: 'api.openai.com',
    ip: '104.18.33.45',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🤖 AI 服务', '🇺🇸 洛杉矶 · 星港 01'],
    rule: 'RuleSet',
    rulePayload: 'openai',
    process: 'msedge.exe',
    upload: 1.8 * MB,
    download: 18.6 * MB,
    age: 754,
  },
  {
    host: 'www.youtube.com',
    ip: '142.250.72.206',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🎬 流媒体', '🇯🇵 东京 · 樱雾 01'],
    rule: 'DomainSuffix',
    rulePayload: 'youtube.com',
    process: 'chrome.exe',
    upload: 3.2 * MB,
    download: 64.8 * MB,
    age: 1832,
  },
  {
    host: 'github.com',
    ip: '140.82.112.4',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇸🇬 新加坡 · 星河 01'],
    rule: 'DomainSuffix',
    rulePayload: 'github.com',
    process: 'Code.exe',
    upload: 0.9 * MB,
    download: 12.4 * MB,
    age: 3920,
  },
  {
    host: 'chatgpt.com',
    ip: '104.18.32.47',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🤖 AI 服务', '🇺🇸 洛杉矶 · 星港 01'],
    rule: 'RuleSet',
    rulePayload: 'openai',
    process: 'chrome.exe',
    upload: 2.4 * MB,
    download: 9.7 * MB,
    age: 445,
  },
  {
    host: 'music.163.com',
    ip: '59.111.181.38',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['DIRECT'],
    rule: 'DomainSuffix',
    rulePayload: 'music.163.com',
    process: 'CloudMusic.exe',
    upload: 0.3 * MB,
    download: 6.4 * MB,
    age: 2690,
  },
  {
    host: 'api.bilibili.com',
    ip: '119.3.70.188',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['DIRECT'],
    rule: 'RuleSet',
    rulePayload: 'geosite-cn',
    process: 'msedge.exe',
    upload: 0.4 * MB,
    download: 8.2 * MB,
    age: 842,
  },
  {
    host: 'gateway.icloud.com',
    ip: '17.253.144.10',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇭🇰 香港 · 维港 01'],
    rule: 'RuleSet',
    rulePayload: 'proxy',
    process: 'AppleMobileDeviceService.exe',
    upload: 0.7 * MB,
    download: 4.1 * MB,
    age: 5120,
  },
  {
    host: '36.150.12.86',
    ip: '36.150.12.86',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇸🇬 新加坡 · 星河 02'],
    rule: 'IPCIDR',
    rulePayload: '36.150.0.0/16',
    process: 'WeChat.exe',
    upload: 1.1 * MB,
    download: 2.8 * MB,
    age: 615,
  },
  {
    host: '149.154.167.50',
    ip: '149.154.167.50',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇭🇰 香港 · 维港 02'],
    rule: 'DomainSuffix',
    rulePayload: 'telegram.org',
    process: 'Telegram.exe',
    upload: 0.5 * MB,
    download: 1.9 * MB,
    age: 2240,
  },
  {
    host: 'safebrowsing.googleapis.com',
    ip: '142.250.190.74',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇯🇵 东京 · 樱雾 02'],
    rule: 'DomainKeyword',
    rulePayload: 'google',
    process: 'chrome.exe',
    upload: 0.2 * MB,
    download: 0.6 * MB,
    age: 132,
  },
  {
    host: 'stun.l.google.com',
    ip: '142.250.72.127',
    port: 19302,
    network: 'udp',
    type: 'UDP',
    chains: ['🚀 节点选择', '🇯🇵 东京 · 樱雾 01'],
    rule: 'DomainKeyword',
    rulePayload: 'google',
    process: 'Discord.exe',
    upload: 0.1 * MB,
    download: 0.2 * MB,
    age: 394,
  },
  {
    host: 'cdn.jsdelivr.net',
    ip: '151.101.1.229',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇸🇬 新加坡 · 星河 01'],
    rule: 'RuleSet',
    rulePayload: 'proxy',
    process: 'Code.exe',
    upload: 0.4 * MB,
    download: 3.3 * MB,
    age: 1180,
  },
  {
    host: 'www.netflix.com',
    ip: '54.155.178.5',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🎬 流媒体', '🇯🇵 东京 · 樱雾 02'],
    rule: 'RuleSet',
    rulePayload: 'streaming',
    process: 'msedge.exe',
    upload: 0.8 * MB,
    download: 15.2 * MB,
    age: 1575,
  },
  {
    host: 'grow.googlefonts.cn',
    ip: '183.60.227.17',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['DIRECT'],
    rule: 'RuleSet',
    rulePayload: 'geosite-cn',
    process: 'Figma.exe',
    upload: 0.1 * MB,
    download: 0.5 * MB,
    age: 88,
  },
  {
    host: 'clients4.google.com',
    ip: '142.250.72.238',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🚀 节点选择', '🇹🇼 台北 · 晴空 01'],
    rule: 'DomainKeyword',
    rulePayload: 'google',
    process: 'chrome.exe',
    upload: 0.3 * MB,
    download: 1.1 * MB,
    age: 978,
  },
  {
    host: 'api.anthropic.com',
    ip: '160.79.104.10',
    port: 443,
    network: 'tcp',
    type: 'HTTPS',
    chains: ['🤖 AI 服务', '🇸🇬 新加坡 · 星河 01'],
    rule: 'DomainSuffix',
    rulePayload: 'anthropic.com',
    process: 'Cursor.exe',
    upload: 1.2 * MB,
    download: 5.6 * MB,
    age: 311,
  },
]

function buildRules(): RuleItem[] {
  type RuleSeed = [string, string, string, number?, boolean?]
  const seeds: RuleSeed[] = [
    ['RuleSet', 'category-ads-all', '🛑 广告拦截', 4721],
    ['RuleSet', 'private', 'DIRECT', 31],
    ['RuleSet', 'openai', '🤖 AI 服务', 11],
    ['DomainSuffix', 'openai.com', '🤖 AI 服务'],
    ['DomainSuffix', 'chatgpt.com', '🤖 AI 服务'],
    ['DomainSuffix', 'oaistatic.com', '🤖 AI 服务'],
    ['DomainSuffix', 'oaiusercontent.com', '🤖 AI 服务'],
    ['DomainSuffix', 'anthropic.com', '🤖 AI 服务'],
    ['DomainSuffix', 'claude.ai', '🤖 AI 服务'],
    ['DomainSuffix', 'gemini.google.com', '🤖 AI 服务'],
    ['DomainSuffix', 'perplexity.ai', '🤖 AI 服务'],
    ['DomainSuffix', 'poe.com', '🤖 AI 服务'],
    ['RuleSet', 'streaming', '🎬 流媒体', 24],
    ['DomainSuffix', 'netflix.com', '🎬 流媒体'],
    ['DomainSuffix', 'nflxvideo.net', '🎬 流媒体'],
    ['DomainSuffix', 'disneyplus.com', '🎬 流媒体'],
    ['DomainSuffix', 'youtube.com', '🎬 流媒体'],
    ['DomainSuffix', 'googlevideo.com', '🎬 流媒体'],
    ['DomainSuffix', 'spotify.com', '🎬 流媒体'],
    ['DomainSuffix', 'twitch.tv', '🎬 流媒体'],
    ['DomainSuffix', 'hbo.com', '🎬 流媒体'],
    ['DomainSuffix', 'bilibili.tv', '🎬 流媒体'],
    ['RuleSet', 'proxy', '🚀 节点选择', 18],
    ['DomainKeyword', 'google', '🚀 节点选择'],
    ['DomainSuffix', 'github.com', '🚀 节点选择'],
    ['DomainSuffix', 'githubusercontent.com', '🚀 节点选择'],
    ['DomainSuffix', 'githubassets.com', '🚀 节点选择'],
    ['DomainSuffix', 'telegram.org', '🚀 节点选择'],
    ['DomainSuffix', 't.me', '🚀 节点选择'],
    ['DomainSuffix', 'twitter.com', '🚀 节点选择'],
    ['DomainSuffix', 'x.com', '🚀 节点选择'],
    ['DomainSuffix', 'instagram.com', '🚀 节点选择'],
    ['DomainSuffix', 'facebook.com', '🚀 节点选择'],
    ['DomainSuffix', 'discord.com', '🚀 节点选择'],
    ['DomainSuffix', 'discord.gg', '🚀 节点选择'],
    ['DomainSuffix', 'reddit.com', '🚀 节点选择'],
    ['DomainSuffix', 'wikipedia.org', '🚀 节点选择'],
    ['DomainSuffix', 'cloudflare.com', '🚀 节点选择'],
    ['DomainSuffix', 'jsdelivr.net', '🚀 节点选择'],
    ['DomainSuffix', 'docker.com', '🚀 节点选择'],
    ['DomainSuffix', 'npmjs.org', '🚀 节点选择'],
    ['DomainSuffix', 'figma.com', '🚀 节点选择'],
    ['RuleSet', 'geosite-cn', '📱 国内直连', 48],
    ['DomainSuffix', 'baidu.com', '📱 国内直连'],
    ['DomainSuffix', 'bilibili.com', '📱 国内直连'],
    ['DomainSuffix', 'hdslb.com', '📱 国内直连'],
    ['DomainSuffix', 'qq.com', '📱 国内直连'],
    ['DomainSuffix', 'wechat.com', '📱 国内直连'],
    ['DomainSuffix', 'taobao.com', '📱 国内直连'],
    ['DomainSuffix', 'tmall.com', '📱 国内直连'],
    ['DomainSuffix', 'jd.com', '📱 国内直连'],
    ['DomainSuffix', 'douyin.com', '📱 国内直连'],
    ['DomainSuffix', 'bytedance.com', '📱 国内直连'],
    ['DomainSuffix', 'music.163.com', '📱 国内直连'],
    ['DomainSuffix', '126.com', '📱 国内直连'],
    ['DomainSuffix', 'zhihu.com', '📱 国内直连'],
    ['DomainSuffix', 'weibo.com', '📱 国内直连'],
    ['DomainSuffix', 'alipay.com', '📱 国内直连'],
    ['DomainSuffix', 'aliyun.com', '📱 国内直连'],
    ['DomainSuffix', 'tencent.com', '📱 国内直连'],
    ['DomainSuffix', 'mi.com', '📱 国内直连'],
    ['DomainSuffix', 'oppo.com', '📱 国内直连'],
    ['DomainSuffix', 'cn', '📱 国内直连'],
    ['IPCIDR', '192.168.0.0/16', 'DIRECT', undefined, true],
    ['IPCIDR', '10.0.0.0/8', 'DIRECT', undefined, true],
    ['IPCIDR', '172.16.0.0/12', 'DIRECT', undefined, true],
    ['IPCIDR', '127.0.0.0/8', 'DIRECT', undefined, true],
    ['IPCIDR', '100.64.0.0/10', 'DIRECT', undefined, true],
    ['IPCIDR', '169.254.0.0/16', 'DIRECT', undefined, true],
    ['IPCIDR6', 'fc00::/7', 'DIRECT', undefined, true],
    ['IPCIDR6', 'fe80::/10', 'DIRECT', undefined, true],
    ['DSTPORT', '22', 'DIRECT'],
    ['DSTPORT', '3389', 'DIRECT'],
    ['PROCESSNAME', 'Thunder.exe', 'DIRECT'],
    ['PROCESSNAME', 'qBittorrent.exe', '🚀 节点选择'],
    ['GEOSITE', 'category-ads-all', '🛑 广告拦截'],
    ['RuleSet', 'geoip-cn', 'DIRECT', 12],
    ['GEOIP', 'CN', 'DIRECT'],
    ['GEOIP', 'LAN', 'DIRECT'],
    ['MATCH', '', '🐟 漏网之鱼'],
  ]

  return seeds.map(([type, payload, proxy, size, noResolve], index) => ({
    index,
    type,
    payload,
    proxy,
    size,
    extra: {
      disabled: false,
      hitCount: index === seeds.length - 1 ? 0 : (index * 37 + 11) % 480,
      missCount: (index * 13 + 7) % 90,
      ...(noResolve ? { noResolve: true } : {}),
    },
  })) as RuleItem[]
}

export class DemoEngine {
  version: VersionInfo = {
    meta: true,
    version: 'v1.19.10',
    build_time: '2026-12-08T09:24:31Z',
    go_version: 'go1.25.4',
    os: 'windows',
    arch: 'amd64',
  }

  config: MihomoConfig = {
    port: 0,
    'socks-port': 7891,
    'mixed-port': 7890,
    'redir-port': 0,
    'tproxy-port': 0,
    'allow-lan': true,
    'bind-address': '127.0.0.1',
    mode: 'rule',
    'proxy-groups': [
      { name: '🎬 流媒体' },
      { name: '🧩 自定义策略' },
      { name: '🚀 节点选择' },
      { name: '⚡ 自动选择' },
      { name: '🤖 AI 服务' },
      { name: '📱 国内直连' },
      { name: '🐟 漏网之鱼' },
      { name: '🛑 广告拦截' },
    ],
    'log-level': 'info',
    ipv6: true,
    'tcp-concurrent': true,
    'unified-delay': true,
    'find-process-mode': 'strict',
    'geodata-loader': 'standard',
    'geo-auto-update': true,
    'geo-update-interval': 24,
    'interface-name': '',
    'routing-mark': 0,
    'external-controller': '127.0.0.1:9090',
    tun: {
      enable: false,
      stack: 'mixed',
      device: 'ColorBoard',
      'auto-route': true,
      'auto-detect-interface': true,
    },
  }

  proxies: Record<string, ProxyItem> = {}
  proxyProviders: Record<string, ProxyProvider> = {}
  rules: RuleItem[] = []
  ruleProviders: Record<string, RuleProvider> = {}
  connections: ConnectionItem[] = []
  logs: LogEntry[] = []
  trafficHistory: TrafficPoint[] = []
  currentTraffic: TrafficSample = { up: 0, down: 0 }
  memory: MemorySample = { inuse: 0, oslimit: 0 }
  downloadTotal = 112.8 * GB
  uploadTotal = 16.4 * GB

  private listeners = new Set<StreamHandlers>()
  private tickTimer: number | null = null
  private logTimer: number | null = null
  private logCounter = 0
  private phase = 0

  constructor() {
    this.seedProxies()
    this.seedRuleProviders()
    this.rules = buildRules()
    this.seedConnections()
    this.seedTraffic()
    this.seedLogs()
  }

  private seedProxies(): void {
    const now = Date.now()
    const nodesByProvider: Record<string, ProxyItem[]> = {}

    for (const seed of NODE_SEEDS) {
      const history = [{ time: isoTime(now - 120_000), delay: seed.delay }]
      const node: ProxyItem = {
        name: seed.name,
        type: seed.type,
        alive: seed.alive ?? seed.delay > 0,
        history,
        udp: true,
        uot: seed.type === 'Shadowsocks' || seed.type === 'VMess',
        xudp: seed.type === 'VLESS' || seed.type === 'Trojan',
        tfo: false,
        'provider-name': seed.provider,
      }
      this.proxies[node.name] = node
      nodesByProvider[seed.provider] = [...(nodesByProvider[seed.provider] ?? []), node]
    }

    this.proxies.DIRECT = {
      name: 'DIRECT',
      type: 'Direct',
      alive: true,
      history: [{ time: isoTime(now - 120_000), delay: 0 }],
      udp: true,
    }
    this.proxies.REJECT = {
      name: 'REJECT',
      type: 'Reject',
      alive: true,
      history: [{ time: isoTime(now - 120_000), delay: 0 }],
      udp: true,
    }

    const allNodeNames = NODE_SEEDS.map((seed) => seed.name)
    const fastestNode =
      [...NODE_SEEDS].filter((seed) => seed.delay > 0).sort((a, b) => a.delay - b.delay)[0]?.name ?? allNodeNames[0]

    const group = (
      name: string,
      type: string,
      all: string[],
      nowValue: string,
      extra: Partial<ProxyItem> = {},
    ): ProxyItem => ({
      name,
      type,
      all,
      now: nowValue,
      alive: true,
      history: [],
      testUrl: 'https://www.gstatic.com/connection-check',
      ...extra,
    })

    this.proxies['🚀 节点选择'] = group(
      '🚀 节点选择',
      'Selector',
      [...allNodeNames, '⚡ 自动选择'],
      '🇸🇬 新加坡 · 星河 01',
    )
    this.proxies['⚡ 自动选择'] = group('⚡ 自动选择', 'URLTest', allNodeNames, fastestNode, {
      testUrl: 'https://www.gstatic.com/generate_204',
    })
    this.proxies['🎬 流媒体'] = group(
      '🎬 流媒体',
      'Selector',
      [
        '🇯🇵 东京 · 樱雾 01',
        '🇯🇵 东京 · 樱雾 02',
        '🇸🇬 新加坡 · 星河 02',
        '🇭🇰 香港 · 维港 01',
        '🇹🇼 台北 · 晴空 01',
        '🇺🇸 洛杉矶 · 星港 01',
      ],
      '🇯🇵 东京 · 樱雾 01',
    )
    this.proxies['🤖 AI 服务'] = group(
      '🤖 AI 服务',
      'Selector',
      [
        '🇺🇸 洛杉矶 · 星港 01',
        '🇺🇸 圣何塞 · 硅谷 02',
        '🇸🇬 新加坡 · 星河 01',
        '🇯🇵 东京 · 樱雾 02',
        '🇬🇧 伦敦 · 雾都 01',
      ],
      '🇺🇸 洛杉矶 · 星港 01',
    )
    this.proxies['📱 国内直连'] = group(
      '📱 国内直连',
      'Selector',
      ['DIRECT', '🚀 节点选择', '🇭🇰 香港 · 维港 01', '🇹🇼 台北 · 晴空 01'],
      'DIRECT',
    )
    this.proxies['🐟 漏网之鱼'] = group(
      '🐟 漏网之鱼',
      'Selector',
      ['🚀 节点选择', '⚡ 自动选择', 'DIRECT'],
      '🚀 节点选择',
    )
    this.proxies['🛑 广告拦截'] = group(
      '🛑 广告拦截',
      'Selector',
      ['REJECT', 'DIRECT', '🚀 节点选择'],
      'REJECT',
    )
    this.proxies['🧩 自定义策略'] = group(
      '🧩 自定义策略',
      'Smart',
      ['🇸🇬 新加坡 · 星河 01', '🇯🇵 东京 · 樱雾 01', 'DIRECT'],
      '🇸🇬 新加坡 · 星河 01',
    )
    this.proxies.GLOBAL = group(
      'GLOBAL',
      'Selector',
      ['🚀 节点选择', '🎬 流媒体', '🤖 AI 服务', '📱 国内直连', 'DIRECT', 'REJECT'],
      '🚀 节点选择',
      { hidden: true },
    )

    this.proxyProviders = {
      'ColorBoard 节点': {
        name: 'ColorBoard 节点',
        type: 'Proxy',
        vehicleType: 'HTTP',
        behavior: 'classical',
        proxies: nodesByProvider['ColorBoard 节点'] ?? [],
        updatedAt: isoTime(now - 16 * 60_000),
        testUrl: 'https://www.gstatic.com/generate_204',
        subscriptionInfo: {
          Upload: 28.4 * GB,
          Download: 96.7 * GB,
          Total: 200 * GB,
          Expire: Math.floor(new Date('2027-03-18T15:59:59Z').getTime() / 1000),
        },
      },
      自建节点: {
        name: '自建节点',
        type: 'Proxy',
        vehicleType: 'File',
        behavior: 'classical',
        proxies: nodesByProvider['自建节点'] ?? [],
        updatedAt: isoTime(now - 3 * 3_600_000),
        testUrl: 'https://www.gstatic.com/generate_204',
      },
    }
  }

  private seedRuleProviders(): void {
    const now = Date.now()
    const provider = (
      name: string,
      behavior: string,
      ruleCount: number,
      minutesAgo: number,
      format = 'yaml',
      vehicleType = 'HTTP',
    ): RuleProvider => ({
      name,
      type: 'Rule',
      behavior,
      format,
      vehicleType,
      ruleCount,
      updatedAt: isoTime(now - minutesAgo * 60_000),
    })
    this.ruleProviders = {
      'category-ads-all': provider('category-ads-all', 'domain', 4721, 18, 'mrs'),
      private: provider('private', 'domain', 31, 182, 'yaml', 'File'),
      openai: provider('openai', 'domain', 11, 42, 'yaml'),
      streaming: provider('streaming', 'classical', 24, 64, 'yaml'),
      proxy: provider('proxy', 'classical', 18, 128, 'yaml'),
      'geosite-cn': provider('geosite-cn', 'domain', 48, 18, 'mrs'),
      'geoip-cn': provider('geoip-cn', 'ipcidr', 12, 18, 'mrs'),
    }
  }

  private seedConnections(): void {
    const now = Date.now()
    this.connections = CONNECTION_SEEDS.map((seed, index) => ({
      id: `demo-${String(index + 1).padStart(3, '0')}-${Math.random().toString(36).slice(2, 8)}`,
      metadata: {
        network: seed.network,
        type: seed.type,
        host: seed.host,
        destinationIP: seed.ip,
        destinationPort: seed.port,
        sourceIP: '192.168.31.86',
        sourcePort: 52000 + index * 137 + Math.floor(Math.random() * 80),
        process: seed.process,
        sniffHost: seed.sniffHost ?? seed.host,
        inboundName: 'mixin-7890',
        inboundPort: 7890,
        dscp: 0,
      },
      upload: Math.round(seed.upload),
      download: Math.round(seed.download),
      start: isoTime(now - seed.age * 1000),
      chains: seed.chains,
      providerChains: [],
      rule: seed.rule,
      rulePayload: seed.rulePayload,
    }))
  }

  private seedTraffic(): void {
    const now = Date.now()
    const points: TrafficPoint[] = []
    for (let index = 59; index >= 0; index -= 1) {
      const phase = (60 - index) / 7
      const wave = Math.sin(phase) * 0.22 + Math.sin(phase * 2.3 + 0.8) * 0.1
      const down = (4.6 + wave * 3.4 + Math.random() * 0.55) * MB
      const up = (0.62 + Math.sin(phase * 1.4 + 0.4) * 0.2 + Math.random() * 0.16) * MB
      points.push({ time: now - index * 1000, down: Math.max(0.2 * MB, down), up: Math.max(0.08 * MB, up) })
    }
    this.trafficHistory = points
    const last = points[points.length - 1]
    this.currentTraffic = { up: last.up, down: last.down }
    this.memory = { inuse: (274 + Math.random() * 8) * MB, oslimit: 0 }
  }

  private seedLogs(): void {
    const now = Date.now()
    const scripts: Array<[string, string]> = [
      ['info', '[TCP] 192.168.31.86:52341 --> api.openai.com:443 match RuleSet(openai) using 🤖 AI 服务[🇺🇸 洛杉矶 · 星港 01]'],
      ['debug', '[DNS] query www.youtube.com A via https://dns.alidns.com/dns-query'],
      ['info', '[TCP] 192.168.31.86:52418 --> www.youtube.com:443 match DomainSuffix(youtube.com) using 🎬 流媒体[🇯🇵 东京 · 樱雾 01]'],
      ['info', '[TCP] 192.168.31.86:52477 --> github.com:443 match DomainSuffix(github.com) using 🚀 节点选择[🇸🇬 新加坡 · 星河 01]'],
      ['debug', '[DNS] query music.163.com A via system'],
      ['info', '[TCP] 192.168.31.86:52503 --> music.163.com:443 match DomainSuffix(music.163.com) using DIRECT'],
      ['info', '[UDP] 192.168.31.86:5353 --> 224.0.0.251:5353 match Match using 🐟 漏网之鱼[🚀 节点选择]'],
      ['info', '[TCP] 192.168.31.86:52560 --> api.anthropic.com:443 match DomainSuffix(anthropic.com) using 🤖 AI 服务[🇺🇸 洛杉矶 · 星港 01]'],
      ['warning', '[TCP] dial 🇩🇪 法兰克福 · 莱茵 01 (match DomainSuffix/spotify.com) error: i/o timeout'],
      ['info', '[TCP] 192.168.31.86:52614 --> cdn.jsdelivr.net:443 match RuleSet(proxy) using 🚀 节点选择[🇸🇬 新加坡 · 星河 01]'],
      ['debug', '[DNS] query api.anthropic.com A via https://doh.pub/dns-query'],
      ['info', '[TCP] 192.168.31.86:52690 --> www.bilibili.com:443 match RuleSet(geosite-cn) using DIRECT'],
      ['info', '[TCP] 192.168.31.86:52721 --> chatgpt.com:443 match RuleSet(openai) using 🤖 AI 服务[🇺🇸 洛杉矶 · 星港 01]'],
      ['warning', '[UDP] 192.168.31.86:54212 --> stun.l.google.com:19302 match DomainKeyword(google) packet dropped: udp timeout'],
      ['debug', '[DNS] query chatgpt.com A via https://dns.alidns.com/dns-query'],
      ['info', '[TCP] 192.168.31.86:52786 --> www.netflix.com:443 match RuleSet(streaming) using 🎬 流媒体[🇯🇵 东京 · 樱雾 02]'],
      ['info', '[TCP] 192.168.31.86:52840 --> www.icloud.com:443 match RuleSet(proxy) using 🚀 节点选择[🇭🇰 香港 · 维港 01]'],
      ['error', '[TCP] dial 🇦🇺 悉尼 · 南十字 01 (match DomainSuffix/reddit.com) error: connection reset by peer'],
      ['info', '[TCP] 192.168.31.86:52912 --> api.github.com:443 match DomainSuffix(github.com) using 🚀 节点选择[🇸🇬 新加坡 · 星河 01]'],
      ['debug', '[DNS] query gateway.icloud.com A via system'],
      ['info', '[TCP] 192.168.31.86:52968 --> gateway.icloud.com:443 match RuleSet(proxy) using 🚀 节点选择[🇭🇰 香港 · 维港 01]'],
      ['info', '[UDP] 192.168.31.86:54318 --> 203.107.54.184:443 match IPCIDR(203.107.0.0/16) using 🚀 节点选择[🇸🇬 新加坡 · 星河 02]'],
      ['warning', '[TCP] 192.168.31.86:53014 --> clients4.google.com:443 match DomainKeyword(google) using 🚀 节点选择[🇹🇼 台北 · 晴空 01]: fallback to next proxy after 3 retries'],
      ['info', '[TCP] 192.168.31.86:53082 --> update.googleapis.com:443 match DomainKeyword(google) using 🚀 节点选择[🇯🇵 东京 · 樱雾 02]'],
    ]
    // Reverse so the first script is the oldest entry.
    this.logs = scripts
      .map(([level, message], index) => ({
        id: `demo-log-init-${index}`,
        time: now - (scripts.length - index) * 2_900,
        level,
        message,
      }))
      .reverse()
    this.logCounter = scripts.length
  }

  snapshotConnections(): ConnectionsSnapshot {
    return clone({
      downloadTotal: this.downloadTotal,
      uploadTotal: this.uploadTotal,
      memory: this.memory.inuse,
      connections: this.connections,
    })
  }

  getTrafficHistory(): TrafficPoint[] {
    return clone(this.trafficHistory)
  }

  getLogs(): LogEntry[] {
    return clone(this.logs)
  }

  addLog(level: string, message: string): LogEntry {
    this.logCounter += 1
    const entry: LogEntry = {
      id: `demo-log-${Date.now()}-${this.logCounter}`,
      time: Date.now(),
      level,
      message,
    }
    this.logs = [entry, ...this.logs].slice(0, 400)
    for (const listener of this.listeners) listener.onLog(entry)
    return clone(entry)
  }

  subscribe(handlers: StreamHandlers): () => void {
    const isFirst = this.listeners.size === 0
    this.listeners.add(handlers)
    handlers.onStreamStatus('open')
    handlers.onTraffic(clone(this.currentTraffic))
    handlers.onMemory(clone(this.memory))
    handlers.onConnections(this.snapshotConnections())
    if (isFirst) this.startSimulation()
    return () => {
      this.listeners.delete(handlers)
      if (this.listeners.size === 0) this.stopSimulation()
    }
  }

  private startSimulation(): void {
    if (this.tickTimer !== null) return
    this.phase = Math.random() * 10
    this.tickTimer = window.setInterval(() => this.tick(), 1000)
    this.logTimer = window.setInterval(() => this.emitRandomLog(), 2300)
  }

  private stopSimulation(): void {
    if (this.tickTimer !== null) window.clearInterval(this.tickTimer)
    if (this.logTimer !== null) window.clearInterval(this.logTimer)
    this.tickTimer = null
    this.logTimer = null
  }

  private tick(): void {
    this.phase += 0.19
    const burst = Math.sin(this.phase * 0.55) > 0.72 ? 1.55 : 1
    const down = Math.max(
      0.35 * MB,
      (4.9 + Math.sin(this.phase) * 2.1 + Math.sin(this.phase * 2.2 + 1.1) * 0.9) * burst * MB +
        (Math.random() - 0.5) * 0.75 * MB,
    )
    const up = Math.max(
      0.12 * MB,
      (0.68 + Math.sin(this.phase * 1.3 + 0.6) * 0.24) * (1 + (burst - 1) * 0.35) * MB +
        (Math.random() - 0.5) * 0.15 * MB,
    )
    this.currentTraffic = { up, down }
    const point: TrafficPoint = { time: Date.now(), down, up }
    this.trafficHistory = [...this.trafficHistory.slice(-59), point]

    // Grow each active connection's counters and accumulate lifetime totals.
    let downDelta = 0
    let upDelta = 0
    this.connections = this.connections.map((connection, index) => {
      const speedFactor = connection.metadata.network === 'udp' ? 0.08 : 1
      const share = (0.55 + ((index * 17) % 9) / 10) * speedFactor
      const nextDownload = connection.download + Math.round(down * share * (0.28 + Math.random() * 0.25))
      const nextUpload = connection.upload + Math.round(up * share * (0.24 + Math.random() * 0.22))
      downDelta += nextDownload - connection.download
      upDelta += nextUpload - connection.upload
      return { ...connection, download: nextDownload, upload: nextUpload }
    })
    this.downloadTotal += downDelta
    this.uploadTotal += upDelta

    if (this.connections.length > 8 && Math.random() < 0.05) {
      const droppedIndex = Math.floor(Math.random() * this.connections.length)
      this.connections = this.connections.filter((_, index) => index !== droppedIndex)
    }
    if (this.connections.length < 20 && Math.random() < 0.085) {
      this.connections = [this.createRandomConnection(), ...this.connections]
    }

    const memoryJitter = (Math.random() - 0.5) * 5.5 * MB
    this.memory = {
      inuse: Math.min(420 * MB, Math.max(238 * MB, this.memory.inuse + memoryJitter + (Math.random() > 0.82 ? 2 * MB : 0))),
      oslimit: 0,
    }

    const snapshot = this.snapshotConnections()
    const traffic = this.currentTraffic
    const memory = clone(this.memory)
    for (const listener of this.listeners) {
      listener.onTraffic(traffic)
      listener.onMemory(memory)
      listener.onConnections(snapshot)
    }
  }

  private createRandomConnection(): ConnectionItem {
    const templates: Array<Pick<ConnectionSeed, 'host' | 'ip' | 'port' | 'type' | 'chains' | 'rule' | 'rulePayload' | 'process' | 'network'>> = [
      {
        host: 'api.openai.com',
        ip: '104.18.33.45',
        port: 443,
        type: 'HTTPS',
        chains: ['🤖 AI 服务', '🇺🇸 洛杉矶 · 星港 01'],
        rule: 'RuleSet',
        rulePayload: 'openai',
        process: 'msedge.exe',
        network: 'tcp',
      },
      {
        host: 'www.youtube.com',
        ip: '142.250.72.206',
        port: 443,
        type: 'HTTPS',
        chains: ['🎬 流媒体', '🇯🇵 东京 · 樱雾 01'],
        rule: 'DomainSuffix',
        rulePayload: 'youtube.com',
        process: 'chrome.exe',
        network: 'tcp',
      },
      {
        host: 'github.com',
        ip: '140.82.112.4',
        port: 443,
        type: 'HTTPS',
        chains: ['🚀 节点选择', '🇸🇬 新加坡 · 星河 01'],
        rule: 'DomainSuffix',
        rulePayload: 'github.com',
        process: 'Code.exe',
        network: 'tcp',
      },
      {
        host: 'chatgpt.com',
        ip: '104.18.32.47',
        port: 443,
        type: 'HTTPS',
        chains: ['🤖 AI 服务', '🇺🇸 洛杉矶 · 星港 01'],
        rule: 'RuleSet',
        rulePayload: 'openai',
        process: 'chrome.exe',
        network: 'tcp',
      },
      {
        host: 'api.github.com',
        ip: '140.82.112.6',
        port: 443,
        type: 'HTTPS',
        chains: ['🚀 节点选择', '🇸🇬 新加坡 · 星河 01'],
        rule: 'DomainSuffix',
        rulePayload: 'github.com',
        process: 'Code.exe',
        network: 'tcp',
      },
      {
        host: '8529a1aa4f3b.sn.com',
        ip: '54.155.178.5',
        port: 443,
        type: 'HTTPS',
        chains: ['🎬 流媒体', '🇯🇵 东京 · 樱雾 02'],
        rule: 'RuleSet',
        rulePayload: 'streaming',
        process: 'msedge.exe',
        network: 'tcp',
      },
      {
        host: 'gateway.discord.gg',
        ip: '162.159.135.232',
        port: 443,
        type: 'HTTPS',
        chains: ['🚀 节点选择', '🇭🇰 香港 · 维港 02'],
        rule: 'DomainSuffix',
        rulePayload: 'discord.gg',
        process: 'Discord.exe',
        network: 'tcp',
      },
      {
        host: 'm8018.music.126.net',
        ip: '59.111.181.38',
        port: 443,
        type: 'HTTPS',
        chains: ['DIRECT'],
        rule: 'DomainSuffix',
        rulePayload: 'music.163.com',
        process: 'CloudMusic.exe',
        network: 'tcp',
      },
      {
        host: 'api.anthropic.com',
        ip: '160.79.104.10',
        port: 443,
        type: 'HTTPS',
        chains: ['🤖 AI 服务', '🇸🇬 新加坡 · 星河 01'],
        rule: 'DomainSuffix',
        rulePayload: 'anthropic.com',
        process: 'Cursor.exe',
        network: 'tcp',
      },
    ]
    const template = templates[Math.floor(Math.random() * templates.length)]
    const sourcePort = 53000 + Math.floor(Math.random() * 4000)
    return {
      id: uid('conn'),
      metadata: {
        network: template.network,
        type: template.type,
        host: template.host,
        destinationIP: template.ip,
        destinationPort: template.port,
        sourceIP: '192.168.31.86',
        sourcePort,
        process: template.process,
        sniffHost: template.host,
        inboundName: 'mixin-7890',
        inboundPort: 7890,
        dscp: 0,
      },
      upload: Math.round((0.05 + Math.random() * 0.35) * MB),
      download: Math.round((0.08 + Math.random() * 0.9) * MB),
      start: Date.now(),
      chains: template.chains,
      providerChains: [],
      rule: template.rule,
      rulePayload: template.rulePayload,
    }
  }

  private emitRandomLog(): void {
    if (this.listeners.size === 0) return
    const active = this.connections.length
      ? this.connections[Math.floor(Math.random() * this.connections.length)]
      : null
    const roll = Math.random()
    const sourcePort = 53000 + Math.floor(Math.random() * 5000)
    let level = 'info'
    let message: string

    if (active && roll < 0.58) {
      const host = String(active.metadata.sniffHost || active.metadata.host || active.metadata.destinationIP || 'unknown')
      const port = active.metadata.destinationPort ?? 443
      const chainText = active.chains.join('[') + ']'
      const payload = active.rulePayload ? `(${active.rulePayload})` : ''
      message = `[${String(active.metadata.network ?? 'tcp').toUpperCase()}] 192.168.31.86:${sourcePort} --> ${host}:${port} match ${active.rule ?? 'Match'}${payload} using ${chainText}`
    } else if (roll < 0.78) {
      const debugHosts = ['api.openai.com', 'chatgpt.com', 'www.youtube.com', 'github.com', 'api.anthropic.com', 'gateway.icloud.com']
      const host = debugHosts[Math.floor(Math.random() * debugHosts.length)]
      level = 'debug'
      message = `[DNS] query ${host} A via https://dns.alidns.com/dns-query`
    } else if (roll < 0.93) {
      const warnings: Array<[string, string]> = [
        ['warning', '[TCP] dial 🇩🇪 法兰克福 · 莱茵 01 (match DomainSuffix/spotify.com) error: i/o timeout'],
        ['warning', '[UDP] 192.168.31.86:54321 --> stun.l.google.com:19302 match DomainKeyword(google) packet dropped: udp timeout'],
        ['warning', '[TCP] 192.168.31.86:53120 --> clients4.google.com:443 using 🚀 节点选择[🇹🇼 台北 · 晴空 01]: retry after handshake timeout'],
        ['info', '[TCP] 192.168.31.86:53148 --> www.bilibili.com:443 match RuleSet(geosite-cn) using DIRECT'],
        ['info', '[TCP] 192.168.31.86:53172 --> cdn.jsdelivr.net:443 match RuleSet(proxy) using 🚀 节点选择[🇸🇬 新加坡 · 星河 01]'],
      ]
      const picked = warnings[Math.floor(Math.random() * warnings.length)]
      level = picked[0]
      message = picked[1]
    } else {
      const errors: Array<[string, string]> = [
        ['error', '[TCP] dial 🇦🇺 悉尼 · 南十字 01 (match DomainSuffix/reddit.com) error: connection reset by peer'],
        ['error', '[TCP] dial 🇬🇧 伦敦 · 雾都 01 (match RuleSet(proxy)) error: context deadline exceeded'],
      ]
      const picked = errors[Math.floor(Math.random() * errors.length)]
      level = picked[0]
      message = picked[1]
    }

    this.addLog(level, message)
    while (this.logs.length > 400) this.logs.pop()
  }

  applyProxyTest(name: string, forcedDelay?: number): number {
    const proxy = this.proxies[name]
    if (!proxy) return 0
    const type = proxy.type.toLowerCase()
    if (type === 'direct' || type === 'reject' || type === 'rejectdrop' || type === 'pass') {
      proxy.alive = true
      return 0
    }
    const delay = forcedDelay ?? Math.max(18, Math.round(28 + Math.random() * 245))
    proxy.alive = true
    proxy.history = [...(proxy.history ?? []).slice(-9), { time: isoTime(Date.now()), delay }]
    return delay
  }

  applyGroupTest(groupName: string): Record<string, number> {
    const group = this.proxies[groupName]
    if (!group || !Array.isArray(group.all)) return {}
    const result: Record<string, number> = {}
    for (const memberName of group.all) {
      const member = this.proxies[memberName]
      if (!member) continue
      if (Array.isArray(member.all)) {
        if (typeof member.now === 'string') {
          const nested = this.proxies[member.now]
          if (nested && !Array.isArray(nested.all)) {
            const nestedDelay = this.applyProxyTest(member.now) + 4
            result[memberName] = nestedDelay
          }
        }
        continue
      }
      if (member.type.toLowerCase() === 'direct') {
        result[memberName] = 0
        continue
      }
      if (member.type.toLowerCase().startsWith('reject')) {
        continue
      }
      const delay = this.applyProxyTest(memberName)
      result[memberName] = delay
    }

    const currentType = group.type.toLowerCase()
    if (currentType === 'urltest' || currentType === 'fallback') {
      group.fixed = undefined
      const candidates = group.all
        .map((name) => ({ name, proxy: this.proxies[name] }))
        .filter((item): item is { name: string; proxy: ProxyItem } => Boolean(item.proxy && !Array.isArray(item.proxy.all)))
      if (currentType === 'urltest') {
        const withDelay = candidates
          .map((item) => ({ ...item, delay: item.proxy.history?.[item.proxy.history.length - 1]?.delay ?? 0 }))
          .filter((item) => item.delay > 0)
          .sort((a, b) => a.delay - b.delay)
        if (withDelay[0]) group.now = withDelay[0].name
      } else {
        const firstAlive = candidates.find((item) => item.proxy.alive !== false)
        if (firstAlive) group.now = firstAlive.name
      }
    }
    return result
  }

  selectProxy(groupName: string, name: string): void {
    const group = this.proxies[groupName]
    if (!group || !Array.isArray(group.all)) throw new Error('未找到对应的策略组')
    if (!group.all.includes(name)) throw new Error('该节点不在当前策略组中')
    group.now = name
    if (group.type.toLowerCase() !== 'selector') group.fixed = name
  }

  clearProxyFixed(groupName: string): void {
    const group = this.proxies[groupName]
    if (!group || !Array.isArray(group.all)) return
    group.fixed = undefined
    const type = group.type.toLowerCase()
    if (type === 'urltest') {
      const best = group.all
        .map((name) => ({ name, delay: this.proxies[name]?.history?.at(-1)?.delay ?? 0, proxy: this.proxies[name] }))
        .filter((item) => item.proxy && !Array.isArray(item.proxy.all) && item.delay > 0)
        .sort((a, b) => a.delay - b.delay)[0]
      if (best) group.now = best.name
    } else if (type === 'fallback') {
      const first = group.all.find((name) => {
        const proxy = this.proxies[name]
        return proxy && !Array.isArray(proxy.all) && proxy.alive !== false
      })
      if (first) group.now = first
    }
  }

  setMode(mode: ProxyMode): void {
    this.config = { ...this.config, mode }
  }

  patchConfigs(patch: ConfigPatch): void {
    this.config = {
      ...this.config,
      ...patch,
      tun: patch.tun ? { ...this.config.tun, ...patch.tun } : this.config.tun,
    }
  }

  closeConnection(id: string): void {
    this.connections = this.connections.filter((connection) => connection.id !== id)
  }

  closeAllConnections(): void {
    this.connections = []
  }

  updateProvider(name: string): void {
    const provider = this.proxyProviders[name]
    if (!provider) throw new Error('未找到对应的代理提供者')
    provider.updatedAt = isoTime(Date.now())
    if (provider.subscriptionInfo) {
      const info = provider.subscriptionInfo
      info.Upload = (info.Upload ?? 0) + (2.1 + Math.random() * 3.4) * MB
    }
  }

  healthcheckProvider(name: string): void {
    const provider = this.proxyProviders[name]
    if (!provider) throw new Error('未找到对应的代理提供者')
    provider.updatedAt = isoTime(Date.now())
    for (const proxy of provider.proxies) {
      if (proxy.type.toLowerCase() === 'direct' || proxy.type.toLowerCase().startsWith('reject')) continue
      const jitter = Math.round((Math.random() - 0.42) * 46)
      const previous = proxy.history?.at(-1)?.delay ?? 120
      this.applyProxyTest(proxy.name, Math.max(18, Math.min(480, previous + jitter)))
    }
  }

  updateRuleProvider(name: string): void {
    const provider = this.ruleProviders[name]
    if (!provider) throw new Error('未找到对应的规则提供者')
    provider.updatedAt = isoTime(Date.now())
  }

  setRuleDisabled(index: number, disabled: boolean): void {
    const rule = this.rules.find((item) => (item.index ?? 0) === index)
    if (rule) {
      rule.extra = { ...(rule.extra ?? {}), disabled }
    }
  }

  resetAfterRestart(): void {
    this.stopSimulation()
    this.downloadTotal = 0
    this.uploadTotal = 0
    this.connections = []
    this.memory = { inuse: 196 * MB, oslimit: 0 }
    this.logs = []
    this.addLog('info', '[system] mihomo core restarted, configuration reloaded')
    if (this.listeners.size > 0) this.startSimulation()
  }
}

export const demoEngine = new DemoEngine()
