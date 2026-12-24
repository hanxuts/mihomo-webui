import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import {
  ArrowRight,
  Command,
  CornerDownLeft,
  DatabaseZap,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useAppearance } from '@/context/appearance'
import { useMihomoActions, useMihomoCore } from '@/context/mihomo'
import { useNotify } from '@/hooks/useNotify'
import { NAV_ITEMS, type NavItem } from '@/lib/navigation'
import { cn } from '@/lib/utils'

interface PaletteAction {
  id: string
  label: string
  hint: string
  keywords: string
  group: string
  icon: typeof Search
  run: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const { resolvedTheme, toggleTheme } = useAppearance()
  const { switchToDemo, client } = useMihomoCore()
  const { refreshAll } = useMihomoActions()
  const notify = useNotify()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  const goTo = useCallback(
    (item: NavItem) => {
      navigate(item.path)
      onOpenChange(false)
    },
    [navigate, onOpenChange],
  )

  const actions = useMemo<PaletteAction[]>(() => {
    const items: PaletteAction[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.path}`,
      label: item.label,
      hint: item.description,
      keywords: item.keywords,
      group: '页面导航',
      icon: item.icon,
      run: () => goTo(item),
    }))
    items.push(
      {
        id: 'action-theme',
        label: resolvedTheme === 'dark' ? '切换到浅色外观' : '切换到深色外观',
        hint: '即时切换当前主题，更多外观选项位于偏好设置',
        keywords: 'theme dark light 主题 深色 浅色 切换',
        group: '快捷操作',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        run: () => {
          toggleTheme()
          onOpenChange(false)
        },
      },
      {
        id: 'action-refresh',
        label: '刷新全部数据',
        hint: '重新拉取配置、节点、规则与连接快照',
        keywords: 'refresh reload 刷新 重载 重新加载',
        group: '快捷操作',
        icon: RefreshCw,
        run: () => {
          onOpenChange(false)
          void refreshAll().then(() =>
            notify.success('数据已刷新', '已重新拉取当前数据源的全部状态'),
          )
        },
      },
      {
        id: 'action-demo',
        label: '切换到演示数据',
        hint: '保留控制器配置，仅将数据源切换为本地模拟',
        keywords: 'demo mock 演示 模拟 数据',
        group: '快捷操作',
        icon: DatabaseZap,
        run: () => {
          switchToDemo()
          onOpenChange(false)
          notify.info('已切换到演示数据', '可在偏好设置中随时重新连接真实控制器')
        },
      },
    )
    return items
  }, [goTo, notify, onOpenChange, refreshAll, resolvedTheme, switchToDemo, toggleTheme])

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return actions
    const score = (action: PaletteAction): number => {
      const label = action.label.toLowerCase()
      const keywords = action.keywords.toLowerCase()
      const hint = action.hint.toLowerCase()
      if (label === normalized) return 0
      if (label.startsWith(normalized)) return 1
      if (label.includes(normalized)) return 2
      if (keywords.split(/\s+/).some((keyword) => keyword.startsWith(normalized))) return 3
      if (keywords.includes(normalized)) return 4
      if (hint.includes(normalized)) return 5
      return Number.POSITIVE_INFINITY
    }
    return actions
      .map((action, index) => ({ action, index, rank: score(action) }))
      .filter((entry) => Number.isFinite(entry.rank))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((entry) => entry.action)
  }, [actions, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    node?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const grouped = useMemo(() => {
    const groups: Array<{ group: string; entries: Array<PaletteAction & { flatIndex: number }> }> = []
    let flatIndex = 0
    for (const action of filtered) {
      let bucket = groups.find((entry) => entry.group === action.group)
      if (!bucket) {
        bucket = { group: action.group, entries: [] }
        groups.push(bucket)
      }
      bucket.entries.push({ ...action, flatIndex: flatIndex++ })
    }
    return groups
  }, [filtered])

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (filtered.length ? (index + 1) % filtered.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) =>
        filtered.length ? (index - 1 + filtered.length) % filtered.length : 0,
      )
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const action = filtered[activeIndex]
      if (action) action.run()
    }
  }

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-200 bg-[var(--scrim)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <BaseDialog.Popup
          initialFocus={inputRef}
          className={cn(
            'coui-material-pop fixed top-[10vh] left-1/2 z-201 w-[min(620px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-[24px] outline-none',
            'transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.3,0,0.1,1)]',
            'data-[ending-style]:scale-[.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[.97] data-[starting-style]:opacity-0',
          )}
        >
          <BaseDialog.Title className="sr-only">命令面板</BaseDialog.Title>
          <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
            <span className="grid size-9 flex-none place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Search size={17} />
            </span>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="搜索页面、操作或关键词…"
              className="h-9 min-w-0 flex-1 border-none bg-transparent text-[16px] font-normal text-[var(--text-1)] outline-none placeholder:text-[var(--text-3)]"
              aria-label="搜索命令"
              autoComplete="off"
              spellCheck={false}
            />
            <kbd className="hidden rounded-md bg-[var(--chip-bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-3)] sm:inline-flex">
              ESC
            </kbd>
          </div>
          <div ref={listRef} className="max-h-[min(56vh,430px)] overflow-y-auto p-2">
            {grouped.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-[14px] font-medium text-[var(--text-1)]">没有找到匹配项</p>
                <p className="mt-1 text-[13px] text-[var(--text-2)]">
                  试试搜索“节点”“规则”“主题”或“设置”
                </p>
              </div>
            ) : (
              grouped.map((section) => (
                <div key={section.group} className="mb-1.5 last:mb-0">
                  <p className="px-2.5 pt-2 pb-1.5 text-[12px] leading-[1.38] font-medium text-[var(--text-3)]">
                    {section.group}
                  </p>
                  <div className="space-y-0.5">
                    {section.entries.map((action) => {
                      const Icon = action.icon
                      const active = activeIndex === action.flatIndex
                      return (
                        <button
                          key={action.id}
                          type="button"
                          data-index={action.flatIndex}
                          onMouseMove={() => setActiveIndex(action.flatIndex)}
                          onClick={action.run}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left outline-none transition-colors',
                            active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--hover-layer)]',
                          )}
                        >
                          <span
                            className={cn(
                              'grid size-9 flex-none place-items-center rounded-[10px] transition-colors',
                              active
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
                            )}
                          >
                            <Icon size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] leading-[1.38] font-medium text-[var(--text-1)]">
                              {action.label}
                            </span>
                            <span className="block truncate text-[12px] text-[var(--text-2)]">
                              {action.hint}
                            </span>
                          </span>
                          {active ? (
                            <ArrowRight size={14} className="flex-none text-[var(--accent-text)]" />
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="flex items-center justify-between border-t border-[var(--line)] px-4 py-2.5 text-[12px] text-[var(--text-3)]">
            <span className="inline-flex items-center gap-1.5">
              <Command size={11} />
              {client?.kind === 'live' ? '实时控制器' : '演示数据源'} · {filtered.length} 项可用
            </span>
            <span className="flex items-center gap-3">
              <span className="hidden items-center gap-1 sm:inline-flex">
                <kbd className="rounded border border-[var(--line)] px-1 font-mono">↑</kbd>
                <kbd className="rounded border border-[var(--line)] px-1 font-mono">↓</kbd>
                选择
              </span>
              <span className="inline-flex items-center gap-1">
                <CornerDownLeft size={11} />
                确认
              </span>
            </span>
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
