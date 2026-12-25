import { useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  CircleOff,
  Gauge,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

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
import { Input } from '@/components/ui/input'
import { ProxyGlyph } from '@/components/shared/ProxyGlyph'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogDismiss,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useMihomoActions } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import {
  isGroup,
  isProxyAlive,
  latestDelay,
  orderProxyGroups,
} from '@/lib/proxy'
import { cn } from '@/lib/utils'
import type { ProxyItem } from '@/types/mihomo'

export function ProxiesPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const trigger = useRef<HTMLButtonElement>(null)
  const proxies = useMihomoQuery('proxies')
  const config = useMihomoQuery('config').data
  const { refresh } = useMihomoActions()
  const proxyMap = proxies.data
  const groups = useMemo(() => {
    if (!proxyMap) return []
    const visible = Object.values(proxyMap).filter((item) =>
      isGroup(item) && !item.hidden && item.name !== 'DIRECT' && item.name !== 'REJECT' &&
      (item.name !== 'GLOBAL' || config?.mode === 'global'),
    )
    return orderProxyGroups(visible, config)
  }, [config, proxyMap])
  const selected = params.get('group')
  const active = selected ? groups.find(group => group.name === selected) : undefined
  const reload = () => void refresh(['proxies', 'proxyProviders', 'config'])

  return (
    <div>
      <PageHeader title="代理节点" description="选择策略组，查看候选节点、测速或切换出口。" actions={
        <>
          <SoftBadge tone="accent" className="h-9 px-3"><ShieldCheck size={13} />{groups.length} 个策略组</SoftBadge>
          <IconButton label="刷新代理节点" onClick={reload}><RefreshCw size={15} /></IconButton>
        </>
      } />
      {proxies.isLoading ? <LoadingPanel rows={6} /> : proxies.isError ? (
        <ErrorPanel message={proxies.error.message} onRetry={reload} />
      ) : groups.length === 0 ? (
        <EmptyState icon={<CircleOff size={20} />} title="没有可用的策略组" description="请检查 mihomo 配置并重新加载。" />
      ) : (
        <ul aria-label="策略组" className="grid gap-3 sm:grid-cols-2 min-[1200px]:grid-cols-3">
          {groups.map(group => (
            <li key={group.name} className="min-w-0">
              <button type="button" aria-haspopup="dialog" aria-label={group.name}
                className="coui-card flex w-full items-center gap-3 p-4 text-left hover:bg-[var(--hover-layer)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                onClick={event => {
                  trigger.current = event.currentTarget
                  setParams({ group: group.name }, { state: { fromGroupList: true } })
                }}>
                <ProxyGlyph proxy={group} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-[550]" title={group.name}>{group.name}</span>
                  <span className="mt-1 block truncate text-[13px] text-[var(--text-2)]" title={group.now}>
                    {group.fixed ? '已固定 · ' : ''}{group.now || '自动'}
                  </span>
                </span>
                <span className="text-[13px] text-[var(--text-2)]">{group.all?.length} 项</span>
                <ChevronRight size={16} className="text-[var(--text-3)]" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={isGroup(active)} onOpenChange={open => {
        if (open) return
        if (location.state?.fromGroupList) void navigate(-1)
        else setParams({}, { replace: true })
      }}>
        <DialogContent finalFocus={trigger} className="flex max-h-[calc(100dvh-48px)] flex-col overflow-hidden rounded-[28px] p-4 sm:p-6 min-[840px]:w-[720px] [@media(max-height:440px)]:overflow-y-auto">
          <DialogDismiss />
          {proxyMap && isGroup(active) && <NodePicker key={active.name} activeGroup={active} proxyMap={proxyMap} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function NodePicker({ activeGroup, proxyMap }: {
  activeGroup: ProxyItem & { all: string[] }
  proxyMap: Record<string, ProxyItem>
}) {
  const { testProxy, testGroup, selectProxy, clearProxyFixed } = useMihomoActions()
  const notify = useNotify()
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('default')
  const [pendingSelect, setPendingSelect] = useState<string | null>(null)
  const [pendingTest, setPendingTest] = useState<string | null>(null)
  const [testingGroup, setTestingGroup] = useState(false)
  const [clearingFixed, setClearingFixed] = useState(false)

  const needsProviders = useMemo(
    () => activeGroup.all.some(name => !Object.hasOwn(proxyMap, name)),
    [activeGroup, proxyMap],
  )
  const providers = useMihomoQuery('proxyProviders', { enabled: needsProviders })
  const providerNodes = useMemo(() => {
    const nodes = new Map<string, ProxyItem>()
    if (needsProviders && providers.data) {
      for (const provider of Object.values(providers.data)) {
        for (const node of provider.proxies) {
          if (!nodes.has(node.name)) nodes.set(node.name, node)
        }
      }
    }
    return nodes
  }, [needsProviders, providers.data])

  const members = useMemo(() => {
    const normalized = search.trim().toLowerCase()
    const items = activeGroup.all
      .map((name) => Object.hasOwn(proxyMap, name) ? proxyMap[name] : providerNodes.get(name))
      .filter((proxy): proxy is ProxyItem => proxy !== undefined && !proxy.hidden)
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
  }, [activeGroup, proxyMap, providerNodes, search, sort])

  const handleSelect = async (memberName: string) => {
    setPendingSelect(memberName)
    const ok = await selectProxy(activeGroup.name, memberName)
    setPendingSelect(null)
    if (ok) notify.success('出口已切换', `${activeGroup.name} → ${memberName}`)
  }

  const handleTestGroup = async () => {
    setTestingGroup(true)
    const result = await testGroup(activeGroup.name)
    setTestingGroup(false)
    if (result) {
      const count = Object.keys(result).length
      notify.success('测速完成', `${activeGroup.name} 内 ${count} 个节点已更新延迟`)
    }
  }

  const handleTestSingle = async (name: string, provider?: string) => {
    setPendingTest(name)
    const delay = await testProxy(name, provider)
    setPendingTest(null)
    if (delay !== null) {
      if (delay > 0) notify.success('节点可用', `${name} · ${Math.round(delay)} ms`)
      else notify.info('延迟测试完成', `${name} 未返回有效延迟（直连或拒绝策略）`)
    }
  }

  const handleClearFixed = async () => {
    setClearingFixed(true)
    const ok = await clearProxyFixed(activeGroup.name)
    setClearingFixed(false)
    if (ok) notify.success('已恢复自动调度', `${activeGroup.name} 将重新按策略自动选择出口`)
  }

  return (
    <>
      <DialogTitle className="pr-10 text-left [overflow-wrap:anywhere]">{activeGroup.name}</DialogTitle>
      <DialogDescription className="mt-1 truncate text-left" title={activeGroup.now}>
        {activeGroup.all.length} 个候选项 · {activeGroup.fixed ? '已固定' : '当前出口'}：{activeGroup.now || '自动'}
      </DialogDescription>
      <div className="my-3 flex flex-wrap items-center gap-2">
        <TypeBadge type={activeGroup.type} />
        {activeGroup.fixed && (
          <Button size="sm" onClick={handleClearFixed} disabled={clearingFixed || pendingSelect !== null}>
            {clearingFixed ? <Spinner /> : <RotateCcw size={14} />}恢复自动
          </Button>
        )}
        <Button size="sm" className="ml-auto" aria-label="测试策略组延迟" disabled={testingGroup} onClick={handleTestGroup}>
          {testingGroup ? <Spinner /> : <Zap size={14} />}整组测速
        </Button>
      </div>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_min(44%,160px)] gap-2">
        <Input type="search" aria-label="搜索节点" placeholder="搜索节点" start={<Search size={15} />}
          value={search} onChange={event => setSearch(event.target.value)} />
        <PlainSelect ariaLabel="节点排序" value={sort} onChange={setSort} options={[
          { value: 'default', label: '默认顺序' },
          { value: 'selected', label: '当前出口优先' },
          { value: 'delay-asc', label: '延迟从低到高' },
          { value: 'delay-desc', label: '延迟从高到低' },
          { value: 'name', label: '按名称排序' },
        ]} />
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain [@media(max-height:440px)]:shrink-0">
        {needsProviders && providers.isError && (
          <ErrorPanel message={providers.error.message} onRetry={() => void providers.refetch()} />
        )}
        {needsProviders && providers.isLoading && <LoadingPanel rows={3} />}
        {!members.length && !(needsProviders && (providers.isLoading || providers.isError)) && (
          <EmptyState icon={<Search size={20} />} title={search ? '未找到匹配的节点' : '暂无候选节点'}
            action={search ? <Button size="sm" onClick={() => setSearch('')}>清空搜索</Button> : undefined} />
        )}
        <ul aria-label="候选节点列表" className="divide-y divide-[var(--line)]">
          {members.map(member => {
            const selected = activeGroup.now === member.name
            const canTest = !isGroup(member) && !/^(direct$|reject)/i.test(member.type)
            return (
              <li key={member.name} className={cn('flex items-center pr-1', selected && 'rounded-xl bg-[var(--accent-soft)]')}>
                <button type="button" aria-pressed={selected} aria-label={member.name}
                  disabled={pendingSelect !== null || clearingFixed || selected && (activeGroup.type.toLowerCase() === 'selector' || !!activeGroup.fixed)}
                  onClick={() => void handleSelect(member.name)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--hover-layer)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium [overflow-wrap:anywhere]">{member.name}</span>
                    <span className="block truncate text-[12px] text-[var(--text-2)]">
                      {member.type}{isGroup(member) ? ` · ${member.now || '自动'}` : `${member.udp ? ' · UDP' : ''}${member.tfo ? ' · TFO' : ''}`}
                    </span>
                  </span>
                  {canTest && <DelayBadge delay={latestDelay(member)} alive={isProxyAlive(member)} prefix />}
                  {pendingSelect === member.name ? <Spinner /> : selected ? <Check size={17} className="text-[var(--accent-text)]" /> : null}
                </button>
                {canTest && (
                  <IconButton label={`测试 ${member.name} 延迟`} disabled={pendingTest !== null}
                    onClick={() => void handleTestSingle(member.name, member['provider-name'])}>
                    {pendingTest === member.name ? <Spinner /> : <Gauge size={16} />}
                  </IconButton>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
