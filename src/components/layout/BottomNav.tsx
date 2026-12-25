import { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  CircleDot,
  House,
  MoreHorizontal,
  Radio,
  ScrollText,
  Settings2,
  Sparkles,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { BrandLockup } from '@/components/brand/Logo'
import { useAppearance } from '@/context/appearance'
import {
  Dialog,
  DialogContent,
  DialogDismiss,
  DialogTitle,
} from '@/components/ui/dialog'
import { useMihomoCore, useMihomoStream } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { BOTTOM_NAV_ITEMS, MORE_NAV_ITEMS } from '@/lib/navigation'
import { cn } from '@/lib/utils'

const NAV_ICONS: Record<string, LucideIcon> = {
  '/': House,
  '/proxies': Waypoints,
  '/logs': ScrollText,
  '/settings': Settings2,
}

function MoreSheet({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate: () => void
}) {
  const { client, demoReason, streamStatus, controller } = useMihomoCore()
  const { logs } = useMihomoStream()
  const versionQuery = useMihomoQuery('version', { enabled: Boolean(client) })
  const isDemo = client?.kind === 'demo'
  const issueCount = logs.filter((entry) =>
    ['warning', 'warn', 'error'].includes(entry.level.toLowerCase()),
  ).length
  const online = client?.kind === 'live'

  return (
    <>
      <DialogDismiss />
      <div className="pr-10">
        <BrandLockup compact />
      </div>
      <DialogTitle className="mt-4 text-left text-[20px]">更多</DialogTitle>

      <nav aria-label="更多页面" className="mt-4 space-y-1">
        {MORE_NAV_ITEMS.map((item) => {
          const active = pathname === item.path
          const Icon = item.icon
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-w-0 items-center gap-3 rounded-[16px] px-3 py-3 outline-none transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-1)] hover:bg-[var(--hover-layer)]',
              )}
            >
              <span
                className={cn(
                  'grid size-9 flex-none place-items-center rounded-[10px]',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
                )}
              >
                <Icon size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{item.label}</span>
                <span className="mt-0.5 block truncate text-[12px] text-[var(--text-3)]">
                  {item.description}
                </span>
              </span>
              <ChevronRight size={15} className="flex-none text-[var(--text-3)]" />
            </Link>
          )
        })}
      </nav>

      <div className="coui-inset mt-3 rounded-[16px] p-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'grid size-9 flex-none place-items-center rounded-[10px]',
              isDemo
                ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                : online
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
            )}
          >
            {isDemo ? <Sparkles size={16} /> : <Radio size={16} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[14px] leading-[1.38] font-medium text-[var(--text-1)]">
                {isDemo ? '演示数据模式' : 'Mihomo 控制器'}
              </span>
              <span
                className={cn(
                  'status-dot',
                  isDemo
                    ? 'bg-[var(--warning)]'
                    : streamStatus === 'open'
                      ? 'bg-[var(--success)]'
                      : 'bg-[var(--info)]',
                )}
              />
            </div>
            <p className="mt-0.5 font-mono text-[11px] break-all text-[var(--text-3)]">
              {isDemo ? 'localhost · mock stream' : controller.endpoint.replace(/^https?:\/\//, '')}
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-between border-t border-[var(--line)] pt-2.5 text-[12px] text-[var(--text-2)]">
          <span className="inline-flex items-center gap-1 font-mono">
            <CircleDot size={10} />
            {versionQuery.data?.version ?? 'v—'}
          </span>
          <span className={cn(issueCount > 0 && 'text-[var(--warning)]')}>
            {issueCount > 0 ? `${issueCount} 条告警` : '运行平稳'}
          </span>
        </div>
        {isDemo && demoReason ? (
          <p className="mt-2 line-clamp-2 text-[12px] leading-[1.38] text-[var(--text-3)]">
            {demoReason}
          </p>
        ) : null}
      </div>
    </>
  )
}

export function BottomNav() {
  const location = useLocation()
  const { resolvedReduceMotion } = useAppearance()
  const [moreOpen, setMoreOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const moreButtonRef = useRef<HTMLButtonElement>(null)
  const moreActive = MORE_NAV_ITEMS.some((item) => item.path === location.pathname)

  useEffect(() => {
    setMoreOpen(false)
    setHidden(false)
    let lastY = window.scrollY
    let raf = 0
    const update = () => {
      raf = 0
      const y = Math.max(window.scrollY, 0)
      const delta = y - lastY
      if (Math.abs(delta) < 10) return
      const nearBottom =
        y + window.innerHeight >= document.documentElement.scrollHeight - 32
      if (y <= 24 || nearBottom || delta < 0) setHidden(false)
      else setHidden(true)
      lastY = y
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', schedule, { passive: true })
    return () => {
      window.removeEventListener('scroll', schedule)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [location.pathname])

  return (
    <>
      <nav
        aria-label="主导航"
        data-hidden={hidden ? 'true' : undefined}
        data-reduce-motion={resolvedReduceMotion ? 'true' : undefined}
        inert={hidden || undefined}
        className="coui-bottom-nav coui-material-pop fixed inset-x-3 bottom-[calc(var(--bottom-nav-gap)+env(safe-area-inset-bottom))] z-40 mx-auto max-w-[560px] rounded-[32px] border border-[var(--line)] p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.22)]"
      >
        <div className="grid h-14 grid-cols-5">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const active = location.pathname === item.path
            const Icon = NAV_ICONS[item.path] ?? House
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-w-0 flex-col items-center justify-center gap-1 rounded-[12px] outline-none transition-colors',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]',
                  active
                    ? 'text-[var(--accent-text)]'
                    : 'text-[var(--text-2)] hover:text-[var(--text-1)]',
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.2 : 1.9} className="flex-none" />
                <span className="max-w-full truncate text-[11px] leading-none font-medium">
                  {item.label}
                </span>
              </Link>
            )
          })}
          <button
            ref={moreButtonRef}
            type="button"
            aria-label="更多"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            data-active={moreActive || undefined}
            onClick={() => setMoreOpen(true)}
            className={cn(
              'flex min-w-0 flex-col items-center justify-center gap-1 rounded-[12px] outline-none transition-colors',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]',
              moreActive
                ? 'text-[var(--accent-text)]'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)]',
            )}
          >
            <MoreHorizontal
              size={20}
              strokeWidth={moreActive ? 2.2 : 1.9}
              className="flex-none"
            />
            <span className="max-w-full truncate text-[11px] leading-none font-medium">更多</span>
          </button>
        </div>
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent finalFocus={moreButtonRef} className="text-left min-[840px]:w-[420px]">
          <MoreSheet pathname={location.pathname} onNavigate={() => setMoreOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
