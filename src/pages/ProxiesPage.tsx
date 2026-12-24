import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  CircleOff,
  Filter,
  Gauge,
  Info,
  LockKeyhole,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { DelayBadge, SoftBadge, TypeBadge } from '@/components/shared/Badges'
import {
  EmptyState,
  ErrorPanel,
  IconButton,
  LoadingPanel,
  PlainSelect,
  Spinner,
} from '@/components/shared/Controls'
import { PageHeader } from '@/components/shared/PageHeader'
import { PageSearch } from '@/components/shared/PageSearch'
import { ProxyGlyph } from '@/components/shared/ProxyGlyph'
import { Button } from '@/components/ui/button'
import { useMihomoActions } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import { useWideLayout } from '@/hooks/useWideLayout'
import { DELAY_HEX, delayTone } from '@/lib/format'
import {
  groupTypeDescription,
  isGroup,
  isProxyAlive,
  isSelectableGroup,
  latestDelay,
  splitProxyName,
} from '@/lib/proxy'
import { cn } from '@/lib/utils'
import type { ProxyItem } from '@/types/mihomo'

function DelayBars({ proxy }: { proxy: ProxyItem }) {
  const recent = (proxy.history ?? []).slice(-10)
  const delays = recent.map((item) => item.delay).filter((delay) => typeof delay === 'number')
  if (delays.length === 0) {
    return (
      <div className="flex h-6 items-end gap-[3px]" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <span key={index} className="h-1 w-[3px] rounded-full bg-[var(--line)]" />
        ))}
      </div>
    )
  }
  const max = Math.max(...delays, 60)
  return (
    <div className="flex h-6 items-end gap-[3px]" title="最近延迟采样" aria-hidden="true">
      {delays.slice(-10).map((delay, index) => {
        const tone = delayTone(delay, delay > 0)
        const height = delay <= 0 ? 3 : Math.max(4, Math.round((Math.min(delay, max) / max) * 22))
        return (
          <span
            key={index}
            className="w-[3px] rounded-full opacity-80"
            style={{ height, backgroundColor: DELAY_HEX[tone] }}
          />
        )
      })}
    </div>
  )
}

export function ProxiesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const proxiesQuery = useMihomoQuery('proxies')
  const configQuery = useMihomoQuery('config')
  const { refresh } = useMihomoActions()
  const { testProxy, testGroup, selectProxy, clearProxyFixed } = useMihomoActions()
  const notify = useNotify()
  const wide = useWideLayout()
  const [selectedGroup, setSelectedGroup] = useState(() => searchParams.get('group') ?? '')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('default')
  const [pendingSelect, setPendingSelect] = useState<string | null>(null)
  const [pendingTest, setPendingTest] = useState<string | null>(null)
  const [testingGroup, setTestingGroup] = useState(false)
  const [clearingFixed, setClearingFixed] = useState(false)

  const proxyMap = useMemo(() => proxiesQuery.data ?? {}, [proxiesQuery.data])
  const mode = configQuery.data?.mode

  const groups = useMemo(() => {
    const all = Object.values(proxyMap).filter((proxy) => {
      if (!isGroup(proxy)) return false
      if (proxy.name === 'GLOBAL') return mode === 'global'
      if (proxy.name === 'DIRECT' || proxy.name === 'REJECT') return false
      return !proxy.hidden || ['selector', 'urltest', 'fallback', 'loadbalance', 'relay'].includes(proxy.type.toLowerCase())
    })
    const globalFirst = mode === 'global'
    return [...all].sort((a, b) => {
      if (globalFirst) {
        if (a.name === 'GLOBAL') return -1
        if (b.name === 'GLOBAL') return 1
      }
      return 0
    })
  }, [mode, proxyMap])

  const activeGroup = useMemo(
    () => groups.find((group) => group.name === selectedGroup) ?? groups[0] ?? null,
    [groups, selectedGroup],
  )

  useEffect(() => {
    if (!activeGroup) return
    if (selectedGroup !== activeGroup.name) {
      setSelectedGroup(activeGroup.name)
    }
  }, [activeGroup, selectedGroup])

  useEffect(() => {
    const queryGroup = searchParams.get('group')
    if (queryGroup && groups.some((group) => group.name === queryGroup) && queryGroup !== selectedGroup) {
      setSelectedGroup(queryGroup)
    }
  }, [groups, searchParams, selectedGroup])

  const chooseGroup = (name: string) => {
    setSelectedGroup(name)
    setSearch('')
    setSearchParams({ group: name }, { replace: true })
  }

  const members = useMemo(() => {
    if (!activeGroup || !Array.isArray(activeGroup.all)) return []
    const normalized = search.trim().toLowerCase()
    const items = activeGroup.all
      .map((name) => proxyMap[name] ?? null)
      .filter((proxy): proxy is ProxyItem => Boolean(proxy))
      .filter((proxy) => {
        if (!normalized) return true
        return `${proxy.name} ${proxy.type}`.toLowerCase().includes(normalized)
      })
    if (sort === 'delay-asc') {
      items.sort((a, b) => {
        const da = latestDelay(a) || Number.MAX_SAFE_INTEGER
        const db = latestDelay(b) || Number.MAX_SAFE_INTEGER
        return da - db
      })
    } else if (sort === 'delay-desc') {
      items.sort((a, b) => latestDelay(b) - latestDelay(a))
    } else if (sort === 'name') {
      items.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    } else if (sort === 'selected') {
      items.sort((a, b) => Number(b.name === activeGroup.now) - Number(a.name === activeGroup.now))
    }
    return items
  }, [activeGroup, proxyMap, search, sort])

  const activeCount = useMemo(
    () => members.filter((member) => isGroup(member) || isProxyAlive(member)).length,
    [members],
  )

  const handleSelect = async (memberName: string) => {
    if (!activeGroup || !isSelectableGroup(activeGroup)) return
    setPendingSelect(memberName)
    const ok = await selectProxy(activeGroup.name, memberName)
    setPendingSelect(null)
    if (ok) notify.success('出口已切换', `${activeGroup.name} → ${memberName}`)
  }

  const handleTestGroup = async () => {
    if (!activeGroup) return
    setTestingGroup(true)
    const result = await testGroup(activeGroup.name)
    setTestingGroup(false)
    if (result) {
      const count = Object.keys(result).length
      notify.success('测速完成', `${activeGroup.name} 内 ${count} 个节点已更新延迟`)
    }
  }

  const handleTestSingle = async (name: string) => {
    setPendingTest(name)
    const delay = await testProxy(name)
    setPendingTest(null)
    if (delay !== null) {
      if (delay > 0) notify.success('节点可用', `${name} · ${Math.round(delay)} ms`)
      else notify.info('延迟测试完成', `${name} 未返回有效延迟（直连或拒绝策略）`)
    }
  }

  const handleClearFixed = async () => {
    if (!activeGroup) return
    setClearingFixed(true)
    const ok = await clearProxyFixed(activeGroup.name)
    setClearingFixed(false)
    if (ok) notify.success('已恢复自动调度', `${activeGroup.name} 将重新按策略自动选择出口`)
  }

  if (proxiesQuery.isLoading) {
    return (
      <div>
        <PageHeader title="代理节点" description="正在读取策略组与节点信息…" />
        <div className={cn('grid items-start gap-4', wide ? 'grid-cols-[272px_minmax(0,1fr)]' : 'grid-cols-1')}>
          <LoadingPanel rows={6} />
          <LoadingPanel rows={7} />
        </div>
      </div>
    )
  }

  if (proxiesQuery.isError) {
    return (
      <div>
        <PageHeader title="代理节点" description="策略组切换与节点延迟检测" />
        <ErrorPanel
          message={proxiesQuery.error?.message ?? '无法获取代理节点，请检查内核连接状态。'}
          onRetry={() => void refresh(['proxies', 'proxyProviders'])}
        />
      </div>
    )
  }

  const groupSelectable = isSelectableGroup(activeGroup)
  const nowProxy = activeGroup?.now ? proxyMap[activeGroup.now] : null

  return (
    <div>
      <PageHeader
        title="代理节点"
        description="按策略组切换出口节点、执行延迟检测，并观察每个节点的健康状态。"
        actions={
          <>
            <SoftBadge tone="accent" className="h-9 px-3">
              <ShieldCheck size={13} />
              {groups.length} 个策略组
            </SoftBadge>
            <IconButton label="刷新代理节点" onClick={() => void refresh(['proxies', 'proxyProviders'])}>
              <RefreshCw size={15} />
            </IconButton>
          </>
        }
      />

      <PageSearch
        value={search}
        onChange={setSearch}
        label="搜索节点"
        placeholder="搜索当前策略组内的节点…"
      />

      <div className={cn('grid items-start gap-4', wide ? 'grid-cols-[272px_minmax(0,1fr)]' : 'grid-cols-1')}>
        <aside className={cn('coui-card min-w-0 p-3', wide && 'sticky top-[120px]')}>
          <div className="flex items-center justify-between px-2 pt-1.5 pb-2.5">
            <div>
              <p className="text-[13px] font-[550] text-[var(--text-1)]">策略组</p>
              <p className="mt-0.5 text-[12px] text-[var(--text-3)]">选择要管理的出站策略</p>
            </div>
            <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Filter size={14} />
            </span>
          </div>
          <div
            className={cn(
              wide
                ? 'max-h-[calc(100dvh-210px)] space-y-1 overflow-y-auto'
                : 'scrollbar-none flex gap-2 overflow-x-auto pb-0.5',
            )}
          >
            {groups.map((group) => {
              const active = group.name === activeGroup?.name
              const current = group.now ? proxyMap[group.now] : null
              return (
                <button
                  key={group.name}
                  type="button"
                  onClick={() => chooseGroup(group.name)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[12px] px-2.5 py-2.5 text-left outline-none transition-colors duration-150',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                    wide ? 'w-full min-w-0' : 'min-w-[210px] flex-none',
                    active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--hover-layer)]',
                  )}
                >
                  <ProxyGlyph proxy={group} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'truncate text-[13px] font-[550]',
                          active ? 'text-[var(--accent-text)]' : 'text-[var(--text-1)]',
                        )}
                      >
                        {group.name}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--text-3)]">
                      <span>{group.all?.length ?? 0} 项</span>
                      <span>·</span>
                      <span className="truncate">{current?.name ?? group.now ?? '自动'}</span>
                    </span>
                  </span>
                  {active ? <span className="status-dot bg-[var(--accent)]" /> : null}
                </button>
              )
            })}
          </div>
        </aside>

        <div className="min-w-0">
          {!activeGroup ? (
            <div className="coui-card">
              <EmptyState
                icon={<CircleOff size={20} />}
                title="没有可用的策略组"
                description="当前配置中未发现任何代理策略组。请检查 mihomo 配置并重新加载。"
              />
            </div>
          ) : (
            <>
              <section className="coui-card mb-4 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <ProxyGlyph proxy={activeGroup} size="lg" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words text-[18px] leading-[1.36] font-[550] text-[var(--text-1)]">
                          {activeGroup.name}
                        </h2>
                        <TypeBadge type={activeGroup.type} />
                        {activeGroup.fixed ? (
                          <SoftBadge tone="warning">已固定出口</SoftBadge>
                        ) : activeGroup.type.toLowerCase() === 'urltest' || activeGroup.type.toLowerCase() === 'fallback' ? (
                          <SoftBadge tone="success">自动调度</SoftBadge>
                        ) : null}
                      </div>
                      <p className="mt-1.5 max-w-xl break-words text-[13px] leading-[1.38] text-[var(--text-2)]">
                        {groupTypeDescription(activeGroup.type)}
                        {activeGroup.testUrl ? ` · 测速地址 ${activeGroup.testUrl.replace(/^https?:\/\//, '')}` : ''}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-2)]">
                        <span>当前出口</span>
                        {nowProxy ? (
                          <>
                            <span className="break-words font-medium text-[var(--text-1)]">{nowProxy.name}</span>
                            {!isGroup(nowProxy) && nowProxy.type.toLowerCase() !== 'direct' ? (
                              <DelayBadge delay={latestDelay(nowProxy)} alive={nowProxy.alive !== false} prefix />
                            ) : null}
                          </>
                        ) : (
                          <span className="font-medium text-[var(--text-1)]">{activeGroup.now ?? '自动'}</span>
                        )}
                        <span className="text-[var(--text-3)]">· {activeCount}/{members.length} 项可用</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-none flex-wrap items-center gap-2">
                    {activeGroup.fixed ? (
                      <Button
                        variant="default"
                        size="md"
                        onClick={() => void handleClearFixed()}
                        disabled={clearingFixed}
                      >
                        {clearingFixed ? <Spinner /> : <RotateCcw size={14} />}
                        恢复自动
                      </Button>
                    ) : null}
                    <Button
                      variant="accent"
                      size="md"
                      onClick={() => void handleTestGroup()}
                      disabled={testingGroup}
                    >
                      {testingGroup ? <Spinner className="text-white" /> : <Zap size={14} />}
                      {testingGroup ? '测速中…' : '测试策略组延迟'}
                    </Button>
                  </div>
                </div>

                {!groupSelectable ? (
                  <div className="mt-4 flex items-start gap-2.5 rounded-[12px] bg-[var(--info-soft)] px-3.5 py-2.5 text-[13px] leading-[1.38] text-[var(--text-2)]">
                    <LockKeyhole size={14} className="mt-0.5 flex-none text-[var(--info)]" />
                    <span>
                      该策略组由内核自动调度（{activeGroup.type}），不支持手动切换节点；仍可执行延迟检测以观察各节点质量。
                    </span>
                  </div>
                ) : null}
              </section>

              <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="hidden items-center gap-1.5 text-[12px] text-[var(--text-3)] sm:inline-flex">
                  <Info size={12} />
                  点击卡片即可切换出口
                </span>
                <PlainSelect
                  ariaLabel="节点排序"
                  value={sort}
                  onChange={setSort}
                  className="w-full sm:w-[148px]"
                  options={[
                    { value: 'default', label: '默认顺序' },
                    { value: 'selected', label: '当前出口优先' },
                    { value: 'delay-asc', label: '延迟从低到高' },
                    { value: 'delay-desc', label: '延迟从高到低' },
                    { value: 'name', label: '按名称排序' },
                  ]}
                />
              </div>

              {members.length === 0 ? (
                <div className="coui-card">
                  <EmptyState
                    icon={<Search size={20} />}
                    title="未找到匹配的节点"
                    description={search ? `没有名称或类型包含“${search}”的节点，试试其他关键词。` : '这个策略组目前没有可展示的候选项。'}
                    action={
                      search ? (
                        <Button variant="default" size="sm" onClick={() => setSearch('')}>
                          清空搜索
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 min-[1100px]:grid-cols-2 min-[1560px]:grid-cols-3">
                  {members.map((member) => {
                    const selected = activeGroup.now === member.name
                    const memberIsGroup = isGroup(member)
                    const alive = isProxyAlive(member)
                    const delay = latestDelay(member)
                    const testing = pendingTest === member.name
                    const selecting = pendingSelect === member.name
                    const isDirect = member.type.toLowerCase() === 'direct'
                    const isReject = member.type.toLowerCase().startsWith('reject')
                    const parts = splitProxyName(member.name)
                    const canTest = !memberIsGroup && !isDirect && !isReject

                    return (
                      <article
                        key={member.name}
                        className={cn(
                          'coui-card group relative flex min-w-0 flex-col p-4 transition-colors duration-200',
                          selected && 'ring-2 ring-[var(--accent)]',
                          !groupSelectable && 'opacity-85',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <ProxyGlyph proxy={member} size="md" />
                          <div className="min-w-0 flex-1">
                            <p
                              className="break-words text-[14px] leading-snug font-medium text-[var(--text-1)]"
                              title={member.name}
                            >
                              {parts.title || member.name}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <TypeBadge type={member.type} />
                              {member.udp ? (
                                <SoftBadge tone="neutral" className="h-5 px-1.5 text-[11px]">
                                  UDP
                                </SoftBadge>
                              ) : null}
                              {member.tfo ? (
                                <SoftBadge tone="neutral" className="h-5 px-1.5 text-[11px]">
                                  TFO
                                </SoftBadge>
                              ) : null}
                            </div>
                          </div>
                          {selected ? (
                            <span className="grid size-6 flex-none place-items-center rounded-full bg-[var(--accent)] text-white">
                              <Check size={13} strokeWidth={2.6} />
                            </span>
                          ) : null}
                        </div>

                        <div className="coui-inset mt-3.5 flex items-center justify-between gap-2 px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="text-[12px] font-medium text-[var(--text-3)]">
                              {memberIsGroup ? '当前指向' : '实时延迟'}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              {memberIsGroup ? (
                                <span className="truncate text-[13px] font-medium text-[var(--text-1)]">
                                  {member.now ?? '自动选择'}
                                </span>
                              ) : alive ? (
                                <DelayBadge delay={delay} alive prefix />
                              ) : (
                                <DelayBadge delay={delay} alive={false} prefix />
                              )}
                            </div>
                          </div>
                          {memberIsGroup ? (
                            <SoftBadge tone="info" className="max-w-[110px] truncate">
                              {member.all?.length ?? 0} 个节点
                            </SoftBadge>
                          ) : (
                            <DelayBars proxy={member} />
                          )}
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            variant={!selected && groupSelectable ? 'accent' : 'default'}
                            size="sm"
                            disabled={!groupSelectable || selecting}
                            onClick={() => void handleSelect(member.name)}
                            className="h-9 min-w-0 flex-1 text-[13px]"
                          >
                            {selecting ? <Spinner /> : selected ? <Check size={13} /> : null}
                            {selecting ? '切换中…' : selected ? '当前使用中' : groupSelectable ? '设为出口' : '自动调度'}
                          </Button>
                          {canTest ? (
                            <IconButton
                              label={`测试 ${member.name} 延迟`}
                              title="单独测试延迟"
                              disabled={testing}
                              onClick={(event) => {
                                event.stopPropagation()
                                void handleTestSingle(member.name)
                              }}
                              className="size-9 flex-none bg-[var(--chip-bg)]"
                            >
                              {testing ? <Spinner /> : <Gauge size={14} />}
                            </IconButton>
                          ) : null}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--text-3)]">
                <span>
                  数据来自 <code className="font-mono">/proxies</code>，切换会立即作用于后续连接。
                </span>
                <span>测速默认使用 gstatic generate_204 端点</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
