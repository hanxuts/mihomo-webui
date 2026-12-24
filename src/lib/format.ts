const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

export function formatBytes(value: number | undefined | null, decimals?: number): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  if (value <= 0) return '0 B'
  const exponent = Math.max(
    0,
    Math.min(Math.floor(Math.log(value) / Math.log(1024)), BYTE_UNITS.length - 1),
  )
  const amount = value / 1024 ** exponent
  const digits = decimals ?? (exponent === 0 ? 0 : amount >= 100 ? 0 : amount >= 10 ? 1 : 2)
  return `${amount.toFixed(digits)} ${BYTE_UNITS[exponent]}`
}

export function splitSpeed(value: number | undefined | null): { value: string; unit: string } {
  if (value === undefined || value === null || Number.isNaN(value)) return { value: '—', unit: '' }
  if (value <= 0) return { value: '0', unit: 'B/s' }
  const exponent = Math.max(
    0,
    Math.min(Math.floor(Math.log(value) / Math.log(1024)), BYTE_UNITS.length - 1),
  )
  const amount = value / 1024 ** exponent
  const digits =
    exponent === 0
      ? amount < 10 && !Number.isInteger(amount)
        ? 1
        : 0
      : amount >= 100
        ? 1
        : 2
  return { value: amount.toFixed(digits), unit: `${BYTE_UNITS[exponent]}/s` }
}

export function formatSpeed(value: number | undefined | null): string {
  const speed = splitSpeed(value)
  return speed.unit ? `${speed.value} ${speed.unit}` : '—'
}

export function formatCount(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  if (Math.abs(value) >= 100_000_000) return `${(value / 100_000_000).toFixed(1)} 亿`
  if (Math.abs(value) >= 10_000) return `${(value / 10_000).toFixed(1)} 万`
  return new Intl.NumberFormat('zh-CN').format(value)
}

export function formatNumber(value: number | undefined | null, maximumFractionDigits = 0): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('zh-CN', { maximumFractionDigits }).format(value)
}

export type DelayTone = 'fast' | 'good' | 'slow' | 'bad' | 'unknown'

export function delayTone(delay: number | undefined | null, alive = true): DelayTone {
  if (!alive) return 'bad'
  if (delay === undefined || delay === null || delay <= 0) return 'bad'
  if (delay <= 90) return 'fast'
  if (delay <= 180) return 'good'
  if (delay <= 320) return 'slow'
  return 'bad'
}

export function delayLabel(delay: number | undefined | null, alive = true): string {
  if (!alive) return '不可用'
  if (delay === undefined || delay === null || delay <= 0) return '超时'
  return `${Math.round(delay)} ms`
}

export const DELAY_HEX: Record<DelayTone, string> = {
  fast: '#16b884',
  good: '#3b9eff',
  slow: '#f0a43a',
  bad: '#ef6461',
  unknown: '#9aa7b1',
}

export function toMillis(input: string | number | undefined | null): number {
  if (input === undefined || input === null || input === '') return 0
  if (typeof input === 'number') return input < 10_000_000_000 ? input * 1000 : input
  const numeric = Number(input)
  if (Number.isFinite(numeric)) return numeric < 10_000_000_000 ? numeric * 1000 : numeric
  const parsed = Date.parse(input)
  return Number.isNaN(parsed) ? 0 : parsed
}

export function formatRelativeTime(input: string | number | undefined | null): string {
  const time = toMillis(input)
  if (!time) return '未知'
  const diff = Date.now() - time
  if (diff < 0) return formatDateTime(time)
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`
  return formatDate(time)
}

export function formatDate(input: string | number | undefined | null): string {
  const time = toMillis(input)
  if (!time) return '—'
  const date = new Date(time)
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
}

export function formatDateTime(input: string | number | undefined | null): string {
  const time = toMillis(input)
  if (!time) return '—'
  const date = new Date(time)
  return `${formatDate(time)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function formatClock(input: number | string | Date): string {
  const date = input instanceof Date ? input : new Date(input)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`
}

export function formatShortClock(timestamp: number): string {
  const date = new Date(timestamp)
  return `${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`
}

export function formatDuration(startInput: string | number, now = Date.now()): string {
  const start = toMillis(startInput)
  if (!start) return '00:00'
  const totalSeconds = Math.max(0, Math.floor((now - start) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function percent(part: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.min(100, Math.max(0, (part / total) * 100))
}

export function getGreeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function modeLabel(mode: string | undefined): string {
  if (mode === 'global') return '全局模式'
  if (mode === 'direct') return '直连模式'
  return '规则模式'
}

export function modeShortLabel(mode: string | undefined): string {
  if (mode === 'global') return '全局'
  if (mode === 'direct') return '直连'
  return '规则'
}

export function maskSecret(secret: string): string {
  if (!secret) return '未设置'
  if (secret.length <= 4) return '••••'
  return `${secret.slice(0, 2)}••••${secret.slice(-2)}`
}

export function normalizeEndpoint(endpoint: string): string {
  const trimmed = endpoint.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `http://${trimmed}`
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}
