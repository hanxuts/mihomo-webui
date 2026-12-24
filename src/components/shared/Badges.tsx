import type { ReactNode } from 'react'

import { delayLabel, delayTone } from '@/lib/format'
import { shortProxyType } from '@/lib/proxy'
import { cn } from '@/lib/utils'

export type Tone = 'neutral' | 'accent' | 'info' | 'violet' | 'warning' | 'danger' | 'success'

const TONE_STYLES: Record<Tone, string> = {
  neutral: 'bg-[var(--chip-bg)] text-[var(--text-2)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
  info: 'bg-[var(--info-soft)] text-[var(--info)]',
  violet: 'bg-[var(--violet-soft)] text-[var(--violet)]',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  success: 'bg-[var(--success-soft)] text-[var(--success)]',
}

export function SoftBadge({
  tone = 'neutral',
  children,
  className,
  dot = false,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
  dot?: boolean
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 flex-none items-center gap-1.5 rounded-full px-2 text-[12px] leading-none font-medium whitespace-nowrap',
        TONE_STYLES[tone],
        className,
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}

const DELAY_STYLES = {
  fast: 'bg-[var(--success-soft)] text-[var(--success)]',
  good: 'bg-[var(--info-soft)] text-[var(--info)]',
  slow: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  bad: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  unknown: 'bg-[var(--chip-bg)] text-[var(--text-2)]',
} as const

export function DelayBadge({
  delay,
  alive = true,
  className,
  prefix = false,
}: {
  delay: number | undefined | null
  alive?: boolean
  className?: string
  prefix?: boolean
}) {
  const tone = delayTone(delay, alive)
  return (
    <span
      className={cn(
        'coui-tabular inline-flex h-6 flex-none items-center gap-1 rounded-full px-2 text-[12px] leading-none font-medium',
        DELAY_STYLES[tone],
        className,
      )}
    >
      {prefix ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {delayLabel(delay, alive)}
    </span>
  )
}

export function TypeBadge({
  type,
  className,
}: {
  type: string | undefined
  className?: string
}) {
  const normalized = (type ?? '').toLowerCase()
  const tone: Tone = ['direct', 'pass'].includes(normalized)
    ? 'accent'
    : normalized.startsWith('reject')
      ? 'danger'
      : ['selector', 'urltest', 'fallback'].includes(normalized)
        ? 'info'
        : ['loadbalance', 'relay'].includes(normalized)
          ? 'violet'
          : 'neutral'
  return (
    <SoftBadge tone={tone} className={cn('px-1.5 text-[11px]', className)}>
      {shortProxyType(type)}
    </SoftBadge>
  )
}

export function LevelBadge({ level }: { level: string }) {
  const normalized = level.toLowerCase()
  const tone: Tone =
    normalized === 'error'
      ? 'danger'
      : normalized === 'warning' || normalized === 'warn'
        ? 'warning'
        : normalized === 'debug'
          ? 'violet'
          : normalized === 'info'
            ? 'info'
            : 'neutral'
  const label =
    normalized === 'warning' || normalized === 'warn'
      ? 'WARN'
      : normalized === 'error'
        ? 'ERROR'
        : normalized === 'debug'
          ? 'DEBUG'
          : normalized === 'info'
            ? 'INFO'
            : normalized.toUpperCase()
  return (
    <SoftBadge tone={tone} className="w-[52px] justify-center px-1 font-mono text-[11px] tracking-[0.04em]">
      {label}
    </SoftBadge>
  )
}
