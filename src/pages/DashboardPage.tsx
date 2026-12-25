import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Cpu,
  Globe2,
  ListTree,
  Route,
  Zap,
} from 'lucide-react'

import { SoftBadge } from '@/components/shared/Badges'
import { MiniBars, Sparkline } from '@/components/shared/Sparkline'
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
  formatCount,
  formatSpeed,
  modeLabel,
  splitSpeed,
} from '@/lib/format'
import { isGroup } from '@/lib/proxy'
import type { ProxyMode } from '@/types/mihomo'

const TrafficChart = lazy(() =>
  import('@/components/charts/TrafficChart').then((module) => ({ default: module.TrafficChart })),
)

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
  const { trafficHistory, currentTraffic, memory } = useMihomoStream()
  const notify = useNotify()
  const configQuery = useMihomoQuery('config')
  const proxiesQuery = useMihomoQuery('proxies')
  const connectionsQuery = useMihomoQuery('connections')
  const [modePending, setModePending] = useState<ProxyMode | null>(null)
  const [testingAll, setTestingAll] = useState(false)
  const [memorySamples, setMemorySamples] = useState<number[]>([])

  const proxyMap = useMemo(() => proxiesQuery.data ?? {}, [proxiesQuery.data])
  const snapshot = connectionsQuery.data
  const connections = useMemo(() => snapshot?.connections ?? [], [snapshot])
  const mode = (configQuery.data?.mode as ProxyMode | undefined) ?? 'rule'
  const isDemo = client?.kind === 'demo'

  const visibleGroups = useMemo(
    () =>
      Object.values(proxyMap).filter(
        (proxy) =>
          isGroup(proxy) &&
          !proxy.hidden &&
          proxy.name !== 'GLOBAL' &&
          proxy.name !== 'DIRECT' &&
          proxy.name !== 'REJECT',
      ),
    [proxyMap],
  )

  const testableGroups = visibleGroups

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
    const targets = testableGroups.map((group) => group.name)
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
  const dataSourceText = isDemo ? '当前展示由本地引擎生成的模拟数据，不代表真实内核状态。' : '所有操作均通过 mihomo 外部控制器实时生效。'

  return (
    <div className="min-w-0">
      <PageHeader
        title="网络运行"
        description={`当前以 ${modeLabel(mode)} 调度流量。 ${dataSourceText}`}
        actions={<span className="coui-tabular text-[12px] text-[var(--text-3)]">{dateLabel}</span>}
      />

      <section aria-label="网络状态" className="coui-card mb-4 min-w-0 p-4 sm:p-5">
        <SectionHeading title="网络状态" description="当前模式与数据源" />
        <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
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

      <section className="mb-4">
        <article className="coui-card min-w-0 p-4 sm:p-5">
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
      </section>
    </div>
  )
}
