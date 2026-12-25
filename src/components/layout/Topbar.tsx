import { useEffect, useRef, useState } from 'react'
import { Popover as BasePopover } from '@base-ui/react/popover'
import { Bell, ChevronRight, Menu, Moon, Search, Sun } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { IconButton } from '@/components/shared/Controls'
import { useAppearance } from '@/context/appearance'
import { useMihomoCore, useMihomoStream } from '@/context/mihomo'
import { usePageChrome } from '@/context/page-chrome'
import { formatClock } from '@/lib/format'
import { cn } from '@/lib/utils'

function StreamPill() {
  const { client, streamStatus } = useMihomoCore()
  const isDemo = client?.kind === 'demo'
  const isLive = client?.kind === 'live'
  let label = '正在连接'
  let tone = 'info'
  if (isDemo) {
    label = '演示模式'
    tone = 'warning'
  } else if (isLive && streamStatus === 'open') {
    label = '实时在线'
    tone = 'success'
  } else if (isLive && (streamStatus === 'reconnecting' || streamStatus === 'fallback')) {
    label = '流重连中'
    tone = 'warning'
  } else if (isLive) {
    label = '控制器在线'
    tone = 'info'
  }
  return (
    <Link
      to="/settings"
      className={cn(
        'hidden h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium outline-none transition-colors sm:inline-flex',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        tone === 'success' && 'bg-[var(--success-soft)] text-[var(--success)]',
        tone === 'warning' && 'bg-[var(--warning-soft)] text-[var(--warning)]',
        tone === 'info' && 'bg-[var(--chip-bg)] text-[var(--text-2)]',
      )}
    >
      <span
        className={cn(
          'status-dot',
          tone === 'success'
            ? 'bg-[var(--success)]'
            : tone === 'warning'
              ? 'bg-[var(--warning)]'
              : 'bg-[var(--info)]',
        )}
      />
      {label}
    </Link>
  )
}

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const { logs } = useMihomoStream()
  const alerts = logs
    .filter((entry) => ['warning', 'warn', 'error'].includes(entry.level.toLowerCase()))
    .slice(0, 6)

  return (
    <BasePopover.Root open={open} onOpenChange={setOpen}>
      <BasePopover.Trigger
        aria-label="最近告警"
        className="relative inline-flex size-11 flex-none items-center justify-center rounded-full border-none bg-transparent text-[var(--text-2)] outline-none transition-colors hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <Bell size={16} />
        {alerts.length > 0 ? (
          <span className="absolute top-1.5 right-1.5 grid min-w-3.5 place-items-center rounded-full bg-[var(--danger)] px-1 text-[9px] leading-[14px] font-semibold text-white">
            {Math.min(alerts.length, 9)}
          </span>
        ) : null}
      </BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-[100]"
        >
          <BasePopover.Popup className="coui-material-pop max-h-[calc(100dvh-84px)] w-[min(370px,calc(100vw-32px))] overflow-y-auto rounded-[24px] p-2 outline-none transition-[opacity,transform] duration-200 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <BasePopover.Title className="px-2 pt-1 pb-2 text-[16px] leading-[1.36] font-medium text-[var(--text-1)]">
              最近告警
            </BasePopover.Title>
            <BasePopover.Description className="px-2 pb-2 text-[13px] leading-[1.38] text-[var(--text-2)]">
              来自实时内核日志流
            </BasePopover.Description>
            <div className="max-h-[310px] space-y-1 overflow-y-auto">
              {alerts.length === 0 ? (
                <div className="rounded-[12px] bg-[var(--chip-bg)] px-4 py-7 text-center text-[13px] text-[var(--text-2)]">
                  暂无告警，运行状态良好
                </div>
              ) : (
                alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex gap-2.5 rounded-[12px] px-2.5 py-2 transition-colors hover:bg-[var(--hover-layer)]"
                  >
                    <span
                      className={cn(
                        'mt-1.5 size-1.5 flex-none rounded-full',
                        alert.level.toLowerCase() === 'error'
                          ? 'bg-[var(--danger)]'
                          : 'bg-[var(--warning)]',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-mono text-[12px] leading-[1.38] text-[var(--text-1)]">
                        {alert.message}
                      </p>
                      <p className="mt-1 text-[12px] text-[var(--text-3)]">
                        {alert.level.toUpperCase()} · {formatClock(alert.time)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <Link
              to="/logs"
              onClick={() => setOpen(false)}
              className="mt-1.5 flex h-10 items-center justify-center gap-1.5 rounded-[12px] bg-[var(--accent-soft)] text-[13px] font-medium text-[var(--accent-text)] transition-colors hover:brightness-95"
            >
              打开运行日志
              <ChevronRight size={13} />
            </Link>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

export function Topbar({
  onOpenMenu,
  onOpenCommand,
}: {
  onOpenMenu: () => void
  onOpenCommand: () => void
}) {
  const location = useLocation()
  const { resolvedTheme, toggleTheme, resolvedReduceMotion } = useAppearance()
  const { title, searchActive } = usePageChrome()
  const barRef = useRef<HTMLElement | null>(null)
  const isSettings = location.pathname === '/settings'

  useEffect(() => {
    const header = barRef.current
    if (!header) return
    if (searchActive) {
      header.style.setProperty('--coui-collapse', '1')
      return () => {
        header.style.removeProperty('--coui-collapse')
      }
    }
    let raf = 0
    const update = () => {
      raf = 0
      const expanded = Number.parseFloat(
        getComputedStyle(header).getPropertyValue('--coui-expanded'),
      )
      const range = Number.isFinite(expanded) ? expanded - 52 : 0
      const collapse =
        range <= 0 ? 1 : Math.min(Math.max(window.scrollY / range, 0), 1)
      header.style.setProperty('--coui-collapse', collapse.toFixed(3))
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (raf) cancelAnimationFrame(raf)
      header.style.removeProperty('--coui-collapse')
    }
  }, [searchActive, resolvedReduceMotion, isSettings])

  return (
    <header
      ref={barRef}
      data-settings={isSettings ? 'true' : undefined}
      data-searching={searchActive || undefined}
      className="coui-topbar coui-material -mx-4 gap-2 px-4 min-[600px]:-mx-6 min-[600px]:px-6 min-[840px]:-mx-10 min-[840px]:mb-4 min-[840px]:px-10"
    >
      <IconButton
        label="打开导航菜单"
        onClick={onOpenMenu}
        className="min-[840px]:hidden"
      >
        <Menu size={19} />
      </IconButton>
      <h1 className="coui-topbar__title min-w-0 truncate text-[var(--text-1)]">{title}</h1>

      <button
        type="button"
        onClick={onOpenCommand}
        aria-label="打开命令面板"
        className="hidden h-9 w-full max-w-[290px] items-center gap-2 rounded-full bg-[var(--chip-bg)] px-3.5 text-left text-[13px] text-[var(--text-2)] outline-none transition-colors hover:bg-[var(--hover-layer)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] min-[840px]:ml-4 min-[840px]:flex"
      >
        <Search size={14} className="flex-none text-[var(--text-3)]" />
        <span className="min-w-0 flex-1 truncate">搜索页面或操作…</span>
        <kbd className="flex-none rounded-md bg-[var(--chip-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-3)]">
          Ctrl K
        </kbd>
      </button>

      <div className="ml-auto flex flex-none items-center gap-1 sm:gap-2">
        <IconButton
          label="打开命令面板"
          onClick={onOpenCommand}
          className="min-[840px]:hidden"
        >
          <Search size={16} />
        </IconButton>
        <StreamPill />
        <NotificationBell />
        <IconButton
          label={resolvedTheme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
          onClick={toggleTheme}
        >
          {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </IconButton>
      </div>
    </header>
  )
}
