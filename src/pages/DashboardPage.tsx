import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronRight,
  Cpu,
  Gauge,
  Globe2,
  ListTree,
  Route,
  Zap,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { DelayBadge, LevelBadge, SoftBadge, TypeBadge } from '@/components/shared/Badges'
import { MiniBars, Sparkline } from '@/components/shared/Sparkline'
import { ProxyGlyph } from '@/components/shared/ProxyGlyph'
import { PageHeader } from '@/components/shared/PageHeader'
import { SegmentedControl, Spinner } from '@/components/shared/Controls'
import { Button } from '@/components/ui/button'
import { useAppearance } from '@/context/appearance'
import {
  useMihomoActions,
  useMihomoCore,
  useMihomoStream,
} from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import {
  formatBytes,
  formatClock,
  formatCount,
  formatSpeed,
  modeLabel,
  modeShortLabel,
  splitSpeed,
} from '@/lib/format'
import { groupTypeDescription, isGroup, latestDelay, splitProxyName } from '@/lib/proxy'
import { cn } from '@/lib/utils'
import type { ProxyItem, ProxyMode, RuleItem } from '@/types/mihomo'

const TrafficChart = lazy(() =>
  import('@/components/charts/TrafficChart').then((module) => ({ default: module.TrafficChart })),
)

interface ExitResolution {
  groupName: string | null
  chain: string[]
  node: ProxyItem | null
  label: string
}

function resolveExit(
  mode: ProxyMode | string | undefined,
  proxies: Record<string, ProxyItem>,
  rules: RuleItem[] = [],
): ExitResolution {
  if (mode === 'direct') {
    return {
      groupName: null,
      chain: ['DIRECT'],
      node: proxies.DIRECT ?? { name: 'DIRECT', type: 'Direct', alive: true },
      label: 'DIRECT',
    }
  }
  const fallbackTarget = rules
    .slice()
    .reverse()
    .find((rule) => rule.type.toUpperCase() === 'MATCH')?.proxy
  const preferredName = mode === 'global' ? 'GLOBAL' : fallbackTarget
  const entries = Object.values(proxies)
  let current = preferredName ? proxies[preferredName] : undefined
  if (!current && mode !== 'global') {
    current = entries.find(
      (item) =>
        isGroup(item) &&
        item.name !== 'GLOBAL' &&
        !item.hidden &&
        item.type.toLowerCase() === 'selector',
    )
  }
  if (!current) {
    return { groupName: null, chain: ['DIRECT'], node: proxies.DIRECT ?? null, label: 'DIRECT' }
  }
  if (!isGroup(current)) {
    return { groupName: null, chain: [current.name], node: current, label: current.name }
  }
  const topGroup = current.name
  const chain: string[] = []
  const visited = new Set<string>()
  let cursor: ProxyItem | undefined = current
  while (cursor && !visited.has(cursor.name)) {
    visited.add(cursor.name)
    chain.push(cursor.name)
    const nextName: string | undefined = isGroup(cursor)
      ? typeof cursor.now === 'string'
        ? cursor.now
        : cursor.all[0]
      : undefined
    if (!nextName) break
    const next: ProxyItem | undefined = proxies[nextName]
    if (!next) {
      chain.push(nextName)
      cursor = undefined
      break
    }
    cursor = next
  }
  const node = cursor && !isGroup(cursor) ? cursor : null
  return {
    groupName: topGroup,
    chain,
    node,
    label: node?.name ?? chain[chain.length - 1] ?? '未知',
  }
}

function SectionHeading({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[18px] leading-[1.36] font-[550] text-[var(--text-1)]">{title}</h2>
        {description ? (
          <p className="mt-0.5 break-words text-[13px] text-[var(--text-2)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex flex-none flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  )
}

function MetricCard({
  label,
  icon: Icon,
  children,
  footer,
}: {
  label: string
  icon: typeof Activity
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <article className="coui-card min-w-0 p-4">
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Icon size={15} strokeWidth={2.1} />
        </span>
        <span className="break-words text-[12px] font-medium text-[var(--text-2)]">{label}</span>
      </div>
      <div className="mt-3">{children}</div>
      <div className="mt-3 border-t border-[var(--line)] pt-2.5 text-[12px] break-words text-[var(--text-2)]">
        {footer}
      </div>
    </article>
  )
}

export function DashboardPage() {
  const { resolvedTheme, resolvedReduceMotion } = useAppearance()
  const { client, demoReason } = useMihomoCore()
  const { setMode, testGroup } = useMihomoActions()
  const { trafficHistory, currentTraffic, memory, logs } = useMihomoStream()
  const notify = useNotify()
  const configQuery = useMihomoQuery('config')
  const proxiesQuery = useMihomoQuery('proxies')
  const rulesQuery = useMihomoQuery('rules')
  const connectionsQuery = useMihomoQuery('connections')
  const [modePending, setModePending] = useState<ProxyMode | null>(null)
  const [testingAll, setTestingAll] = useState(false)
  const [memorySamples, setMemorySamples] = useState<number[]>([])

  const proxyMap = useMemo(() => proxiesQuery.data ?? {}, [proxiesQuery.data])
  const snapshot = connectionsQuery.data
  const connections = useMemo(() => snapshot?.connections ?? [], [snapshot])
  const mode = (configQuery.data?.mode as ProxyMode | undefined) ?? 'rule'
  const isDemo = client?.kind === 'demo'
  const exit = useMemo(
    () => resolveExit(mode, proxyMap, rulesQuery.data ?? []),
    [mode, proxyMap, rulesQuery.data],
  )

  const visibleGroups = useMemo(
    () =>
      Object.values(proxyMap).filter(
        (proxy) =>
          isGroup(proxy) &&
          proxy.name !== 'GLOBAL' &&
          !proxy.hidden &&
          proxy.name !== 'DIRECT' &&
          proxy.name !== 'REJECT',
      ),
    [proxyMap],
  )

  const selectableGroups = useMemo(
    () => visibleGroups.filter((group) => ['selector', 'urltest', 'fallback'].includes(group.type.toLowerCase())),
    [visibleGroups],
  )

  useEffect(() => {
    if (!memory.inuse) return
    setMemorySamples((previous) => [...previous.slice(-23), memory.inuse])
  }, [memory.inuse])

  const downSpark = useMemo(() => trafficHistory.slice(-28).map((point) => point.down), [trafficHistory])
  const upSpark = useMemo(() => trafficHistory.slice(-28).map((point) => point.up), [trafficHistory])
  const connectionBars = useMemo(
    () => connections.slice(0, 12).map((item) => Math.max(1, item.download + item.upload)),
    [connections],
  )
  const memorySpark = memorySamples.length >= 2 ? memorySamples : memory.inuse ? [memory.inuse, memory.inuse] : []
  const tcpCount = connections.filter((item) => item.metadata.network !== 'udp').length
  const udpCount = connections.length - tcpCount
  const now = new Date()
  const dateLabel = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · 周${'日一二三四五六'[now.getDay()]}`
  const memoryParts = formatBytes(memory.inuse, 0).split(' ')

  const handleMode = async (next: ProxyMode) => {
    if (next === mode) return
    setModePending(next)
    const ok = await setMode(next)
    setModePending(null)
    if (ok) notify.success(`已切换为${modeLabel(next)}`, '新的出站流量将立即应用该模式')
  }

  const handleTestAll = async () => {
    const targets = selectableGroups.slice(0, 5).map((group) => group.name)
    if (targets.length === 0) {
      notify.info('没有可测速的策略组')
      return
    }
    setTestingAll(true)
    const results = await Promise.all(targets.map((name) => testGroup(name)))
    setTestingAll(false)
    const successCount = results.filter(Boolean).length
    if (successCount > 0) {
      notify.success(`已完成 ${successCount} 个策略组测速`, '延迟结果已更新到各策略组')
    }
  }

  const downSplit = splitSpeed(currentTraffic.down)
  const upSplit = splitSpeed(currentTraffic.up)
  const exitParts = splitProxyName(exit.label)
  const topThreeGroups = visibleGroups.slice(0, 5)
  const dataSourceText = isDemo ? '当前展示由本地引擎生成的模拟数据，不代表真实内核状态。' : '所有操作均通过 mihomo 外部控制器实时生效。'

  return (
    <div className="min-w-0">
      <PageHeader
        title="网络运行"
        description={`当前以 ${modeLabel(mode)} 调度流量，出口为 ${exit.label}。 ${dataSourceText}`}
        actions={<span className="coui-tabular text-[12px] text-[var(--text-3)]">{dateLabel}</span>}
      />

      <section aria-label="网络状态" className="coui-card mb-4 min-w-0 p-4 sm:p-5">
        <SectionHeading title="网络状态" description="当前模式、数据源与出口" />
        <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="coui-inset min-w-0 p-3">
            <dt className="text-[12px] font-medium text-[var(--text-2)]">当前模式</dt>
            <dd className="mt-1 break-words text-[16px] font-medium text-[var(--text-1)]">{modeLabel(mode)}</dd>
          </div>
          <div className="coui-inset min-w-0 p-3">
            <dt className="text-[12px] font-medium text-[var(--text-2)]">数据源</dt>
            <dd className="mt-1 min-w-0">
              <SoftBadge tone={isDemo ? 'warning' : 'success'} dot>
                {isDemo ? '演示数据模式' : 'Mihomo 控制器已连接'}
              </SoftBadge>
              {isDemo && demoReason ? (
                <p className="mt-1.5 break-words text-[12px] text-[var(--text-3)]">{demoReason}</p>
              ) : null}
            </dd>
          </div>
          <div className="coui-inset min-w-0 p-3">
            <dt className="text-[12px] font-medium text-[var(--text-2)]">当前出口</dt>
            <dd className="mt-1 flex min-w-0 items-center gap-2">
              <ProxyGlyph
                proxy={exit.node}
                name={exit.label}
                type={exit.node?.type ?? 'Direct'}
                size="sm"
              />
              <span className="min-w-0 break-words text-[16px] font-medium text-[var(--text-1)]">{exit.label}</span>
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex min-w-0 flex-wrap items-center gap-3">
          <SegmentedControl
            value={mode}
            onChange={(value) => void handleMode(value)}
            ariaLabel="代理模式"
            options={[
              { value: 'rule', label: '规则', icon: <ListTree size={13} /> },
              { value: 'global', label: '全局', icon: <Globe2 size={13} /> },
              { value: 'direct', label: '直连', icon: <Route size={13} /> },
            ]}
          />
          <Button variant="accent" size="md" onClick={() => void handleTestAll()} disabled={testingAll}>
            {testingAll ? <Spinner /> : <Zap size={14} />}
            {testingAll ? '正在测速…' : '一键测速'}
          </Button>
          {modePending ? (
            <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-2)]">
              <Spinner className="text-[var(--accent)]" />
              正在应用{modeLabel(modePending)}
            </span>
          ) : null}
        </div>
      </section>

      <section aria-label="实时指标" className="mb-4 grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="实时下载"
          icon={ArrowDownToLine}
          footer={
            <span>
              累计下载 <strong className="coui-tabular font-medium text-[var(--text-1)]">{formatBytes(snapshot?.downloadTotal)}</strong>
            </span>
          }
        >
          <div className="flex min-w-0 items-end justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-1">
              <span className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)] sm:text-[30px]">
                {downSplit.value}
              </span>
              <span className="text-[12px] font-medium text-[var(--text-2)]">{downSplit.unit}</span>
            </div>
            <Sparkline
              values={downSpark}
              color="var(--accent)"
              width={98}
              height={36}
              className="hidden h-9 w-[98px] flex-none sm:block"
            />
          </div>
        </MetricCard>
        <MetricCard
          label="实时上传"
          icon={ArrowUpFromLine}
          footer={
            <span>
              累计上传 <strong className="coui-tabular font-medium text-[var(--text-1)]">{formatBytes(snapshot?.uploadTotal)}</strong>
            </span>
          }
        >
          <div className="flex min-w-0 items-end justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-1">
              <span className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)] sm:text-[30px]">
                {upSplit.value}
              </span>
              <span className="text-[12px] font-medium text-[var(--text-2)]">{upSplit.unit}</span>
            </div>
            <Sparkline
              values={upSpark}
              color="var(--success)"
              width={98}
              height={36}
              className="hidden h-9 w-[98px] flex-none sm:block"
            />
          </div>
        </MetricCard>
        <MetricCard
          label="活跃连接"
          icon={Activity}
          footer={
            <span>
              TCP <strong className="coui-tabular font-medium text-[var(--text-1)]">{tcpCount}</strong> · UDP{' '}
              <strong className="coui-tabular font-medium text-[var(--text-1)]">{udpCount}</strong>
            </span>
          }
        >
          <div className="flex min-w-0 items-end justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-1">
              <span className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)] sm:text-[30px]">
                {formatCount(connections.length)}
              </span>
              <span className="text-[12px] font-medium text-[var(--text-2)]">条</span>
            </div>
            <MiniBars
              values={connectionBars.length ? connectionBars : [2, 4, 3, 6, 4, 7, 5, 8]}
              color="var(--violet)"
              className="hidden h-9 w-[98px] flex-none sm:flex"
            />
          </div>
        </MetricCard>
        <MetricCard
          label="内存占用"
          icon={Cpu}
          footer={
            <span>
              数据源 <strong className="font-medium text-[var(--text-1)]">{isDemo ? '演示引擎' : '实时内核'}</strong>
              {memory.oslimit ? ` · 上限 ${formatBytes(memory.oslimit)}` : ''}
            </span>
          }
        >
          <div className="flex min-w-0 items-end justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-1">
              <span className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)] sm:text-[30px]">
                {memoryParts[0]}
              </span>
              <span className="text-[12px] font-medium text-[var(--text-2)]">{memoryParts[1] ?? 'B'}</span>
            </div>
            <Sparkline
              values={memorySpark}
              color="var(--amber)"
              width={98}
              height={36}
              className="hidden h-9 w-[98px] flex-none sm:block"
            />
          </div>
        </MetricCard>
      </section>

      <section className="mb-4 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
        <article className="coui-card min-w-0 p-4 sm:p-5 xl:col-span-8">
          <SectionHeading
            title="实时流量"
            description="最近 60 秒 · 每秒采样 · 单位自动换算"
            action={
              <div className="flex flex-wrap items-center gap-3 text-[12px] font-medium text-[var(--text-2)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 flex-none rounded-full bg-[var(--accent)]" />
                  下载 <span className="coui-tabular">{formatSpeed(currentTraffic.down)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 flex-none rounded-full bg-[var(--success)]" />
                  上传 <span className="coui-tabular">{formatSpeed(currentTraffic.up)}</span>
                </span>
              </div>
            }
          />
          <div className="mt-4 min-w-0">
            <Suspense fallback={<div className="skeleton-shimmer h-[272px] w-full rounded-[16px]" />}>
              <TrafficChart
                history={trafficHistory}
                theme={resolvedTheme}
                reduceMotion={resolvedReduceMotion}
                height={272}
              />
            </Suspense>
          </div>
        </article>

        <article className="coui-card flex min-w-0 flex-col p-4 sm:p-5 xl:col-span-4">
          <SectionHeading
            title="当前出口"
            description="按当前模式实时解析链路"
            action={<SoftBadge tone="accent">{modeShortLabel(mode)}</SoftBadge>}
          />
          <div className="mt-4 flex min-w-0 items-center gap-3.5">
            <ProxyGlyph
              proxy={exit.node}
              name={exit.label}
              type={exit.node?.type ?? 'Direct'}
              size="xl"
            />
            <div className="min-w-0 flex-1">
              <p className="break-words text-[18px] leading-[1.3] font-[550] text-[var(--text-1)]">
                {exitParts.title || exit.label}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <TypeBadge type={exit.node?.type ?? 'Direct'} />
                {exit.node?.type.toLowerCase() !== 'direct' && exit.node?.type.toLowerCase() !== 'reject' ? (
                  <DelayBadge delay={latestDelay(exit.node)} alive={exit.node?.alive !== false} prefix />
                ) : (
                  <SoftBadge tone="accent">无需代理</SoftBadge>
                )}
              </div>
            </div>
          </div>

          <div className="coui-inset mt-4 min-w-0 p-3.5">
            <p className="text-[12px] font-medium text-[var(--text-3)]">Routing chain</p>
            <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-2">
              {exit.chain.map((name, index) => (
                <span key={`${name}-${index}`} className="contents">
                  {index > 0 ? <ChevronRight size={13} className="flex-none text-[var(--text-3)]" /> : null}
                  <span
                    className={cn(
                      'max-w-full break-words rounded-full px-2.5 py-1 text-[12px] font-medium',
                      index === exit.chain.length - 1
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
                    )}
                  >
                    {name}
                  </span>
                </span>
              ))}
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-[var(--text-2)]">
              {mode === 'direct'
                ? '直连模式下所有流量绕过代理，直接由本地网络发出。'
                : mode === 'global'
                  ? '全局模式使用 GLOBAL 策略组中的当前选择处理所有连接。'
                  : '规则模式根据规则列表逐条匹配，并交由对应策略组选择出口。'}
            </p>
          </div>

          <div className="mt-auto grid grid-cols-1 gap-2 pt-4 sm:grid-cols-2">
            <Link
              to="/proxies"
              className="inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 text-[13px] font-medium text-white transition hover:brightness-105"
            >
              管理代理节点
              <ChevronRight size={13} className="flex-none" />
            </Link>
            <Link
              to="/connections"
              className="inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full bg-[var(--secondary-button)] px-3 text-[13px] font-medium text-[var(--text-1)] transition hover:bg-[var(--hover-layer)]"
            >
              查看连接
              <ChevronRight size={13} className="flex-none" />
            </Link>
          </div>
        </article>
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
        <article className="coui-card min-w-0 p-4 sm:p-5 xl:col-span-7">
          <SectionHeading
            title="策略组总览"
            description={`${visibleGroups.length} 个策略组正在参与分流`}
            action={
              <Link
                to="/proxies"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline"
              >
                全部节点
                <ChevronRight size={13} />
              </Link>
            }
          />
          <div className="mt-4 space-y-1">
            {topThreeGroups.length === 0 ? (
              <div className="coui-inset px-4 py-8 text-center text-[13px] text-[var(--text-2)]">
                暂无策略组数据
              </div>
            ) : (
              topThreeGroups.map((group) => {
                const selected = proxiesQuery.data?.[group.now ?? ''] ?? null
                const selectedDelay = isGroup(selected) ? 0 : latestDelay(selected)
                const selectedAlive = selected ? selected.alive !== false : true
                return (
                  <Link
                    key={group.name}
                    to={`/proxies?group=${encodeURIComponent(group.name)}`}
                    className="group flex min-w-0 items-center gap-3 rounded-[12px] px-2.5 py-2.5 transition hover:bg-[var(--hover-layer)]"
                  >
                    <ProxyGlyph proxy={group} size="md" />
                    <div className="min-w-0 flex-[0.9]">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <p className="min-w-0 break-words text-[13px] font-medium text-[var(--text-1)]">{group.name}</p>
                        <TypeBadge type={group.type} className="hidden sm:inline-flex" />
                      </div>
                      <p className="mt-0.5 text-[12px] break-words text-[var(--text-3)]">
                        {group.all?.length ?? 0} 个候选项 · {groupTypeDescription(group.type)}
                      </p>
                    </div>
                    <div className="hidden min-w-0 flex-1 items-center justify-end gap-2 sm:flex">
                      {selected ? (
                        <>
                          <ProxyGlyph proxy={selected} size="sm" />
                          <span className="min-w-0 max-w-[180px] break-words text-[12px] font-medium text-[var(--text-1)]">
                            {selected.name}
                          </span>
                          {selected.type.toLowerCase() === 'direct' ? (
                            <SoftBadge tone="accent">直连</SoftBadge>
                          ) : (
                            <DelayBadge delay={selectedDelay} alive={selectedAlive} prefix />
                          )}
                        </>
                      ) : (
                        <span className="min-w-0 break-words text-[12px] text-[var(--text-2)]">{group.now ?? '自动'}</span>
                      )}
                    </div>
                    <ChevronRight
                      size={15}
                      className="flex-none text-[var(--text-3)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-text)]"
                    />
                  </Link>
                )
              })
            )}
          </div>
        </article>

        <article className="coui-card min-w-0 p-4 sm:p-5 xl:col-span-5">
          <SectionHeading
            title="最近动态"
            description="来自内核日志流的最新记录"
            action={
              <Link
                to="/logs"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline"
              >
                查看全部
                <ChevronRight size={13} />
              </Link>
            }
          />
          <div className="mt-4 space-y-1">
            {logs.length === 0 ? (
              <div className="coui-inset px-4 py-8 text-center text-[13px] text-[var(--text-2)]">
                正在等待内核日志…
              </div>
            ) : (
              logs.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className="flex min-w-0 items-start gap-2.5 rounded-[12px] px-2 py-2 transition hover:bg-[var(--hover-layer)]"
                >
                  <LevelBadge level={entry.level} />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-mono text-[12px] leading-5 text-[var(--text-1)]" title={entry.message}>
                      {entry.message}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--text-3)]">{formatClock(entry.time)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <Link
            to="/rules"
            className="mt-3 flex min-w-0 items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] px-3.5 py-2.5 transition hover:bg-[var(--hover-layer)]"
          >
            <span className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-[var(--text-1)]">
              <span className="grid size-7 flex-none place-items-center rounded-[9px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Gauge size={13} />
              </span>
              <span className="break-words">浏览全部路由规则与命中统计</span>
            </span>
            <ChevronRight size={14} className="flex-none text-[var(--text-3)]" />
          </Link>
        </article>
      </section>
    </div>
  )
}
