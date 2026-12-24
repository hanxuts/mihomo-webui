import { useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarClock,
  CheckCircle2,
  CloudDownload,
  Database,
  FileText,
  Layers,
  ListChecks,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

import { DelayBadge, SoftBadge, TypeBadge } from '@/components/shared/Badges'
import {
  EmptyState,
  ErrorPanel,
  IconButton,
  LoadingPanel,
  SegmentedControl,
  Spinner,
} from '@/components/shared/Controls'
import { PageHeader } from '@/components/shared/PageHeader'
import { PageSearch } from '@/components/shared/PageSearch'
import { ProviderGlyph, ProxyGlyph } from '@/components/shared/ProxyGlyph'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useMihomoActions } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import {
  formatBytes,
  formatCount,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  percent,
} from '@/lib/format'
import {
  latestDelay,
  providerNodeSummary,
  providerVehicleLabel,
  shortProxyType,
  subscriptionValues,
} from '@/lib/proxy'
import { cn } from '@/lib/utils'
import type { ProxyProvider, RuleProvider } from '@/types/mihomo'

type ProviderTab = 'proxy' | 'rule'

function SummaryStat({
  icon: Icon,
  label,
  value,
  suffix,
  tone,
}: {
  icon: typeof Server
  label: string
  value: string
  suffix?: string
  tone: 'accent' | 'info' | 'violet' | 'warning'
}) {
  const toneClass = {
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
    info: 'bg-[var(--info-soft)] text-[var(--info)]',
    violet: 'bg-[var(--violet-soft)] text-[var(--violet)]',
    warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  }[tone]
  return (
    <div className="coui-card flex min-w-0 items-center gap-3 p-4 sm:p-5">
      <span className={cn('grid size-10 flex-none place-items-center rounded-[12px]', toneClass)}>
        <Icon size={18} strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-medium text-[var(--text-2)]">{label}</p>
        <p className="coui-tabular mt-1 text-[20px] leading-none font-[550] text-[var(--text-1)]">
          {value}
          {suffix ? <span className="ml-1 text-[12px] font-medium text-[var(--text-2)]">{suffix}</span> : null}
        </p>
      </div>
    </div>
  )
}

function expirationInfo(rawExpire: number): { date: string; days: number } | null {
  if (!rawExpire) return null
  const ms = rawExpire < 10_000_000_000 ? rawExpire * 1000 : rawExpire
  return {
    date: formatDate(ms),
    days: Math.ceil((ms - Date.now()) / 86_400_000),
  }
}

function ProxyProviderCard({
  provider,
  pendingUpdate,
  pendingHealth,
  onUpdate,
  onHealthcheck,
  onInspect,
}: {
  provider: ProxyProvider
  pendingUpdate: boolean
  pendingHealth: boolean
  onUpdate: () => void
  onHealthcheck: () => void
  onInspect: () => void
}) {
  const summary = providerNodeSummary(provider)
  const sub = subscriptionValues(provider.subscriptionInfo)
  const hasSubscription = Boolean(provider.subscriptionInfo && sub.total > 0)
  const usedPercent = hasSubscription ? percent(sub.used, sub.total) : 0
  const expiration = hasSubscription ? expirationInfo(sub.expire) : null
  const vehicle = (provider.vehicleType ?? '').toLowerCase()
  const kind = vehicle === 'file' ? 'file' : 'http'

  return (
    <article className="coui-card flex h-full min-w-0 flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <ProviderGlyph kind={kind} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-words text-[16px] leading-[1.36] font-[550] text-[var(--text-1)]">
              {provider.name}
            </h3>
            <SoftBadge tone={kind === 'http' ? 'info' : 'accent'}>
              {kind === 'http' ? <CloudDownload size={11} /> : <FileText size={11} />}
              {providerVehicleLabel(provider.vehicleType, provider.type)}
            </SoftBadge>
          </div>
          <p className="mt-1 break-words text-[13px] leading-[1.38] text-[var(--text-2)]">
            {provider.behavior ? `${provider.behavior} 行为` : '代理集合'} · 更新于{' '}
            {formatRelativeTime(provider.updatedAt)}
          </p>
        </div>
        <div className="flex flex-none items-center gap-1">
          <IconButton
            label="健康检查"
            onClick={onHealthcheck}
            disabled={pendingHealth || pendingUpdate}
          >
            {pendingHealth ? <Spinner /> : <ShieldCheck size={16} />}
          </IconButton>
          <IconButton
            label="更新提供者"
            tone="accent"
            onClick={onUpdate}
            disabled={pendingUpdate || pendingHealth}
          >
            {pendingUpdate ? <Spinner /> : <RefreshCw size={16} />}
          </IconButton>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="coui-inset min-w-0 px-3 py-2.5">
          <p className="text-[12px] font-medium text-[var(--text-3)]">Nodes</p>
          <p className="coui-tabular mt-1 text-[18px] leading-none font-[550] text-[var(--text-1)]">
            {summary.total}
            <span className="ml-1 text-[12px] font-medium text-[var(--text-2)]">个</span>
          </p>
        </div>
        <div className="coui-inset min-w-0 px-3 py-2.5">
          <p className="text-[12px] font-medium text-[var(--text-3)]">Healthy</p>
          <p className="coui-tabular mt-1 text-[18px] leading-none font-[550] text-[var(--success)]">
            {summary.alive}
            <span className="ml-1 text-[12px] font-medium text-[var(--text-2)]">可用</span>
          </p>
        </div>
        <div className="coui-inset min-w-0 px-3 py-2.5">
          <p className="text-[12px] font-medium text-[var(--text-3)]">Updated</p>
          <p className="mt-1.5 break-words text-[12px] font-medium text-[var(--text-1)]">
            {formatDateTime(provider.updatedAt)}
          </p>
        </div>
      </div>

      {hasSubscription ? (
        <div className="coui-inset mt-4 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text-2)]">订阅流量</span>
            <span className="coui-tabular text-[13px] font-medium text-[var(--text-1)]">
              {formatBytes(sub.used)}{' '}
              <span className="font-normal text-[var(--text-3)]">/ {formatBytes(sub.total)}</span>
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text-1)_10%,transparent)]">
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-700',
                usedPercent > 88 ? 'bg-[var(--warning)]' : 'bg-[var(--accent)]',
              )}
              style={{ width: `${Math.max(3, usedPercent)}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-2)]">
            <span className="inline-flex items-center gap-1.5">
              <ArrowDownToLine size={11} className="text-[var(--accent-text)]" />
              下载 {formatBytes(sub.download)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ArrowUpFromLine size={11} className="text-[var(--info)]" />
              上传 {formatBytes(sub.upload)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-1)]">
              <CalendarClock size={11} className="text-[var(--violet)]" />
              {expiration ? `${expiration.date} 到期` : '长期有效'}
              {expiration ? (
                <span className={cn('font-medium', expiration.days < 14 ? 'text-[var(--warning)]' : 'text-[var(--text-2)]')}>
                  · {expiration.days > 0 ? `剩 ${expiration.days} 天` : '已到期'}
                </span>
              ) : null}
            </span>
          </div>
        </div>
      ) : (
        <div className="coui-inset mt-4 flex items-center gap-2.5 px-3.5 py-3 text-[13px] text-[var(--text-2)]">
          <CheckCircle2 size={15} className="flex-none text-[var(--accent-text)]" />
          本地文件或兼容提供者，不包含在线订阅配额与到期信息。
        </div>
      )}

      <div className="mt-4 flex items-center gap-2">
        <Button variant="default" size="md" className="min-w-0 flex-1" onClick={onInspect}>
          <Server size={14} />
          查看全部节点（{summary.total}）
        </Button>
        <Button
          variant="default"
          size="sm"
          className="h-11 flex-none px-4 text-[var(--accent-text)]"
          onClick={onUpdate}
          disabled={pendingUpdate}
        >
          {pendingUpdate ? <Spinner /> : <CloudDownload size={14} />}
          立即更新
        </Button>
      </div>
    </article>
  )
}

function RuleProviderCard({
  provider,
  pending,
  onUpdate,
}: {
  provider: RuleProvider
  pending: boolean
  onUpdate: () => void
}) {
  return (
    <article className="coui-card h-full min-w-0 p-4">
      <div className="flex items-start gap-3">
        <ProviderGlyph kind="rule" size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-words font-mono text-[14px] leading-[1.36] font-medium text-[var(--text-1)]">
              {provider.name}
            </h3>
            <SoftBadge tone="violet">{provider.behavior || 'classical'}</SoftBadge>
            <SoftBadge tone="neutral">{provider.format || 'yaml'}</SoftBadge>
          </div>
          <p className="mt-1.5 break-words text-[13px] leading-[1.38] text-[var(--text-2)]">
            {providerVehicleLabel(provider.vehicleType, provider.type)} · 更新于{' '}
            {formatRelativeTime(provider.updatedAt)}
          </p>
        </div>
        <IconButton
          label={`更新规则集 ${provider.name}`}
          tone="accent"
          onClick={onUpdate}
          disabled={pending}
        >
          {pending ? <Spinner /> : <RefreshCw size={16} />}
        </IconButton>
      </div>
      <div className="coui-inset mt-3.5 flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[var(--text-3)]">Rules</p>
          <p className="coui-tabular mt-1 text-[17px] leading-none font-[550] text-[var(--text-1)]">
            {formatCount(provider.ruleCount ?? 0)}
            <span className="ml-1 text-[12px] font-medium text-[var(--text-2)]">条规则</span>
          </p>
        </div>
        <div className="min-w-0 text-right">
          <p className="text-[12px] font-medium text-[var(--text-3)]">Updated</p>
          <p className="mt-1 break-words text-[12px] font-medium text-[var(--text-2)]">
            {formatDateTime(provider.updatedAt)}
          </p>
        </div>
      </div>
    </article>
  )
}

export function ProvidersPage() {
  const proxyProvidersQuery = useMihomoQuery('proxyProviders')
  const ruleProvidersQuery = useMihomoQuery('ruleProviders')
  const { refresh, updateProxyProvider, healthcheckProxyProvider, updateRuleProvider } = useMihomoActions()
  const notify = useNotify()
  const [tab, setTab] = useState<ProviderTab>('proxy')
  const [search, setSearch] = useState('')
  const [updatingProvider, setUpdatingProvider] = useState<string | null>(null)
  const [healthProvider, setHealthProvider] = useState<string | null>(null)
  const [updatingRuleProvider, setUpdatingRuleProvider] = useState<string | null>(null)
  const [updatingAll, setUpdatingAll] = useState(false)
  const [inspectProvider, setInspectProvider] = useState<ProxyProvider | null>(null)

  const proxyProviders = useMemo(
    () =>
      Object.values(proxyProvidersQuery.data ?? {}).filter(
        (provider) => (provider.vehicleType ?? '').toLowerCase() !== 'compatible',
      ),
    [proxyProvidersQuery.data],
  )
  const ruleProviders = useMemo(
    () => Object.values(ruleProvidersQuery.data ?? {}),
    [ruleProvidersQuery.data],
  )

  const totals = useMemo(() => {
    let nodes = 0
    let alive = 0
    for (const provider of proxyProviders) {
      const summary = providerNodeSummary(provider)
      nodes += summary.total
      alive += summary.alive
    }
    return {
      nodes,
      alive,
      rules: ruleProviders.reduce((sum, provider) => sum + Number(provider.ruleCount ?? 0), 0),
    }
  }, [proxyProviders, ruleProviders])

  const filteredProxyProviders = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return proxyProviders
    return proxyProviders.filter((provider) =>
      `${provider.name} ${provider.vehicleType ?? ''} ${provider.behavior ?? ''}`.toLowerCase().includes(query),
    )
  }, [proxyProviders, search])

  const filteredRuleProviders = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return ruleProviders
    return ruleProviders.filter((provider) =>
      `${provider.name} ${provider.behavior ?? ''} ${provider.format ?? ''}`.toLowerCase().includes(query),
    )
  }, [ruleProviders, search])

  const handleUpdateProvider = async (name: string) => {
    setUpdatingProvider(name)
    const ok = await updateProxyProvider(name)
    setUpdatingProvider(null)
    if (ok) notify.success('订阅已更新', `${name} 的节点列表已重新拉取`)
  }

  const handleHealthcheck = async (name: string) => {
    setHealthProvider(name)
    const ok = await healthcheckProxyProvider(name)
    setHealthProvider(null)
    if (ok) notify.success('健康检查完成', `${name} 内节点的延迟结果已刷新`)
  }

  const handleUpdateRuleProvider = async (name: string) => {
    setUpdatingRuleProvider(name)
    const ok = await updateRuleProvider(name)
    setUpdatingRuleProvider(null)
    if (ok) notify.success('规则集已更新', `${name} 已从来源重新拉取`)
  }

  const handleUpdateAll = async () => {
    setUpdatingAll(true)
    if (tab === 'proxy') {
      const names = proxyProviders.map((provider) => provider.name)
      const results = await Promise.all(names.map((name) => updateProxyProvider(name)))
      const okCount = results.filter(Boolean).length
      if (okCount > 0) notify.success('批量更新完成', `已更新 ${okCount}/${names.length} 个代理提供者`)
    } else {
      const names = ruleProviders.map((provider) => provider.name)
      const results = await Promise.all(names.map((name) => updateRuleProvider(name)))
      const okCount = results.filter(Boolean).length
      if (okCount > 0) notify.success('批量更新完成', `已更新 ${okCount}/${names.length} 个规则提供者`)
    }
    setUpdatingAll(false)
  }

  const loading = proxyProvidersQuery.isLoading || ruleProvidersQuery.isLoading
  const errored = proxyProvidersQuery.isError || ruleProvidersQuery.isError

  return (
    <div>
      <PageHeader
        title="资源中心"
        description="管理远程代理订阅、本地节点集合与规则集提供者，查看订阅配额与更新时间。"
        actions={
          <>
            <Button variant="accent" size="md" onClick={() => void handleUpdateAll()} disabled={updatingAll}>
              {updatingAll ? <Spinner /> : <Sparkles size={14} />}
              {updatingAll ? '正在批量更新…' : '更新全部'}
            </Button>
            <IconButton
              label="刷新资源列表"
              onClick={() => void refresh(['proxyProviders', 'ruleProviders'])}
            >
              <RefreshCw size={15} />
            </IconButton>
          </>
        }
      />

      <PageSearch
        value={search}
        onChange={setSearch}
        label="搜索提供者"
        placeholder={tab === 'proxy' ? '搜索订阅或本地集合…' : '搜索规则集名称或行为…'}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
        <SummaryStat icon={Server} label="代理提供者" value={String(proxyProviders.length)} suffix="个" tone="accent" />
        <SummaryStat
          icon={CheckCircle2}
          label="订阅节点总数"
          value={formatCount(totals.nodes)}
          suffix={`${totals.alive} 可用`}
          tone="info"
        />
        <SummaryStat icon={Database} label="规则提供者" value={String(ruleProviders.length)} suffix="个" tone="violet" />
        <SummaryStat icon={ListChecks} label="规则集包含条目" value={formatCount(totals.rules)} suffix="条" tone="warning" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="scrollbar-none max-w-full overflow-x-auto">
          <SegmentedControl
            value={tab}
            onChange={(next) => {
              setTab(next)
              setSearch('')
            }}
            ariaLabel="提供者类型"
            options={[
              { value: 'proxy', label: `代理提供者 ${proxyProviders.length}`, icon: <Server size={13} /> },
              { value: 'rule', label: `规则提供者 ${ruleProviders.length}`, icon: <Layers size={13} /> },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 min-[1000px]:grid-cols-2">
          <LoadingPanel rows={5} />
          <LoadingPanel rows={5} />
        </div>
      ) : errored ? (
        <ErrorPanel
          message={
            (proxyProvidersQuery.error ?? ruleProvidersQuery.error)?.message ??
            '无法读取提供者列表，请确认内核已启用对应的 provider。'
          }
          onRetry={() => void refresh(['proxyProviders', 'ruleProviders'])}
        />
      ) : tab === 'proxy' ? (
        filteredProxyProviders.length === 0 ? (
          <div className="coui-card">
            <EmptyState
              icon={<Layers size={20} />}
              title={search ? '没有匹配的代理提供者' : '尚未配置代理提供者'}
              description={
                search
                  ? '尝试更换搜索关键词，或清空搜索查看全部提供者。'
                  : '在 mihomo 配置中添加 proxy-providers 后，这里会显示订阅与节点集合。'
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[1000px]:grid-cols-2">
            {filteredProxyProviders.map((provider) => (
              <ProxyProviderCard
                key={provider.name}
                provider={provider}
                pendingUpdate={updatingProvider === provider.name}
                pendingHealth={healthProvider === provider.name}
                onUpdate={() => void handleUpdateProvider(provider.name)}
                onHealthcheck={() => void handleHealthcheck(provider.name)}
                onInspect={() => setInspectProvider(provider)}
              />
            ))}
          </div>
        )
      ) : filteredRuleProviders.length === 0 ? (
        <div className="coui-card">
          <EmptyState
            icon={<Layers size={20} />}
            title={search ? '没有匹配的规则提供者' : '尚未配置规则提供者'}
            description={
              search
                ? '尝试更换搜索关键词，或清空搜索查看全部规则集。'
                : '在 mihomo 配置中添加 rule-providers 后，这里会显示规则集与条目数量。'
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[1000px]:grid-cols-2 2xl:grid-cols-3">
          {filteredRuleProviders.map((provider) => (
            <RuleProviderCard
              key={provider.name}
              provider={provider}
              pending={updatingRuleProvider === provider.name}
              onUpdate={() => void handleUpdateRuleProvider(provider.name)}
            />
          ))}
        </div>
      )}

      <Dialog open={Boolean(inspectProvider)} onOpenChange={(open) => !open && setInspectProvider(null)}>
        <DialogContent className="min-[840px]:w-[720px]">
          {inspectProvider ? (
            <>
              <div className="flex items-center gap-3 pr-10">
                <ProviderGlyph kind={inspectProvider.vehicleType?.toLowerCase() === 'file' ? 'file' : 'http'} size="md" />
                <div className="min-w-0">
                  <DialogTitle className="break-words text-left">{inspectProvider.name} · 节点列表</DialogTitle>
                  <DialogDescription className="text-left">
                    共 {inspectProvider.proxies.length} 个节点，最近更新于{' '}
                    {formatDateTime(inspectProvider.updatedAt)}
                  </DialogDescription>
                </div>
              </div>
              <ul
                aria-label="提供者节点"
                className="mt-4 max-h-[min(56vh,460px)] space-y-1 overflow-y-auto pr-1"
              >
                {inspectProvider.proxies.map((proxy) => {
                  const delay = latestDelay(proxy)
                  const alive = proxy.alive !== false
                  return (
                    <li
                      key={proxy.name}
                      className="flex min-w-0 items-center gap-3 rounded-[12px] bg-[var(--chip-bg)] px-3 py-2.5"
                    >
                      <ProxyGlyph proxy={proxy} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[13px] font-medium text-[var(--text-1)]">{proxy.name}</p>
                        <p className="mt-0.5 text-[12px] text-[var(--text-3)]">
                          {shortProxyType(proxy.type)}
                          {proxy.udp ? ' · 支持 UDP' : ''}
                        </p>
                      </div>
                      <TypeBadge type={proxy.type} />
                      <DelayBadge delay={delay} alive={alive} prefix />
                    </li>
                  )
                })}
              </ul>
              <DialogActions>
                <Button variant="default" size="sm" onClick={() => setInspectProvider(null)}>
                  完成
                </Button>
              </DialogActions>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
