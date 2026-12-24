import {
  ArrowLeftRight,
  Ban,
  Boxes,
  Cloud,
  Code2,
  Cpu,
  Gauge,
  Globe,
  Layers,
  Link2,
  Network,
  Radio,
  Rocket,
  Route,
  Server,
  Shield,
  ShieldCheck,
  Split,
  Zap,
  type LucideIcon,
} from 'lucide-react'

import { splitProxyName } from '@/lib/proxy'
import { cn } from '@/lib/utils'
import type { ProxyItem } from '@/types/mihomo'

type GlyphTone = 'accent' | 'danger' | 'success' | 'warning' | 'violet' | 'info' | 'neutral'

interface GlyphMeta {
  icon: LucideIcon
  tone: GlyphTone
}

function glyphMeta(type: string): GlyphMeta {
  const key = type.toLowerCase()
  if (['direct', 'pass'].includes(key)) return { icon: ArrowLeftRight, tone: 'accent' }
  if (key.startsWith('reject')) return { icon: Ban, tone: 'danger' }
  if (key === 'selector') return { icon: Rocket, tone: 'accent' }
  if (key === 'urltest') return { icon: Gauge, tone: 'success' }
  if (key === 'fallback') return { icon: ShieldCheck, tone: 'warning' }
  if (key === 'loadbalance') return { icon: Split, tone: 'violet' }
  if (key === 'relay') return { icon: Link2, tone: 'info' }
  if (key === 'shadowsocks' || key === 'shadowsocksr') return { icon: Shield, tone: 'info' }
  if (key === 'vmess' || key === 'vless') return { icon: Zap, tone: 'success' }
  if (key === 'trojan') return { icon: ShieldCheck, tone: 'warning' }
  if (key === 'hysteria' || key === 'hysteria2' || key === 'tuic') return { icon: Radio, tone: 'violet' }
  if (key === 'wireguard') return { icon: Network, tone: 'danger' }
  if (key === 'ssh') return { icon: Code2, tone: 'info' }
  if (key === 'http' || key === 'socks5') return { icon: Globe, tone: 'info' }
  if (key === 'snell') return { icon: Route, tone: 'success' }
  if (key === 'anytls') return { icon: Cpu, tone: 'violet' }
  return { icon: Server, tone: 'neutral' }
}

const GROUP_TYPES = new Set(['selector', 'urltest', 'fallback', 'loadbalance', 'relay'])

const SIZES = {
  sm: { tile: 'size-8 rounded-[10px]', icon: 14, emoji: 'text-[16px]' },
  md: { tile: 'size-10 rounded-[12px]', icon: 17, emoji: 'text-[20px]' },
  lg: { tile: 'size-12 rounded-[14px]', icon: 20, emoji: 'text-[24px]' },
  xl: { tile: 'size-14 rounded-[16px]', icon: 23, emoji: 'text-[28px]' },
} as const

export function ProxyGlyph({
  proxy,
  name,
  type,
  size = 'md',
  className,
}: {
  proxy?: ProxyItem | null
  name?: string
  type?: string
  size?: keyof typeof SIZES
  className?: string
}) {
  const resolvedName = proxy?.name ?? name ?? ''
  const resolvedType = proxy?.type ?? type ?? 'Unknown'
  const isGroup =
    Boolean(proxy && Array.isArray(proxy.all)) || GROUP_TYPES.has(resolvedType.toLowerCase())
  const parts = splitProxyName(resolvedName)
  const meta = glyphMeta(resolvedType)
  const Icon =
    isGroup &&
    ['shadowsocks', 'vmess', 'vless', 'trojan', 'hysteria2', 'wireguard', 'tuic'].includes(
      resolvedType.toLowerCase(),
    )
      ? Layers
      : meta.icon
  const spec = SIZES[size]
  const isEmojiOnly = Boolean(parts.symbol && !/[a-z0-9]/i.test(parts.symbol)) && !isGroup
  const tone = isEmojiOnly ? 'neutral' : meta.tone

  return (
    <span
      className={cn(
        'relative inline-flex flex-none items-center justify-center',
        spec.tile,
        tone === 'accent' && 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
        tone === 'danger' && 'bg-[var(--danger-soft)] text-[var(--danger)]',
        tone === 'success' && 'bg-[var(--success-soft)] text-[var(--success)]',
        tone === 'warning' && 'bg-[var(--warning-soft)] text-[var(--warning)]',
        tone === 'violet' && 'bg-[var(--violet-soft)] text-[var(--violet)]',
        tone === 'info' && 'bg-[var(--info-soft)] text-[var(--info)]',
        tone === 'neutral' && 'bg-[var(--chip-bg)] text-[var(--text-2)]',
        className,
      )}
      aria-hidden="true"
    >
      {isEmojiOnly ? (
        <span className={cn('leading-none', spec.emoji)}>{parts.symbol}</span>
      ) : (
        <Icon size={spec.icon} strokeWidth={2} />
      )}
    </span>
  )
}

export function ProviderGlyph({
  kind = 'proxy',
  size = 'md',
  className,
}: {
  kind?: 'proxy' | 'rule' | 'http' | 'file'
  size?: keyof typeof SIZES
  className?: string
}) {
  const Icon = kind === 'rule' ? Layers : kind === 'http' ? Cloud : kind === 'file' ? Boxes : Server
  const spec = SIZES[size]
  const tone: GlyphTone =
    kind === 'rule' ? 'violet' : kind === 'file' ? 'success' : 'info'
  return (
    <span
      className={cn(
        'relative inline-flex flex-none items-center justify-center',
        spec.tile,
        tone === 'violet' && 'bg-[var(--violet-soft)] text-[var(--violet)]',
        tone === 'success' && 'bg-[var(--success-soft)] text-[var(--success)]',
        tone === 'info' && 'bg-[var(--info-soft)] text-[var(--info)]',
        className,
      )}
      aria-hidden="true"
    >
      <Icon size={spec.icon} strokeWidth={2} />
    </span>
  )
}
