import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  Bug,
  Check,
  CircleAlert,
  Copy,
  Eraser,
  Info,
  Pause,
  Play,
  ScrollText,
  Trash2,
  TriangleAlert,
} from 'lucide-react'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { LevelBadge } from '@/components/shared/Badges'
import {
  EmptyState,
  IconButton,
  NativeSwitch,
} from '@/components/shared/Controls'
import { PageHeader } from '@/components/shared/PageHeader'
import { PageSearch } from '@/components/shared/PageSearch'
import { Button } from '@/components/ui/button'
import { useMihomoCore, useMihomoStream } from '@/context/mihomo'
import { useNotify } from '@/hooks/useNotify'
import { formatClock, formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { LogEntry } from '@/types/mihomo'

type LogLevelFilter = 'all' | 'debug' | 'info' | 'warning' | 'error'

const LEVEL_META: Record<LogLevelFilter, { label: string; icon: typeof Info; color: string }> = {
  all: { label: '全部', icon: ScrollText, color: 'text-[var(--text-2)]' },
  debug: { label: '调试', icon: Bug, color: 'text-[var(--violet)]' },
  info: { label: '信息', icon: Info, color: 'text-[var(--info)]' },
  warning: { label: '警告', icon: TriangleAlert, color: 'text-[var(--warning)]' },
  error: { label: '错误', icon: CircleAlert, color: 'text-[var(--danger)]' },
}

function normalizedLevel(level: string): Exclude<LogLevelFilter, 'all'> {
  const value = level.toLowerCase()
  if (value === 'debug') return 'debug'
  if (value === 'warning' || value === 'warn') return 'warning'
  if (value === 'error') return 'error'
  return 'info'
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const normalized = query.trim()
  if (!normalized) return <>{text}</>
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'ig'))
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === normalized.toLowerCase() ? (
          <mark
            key={index}
            className="rounded-[3px] bg-[color-mix(in_srgb,var(--warning)_34%,transparent)] px-0.5 text-inherit"
          >
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  )
}

export function LogsPage() {
  const { client, streamStatus } = useMihomoCore()
  const { logs, clearLogs } = useMihomoStream()
  const notify = useNotify()
  const [level, setLevel] = useState<LogLevelFilter>('all')
  const [search, setSearch] = useState('')
  const [paused, setPaused] = useState(false)
  const [frozenLogs, setFrozenLogs] = useState<LogEntry[]>([])
  const [autoScroll, setAutoScroll] = useState(true)
  const [confirmClear, setConfirmClear] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLUListElement | null>(null)

  const sourceLogs = paused ? frozenLogs : logs
  const newWhilePaused = paused ? Math.max(0, logs.length - frozenLogs.length) : 0

  const stats = useMemo(() => {
    const counts: Record<Exclude<LogLevelFilter, 'all'>, number> = {
      debug: 0,
      info: 0,
      warning: 0,
      error: 0,
    }
    for (const entry of logs) counts[normalizedLevel(entry.level)] += 1
    return counts
  }, [logs])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return sourceLogs.filter((entry) => {
      const entryLevel = normalizedLevel(entry.level)
      if (level !== 'all' && entryLevel !== level) return false
      if (!query) return true
      return `${entry.message} ${entry.level}`.toLowerCase().includes(query)
    })
  }, [level, search, sourceLogs])

  const chronological = useMemo(() => [...filtered].reverse(), [filtered])

  useEffect(() => {
    if (!autoScroll || paused) return
    const node = scrollRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [autoScroll, chronological.length, level, paused, search])

  const togglePause = () => {
    if (paused) {
      setPaused(false)
      setFrozenLogs([])
    } else {
      setFrozenLogs([...logs])
      setPaused(true)
    }
  }

  const handleClear = () => {
    clearLogs()
    setFrozenLogs([])
    setPaused(false)
    setConfirmClear(false)
    notify.success('日志视图已清空', '后续到达的新日志仍会继续显示')
  }

  const handleExport = () => {
    const exportEntries = [...filtered].reverse()
    if (exportEntries.length === 0) {
      notify.info('没有可导出的日志', '请调整筛选条件后再试')
      return
    }
    const content = exportEntries
      .map(
        (entry) =>
          `[${formatDateTime(entry.time)}] [${entry.level.toUpperCase()}] ${entry.message}`,
      )
      .join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    anchor.href = url
    anchor.download = `mihomo-logs-${stamp}.log`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    notify.success('日志已导出', `共导出 ${exportEntries.length} 条当前筛选结果`)
  }

  const handleCopy = async (entry: LogEntry) => {
    try {
      await navigator.clipboard.writeText(entry.message)
      setCopiedId(entry.id)
      window.setTimeout(() => setCopiedId((current) => (current === entry.id ? null : current)), 1400)
    } catch {
      notify.error('复制失败', '当前浏览器环境不允许访问剪贴板')
    }
  }

  const streamLabel = paused
    ? '视图已暂停'
    : client?.kind === 'demo'
      ? '演示日志流'
      : streamStatus === 'open'
        ? '实时日志流'
        : streamStatus === 'reconnecting'
          ? '日志流重连中'
          : '等待日志流'
  const streamOnline = !paused && (client?.kind === 'demo' || streamStatus === 'open')

  return (
    <div>
      <PageHeader
        title="运行日志"
        description="实时接收内核日志，按级别与关键词筛选，支持暂停观察、复制与导出当前结果。"
        actions={
          <>
            <Button variant="default" size="md" onClick={handleExport}>
              <ArrowDownToLine size={14} />
              导出日志
            </Button>
            <IconButton label="清空日志视图" tone="danger" onClick={() => setConfirmClear(true)}>
              <Trash2 size={15} />
            </IconButton>
          </>
        }
      />

      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            { key: 'info', label: '信息日志', tone: 'info' },
            { key: 'debug', label: '调试日志', tone: 'violet' },
            { key: 'warning', label: '警告日志', tone: 'warning' },
            { key: 'error', label: '错误日志', tone: 'danger' },
          ] as const
        ).map((item) => {
          const meta = LEVEL_META[item.key]
          const Icon = meta.icon
          const toneClass = {
            info: 'bg-[var(--info-soft)] text-[var(--info)]',
            violet: 'bg-[var(--violet-soft)] text-[var(--violet)]',
            warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
            danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
          }[item.tone]
          const active = level === item.key
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => setLevel((current) => (current === item.key ? 'all' : item.key))}
              className={cn(
                'coui-card flex items-center gap-3 p-4 text-left outline-none transition-[outline-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                active
                  ? 'outline-2 outline-offset-2 outline-[var(--accent)]'
                  : 'hover:outline-2 hover:outline-offset-2 hover:outline-[var(--line)]',
              )}
            >
              <span className={cn('grid size-10 flex-none place-items-center rounded-[12px]', toneClass)}>
                <Icon size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-[12px] font-medium text-[var(--text-2)]">{item.label}</span>
                <span className="coui-tabular mt-0.5 block text-[24px] leading-none font-semibold text-[var(--text-1)]">
                  {stats[item.key]}
                </span>
              </span>
            </button>
          )
        })}
      </section>

      <PageSearch
        value={search}
        onChange={setSearch}
        label="搜索日志"
        placeholder="搜索日志内容，例如域名、IP 或规则…"
      />

      <section className="coui-card mb-4 flex flex-col gap-3 p-3.5 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(LEVEL_META) as LogLevelFilter[]).map((key) => {
            const meta = LEVEL_META[key]
            const Icon = meta.icon
            const count = key === 'all' ? logs.length : stats[key]
            const active = level === key
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setLevel(key)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--line)] bg-[var(--chip-bg)] text-[var(--text-2)] hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)]',
                )}
              >
                <Icon size={13} className={active ? undefined : meta.color} />
                {meta.label}
                <span className="coui-tabular font-mono text-[11px] opacity-65">{count}</span>
              </button>
            )
          })}
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto">
          <label className="inline-flex h-11 w-full items-center justify-between gap-3 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] px-4 text-[13px] font-medium text-[var(--text-2)] sm:w-auto sm:justify-start">
            自动滚动
            <NativeSwitch checked={autoScroll} onChange={setAutoScroll} label="自动滚动到底部" />
          </label>
          <Button
            variant={paused ? 'accent' : 'default'}
            size="md"
            className="w-full sm:w-auto"
            onClick={togglePause}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            {paused ? (newWhilePaused > 0 ? `继续接收（${newWhilePaused} 条新日志）` : '继续接收') : '暂停视图'}
          </Button>
        </div>
      </section>

      <section className="coui-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3 sm:px-5">
          <p className="text-[16px] font-medium text-[var(--text-1)]">日志记录</p>
          <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-3)]">
            <span>显示 {filtered.length} 条</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-2)]">
              <span
                className={cn(
                  'status-dot',
                  streamOnline ? 'bg-[var(--success)] text-[var(--success)]' : 'bg-[var(--warning)]',
                )}
              />
              {streamLabel}
            </span>
          </div>
        </div>

        <div className="relative">
          {chronological.length === 0 ? (
            <EmptyState
              icon={<ScrollText size={20} />}
              title={sourceLogs.length === 0 ? '日志流暂时为空' : '没有符合条件的日志'}
              description={
                sourceLogs.length === 0
                  ? '内核有新的运行事件时，会实时显示在这块终端中。'
                  : '尝试更换关键词或切换日志级别，或者清除筛选条件。'
              }
              action={
                sourceLogs.length > 0 ? (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => {
                      setSearch('')
                      setLevel('all')
                    }}
                  >
                    清除筛选条件
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul
              ref={scrollRef}
              aria-label="运行日志"
              className="flex h-[min(58vh,590px)] min-h-[380px] flex-col gap-0.5 overflow-y-auto px-2 py-2 font-mono text-[12px] [scrollbar-width:thin] sm:px-3"
            >
              {chronological.map((entry) => {
                const entryLevel = normalizedLevel(entry.level)
                const copied = copiedId === entry.id
                return (
                  <li
                    key={entry.id}
                    className={cn(
                      'flex items-start gap-2.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-[var(--hover-layer)]',
                      entryLevel === 'error' && 'bg-[color-mix(in_srgb,var(--danger-soft)_60%,transparent)]',
                      entryLevel === 'warning' && 'bg-[color-mix(in_srgb,var(--warning-soft)_45%,transparent)]',
                    )}
                  >
                    <span className="coui-tabular mt-[3px] w-[58px] flex-none text-[11px] text-[var(--text-3)]">
                      {formatClock(entry.time)}
                    </span>
                    <LevelBadge level={entry.level} />
                    <span className="min-w-0 flex-1 break-words text-[12px] leading-[1.65] whitespace-pre-wrap text-[var(--text-1)] [overflow-wrap:anywhere]">
                      <HighlightedText text={entry.message} query={search} />
                    </span>
                    <button
                      type="button"
                      aria-label="复制这条日志"
                      onClick={() => void handleCopy(entry)}
                      className="mt-0.5 grid size-9 flex-none place-items-center rounded-[10px] text-[var(--text-2)] transition-colors hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:size-8"
                    >
                      {copied ? <Check size={13} className="text-[var(--success)]" /> : <Copy size={13} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {paused ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
              <span className="coui-material-pop pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--warning)_28%,transparent)] px-3 py-1.5 text-[12px] font-medium text-[var(--warning)]">
                <Pause size={12} />
                视图已暂停{paused && newWhilePaused > 0 ? ` · 已缓存 ${newWhilePaused} 条新日志` : ''}
              </span>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] px-4 py-3 text-[12px] text-[var(--text-3)] sm:px-5">
          <span>最多保留最近 400 条日志；更早记录请导出后在本地查看</span>
          <span className="font-mono text-[11px]">
            UTF-8 · {client?.kind === 'demo' ? 'demo-engine' : 'mihomo-core'}
          </span>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="清空当前日志视图？"
        description="这会移除控制台里已收集的全部日志，但不会影响内核运行；后续产生的新日志仍会继续到达。"
        confirmLabel="清空日志"
        onConfirm={handleClear}
      >
        <div className="coui-inset flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] text-[var(--text-2)]">
          <Eraser size={15} className="flex-none text-[var(--warning)]" />
          当前共有 {logs.length} 条日志记录将被清除。
        </div>
      </ConfirmDialog>
    </div>
  )
}
