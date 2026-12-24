import { CircleDot, Radio, Sparkles } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { BrandLockup } from '@/components/brand/Logo'
import { useMihomoCore, useMihomoStream } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { NAV_GROUPS, NAV_ITEMS } from '@/lib/navigation'
import { cn } from '@/lib/utils'

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation()
  const { client, demoReason, streamStatus, controller } = useMihomoCore()
  const { logs } = useMihomoStream()
  const versionQuery = useMihomoQuery('version', { enabled: Boolean(client) })
  const isDemo = client?.kind === 'demo'
  const issueCount = logs.filter((entry) =>
    ['warning', 'warn', 'error'].includes(entry.level.toLowerCase()),
  ).length
  const online = client?.kind === 'live'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center px-2 pt-1 pb-4">
        <Link
          to="/"
          onClick={onNavigate}
          className="rounded-[12px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <BrandLockup />
        </Link>
      </div>

      <nav
        className="scrollbar-none min-h-0 flex-1 space-y-4 overflow-y-auto pb-3"
        aria-label="主导航"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group}>
            <p className="mb-1.5 px-3 text-[12px] leading-[1.38] font-medium text-[var(--text-3)]">
              {group}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const active = location.pathname === item.path
                const Icon = item.icon
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-12 items-center gap-3 rounded-[12px] px-3 text-[15px] leading-[1.36] outline-none transition-colors duration-150',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                      active
                        ? 'bg-[var(--chip-bg)] font-medium text-[var(--text-1)]'
                        : 'text-[var(--text-2)] hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)]',
                    )}
                  >
                    <Icon
                      size={18}
                      strokeWidth={active ? 2.1 : 1.9}
                      className={active ? 'text-[var(--accent-text)]' : 'text-[var(--text-3)]'}
                    />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <Link
        to="/settings"
        onClick={onNavigate}
        className="coui-inset group mt-2 block flex-none rounded-[16px] p-3 outline-none transition-colors hover:bg-[var(--hover-layer)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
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
      </Link>
    </div>
  )
}
