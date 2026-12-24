import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronRight,
  Clock3,
  FilterX,
  Globe2,
  Network,
  RefreshCw,
  Trash2,
  Wifi,
  X,
} from 'lucide-react'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { SoftBadge } from '@/components/shared/Badges'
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
import { Sparkline } from '@/components/shared/Sparkline'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useMihomoActions, useMihomoStream } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import { useWideLayout } from '@/hooks/useWideLayout'
import {
  formatBytes,
  formatCount,
  formatDateTime,
  formatDuration,
  formatSpeed,
  toMillis,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ConnectionItem } from '@/types/mihomo'

const columnHelper = createColumnHelper<ConnectionItem>()

function connectionHost(connection: ConnectionItem): string {
  return (
    String(connection.metadata.sniffHost || connection.metadata.host || connection.metadata.destinationIP || '') ||
    '未知主机'
  )
}

function connectionTraffic(connection: ConnectionItem): number {
  return Number(connection.download ?? 0) + Number(connection.upload ?? 0)
}

export function ConnectionsPage() {
  const connectionsQuery = useMihomoQuery('connections')
  const { currentTraffic, trafficHistory } = useMihomoStream()
  const { refresh, closeConnection, closeAllConnections } = useMihomoActions()
  const notify = useNotify()
  const wide = useWideLayout()
  const [search, setSearch] = useState('')
  const [networkFilter, setNetworkFilter] = useState('all')
  const [ruleFilter, setRuleFilter] = useState('all')
  const [sort, setSort] = useState('recent')
  const [pendingClose, setPendingClose] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [confirmCloseAll, setConfirmCloseAll] = useState(false)
  const [closingAll, setClosingAll] = useState(false)
  const [tick, setTick] = useState(() => Date.now())

  const snapshot = connectionsQuery.data

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const allConnections = useMemo(() => snapshot?.connections ?? [], [snapshot])

  useEffect(() => {
    if (!detailId || !snapshot) return
    if (!snapshot.connections.some((item) => item.id === detailId)) setDetailId(null)
  }, [detailId, snapshot])

  const detail = useMemo(
    () => (detailId ? (allConnections.find((item) => item.id === detailId) ?? null) : null),
    [allConnections, detailId],
  )

  const ruleOptions = useMemo(() => {
    const unique = Array.from(new Set(allConnections.map((item) => item.rule || '未知'))).sort()
    return [
      { value: 'all', label: '全部规则' },
      ...unique.map((rule) => ({ value: rule, label: rule })),
    ]
  }, [allConnections])

  const networkCounts = useMemo(() => {
    let tcp = 0
    let udp = 0
    for (const item of allConnections) {
      if (item.metadata.network === 'udp') udp += 1
      else tcp += 1
    }
    return { tcp, udp }
  }, [allConnections])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const rows = allConnections.filter((item) => {
      const metadata = item.metadata
      if (networkFilter !== 'all' && (metadata.network ?? 'tcp') !== networkFilter) return false
      if (ruleFilter !== 'all' && (item.rule || '未知') !== ruleFilter) return false
      if (!query) return true
      const text = [
        metadata.host,
        metadata.sniffHost,
        metadata.type,
        metadata.destinationIP,
        metadata.destinationPort,
        metadata.process,
        metadata.sourceIP,
        item.rule,
        item.rulePayload,
        item.chains.join(' '),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return text.includes(query)
    })
    return [...rows].sort((a, b) => {
      if (sort === 'recent') return toMillis(b.start) - toMillis(a.start)
      if (sort === 'traffic') return connectionTraffic(b) - connectionTraffic(a)
      if (sort === 'download') return b.download - a.download
      if (sort === 'upload') return b.upload - a.upload
      if (sort === 'duration') return toMillis(a.start) - toMillis(b.start)
      return 0
    })
  }, [allConnections, networkFilter, ruleFilter, search, sort])

  const hasFilter = Boolean(search || networkFilter !== 'all' || ruleFilter !== 'all')
  const resetFilters = () => {
    setSearch('')
    setNetworkFilter('all')
    setRuleFilter('all')
  }

  const handleClose = async (connection: ConnectionItem) => {
    setPendingClose(connection.id)
    const ok = await closeConnection(connection.id)
    setPendingClose(null)
    if (ok) {
      notify.success('连接已关闭', connectionHost(connection))
      setDetailId((current) => (current === connection.id ? null : current))
    }
  }

  const handleCloseAll = async () => {
    setClosingAll(true)
    const ok = await closeAllConnections()
    setClosingAll(false)
    setConfirmCloseAll(false)
    if (ok) {
      notify.success('已关闭全部连接', '当前所有活跃连接已终止，新流量将继续正常建立连接')
      setDetailId(null)
    }
  }

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'host',
        header: '主机与进程',
        cell: ({ row }) => {
          const item = row.original
          const host = connectionHost(item)
          const processName = item.metadata.process || item.metadata.processPath || '未知进程'
          return (
            <button
              type="button"
              aria-label={`查看连接 ${host}`}
              onClick={() => setDetailId(item.id)}
              className="group flex min-w-0 max-w-[270px] items-center gap-2.5 rounded-lg text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)] transition-colors group-hover:bg-[var(--accent)] group-hover:text-white">
                <Globe2 size={14} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-[var(--text-1)] underline-offset-2 group-hover:underline">
                  {host}
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-[var(--text-3)]">
                  {processName}
                </span>
              </span>
            </button>
          )
        },
      }),
      columnHelper.display({
        id: 'network',
        header: '协议',
        cell: ({ row }) => {
          const metadata = row.original.metadata
          const network = (metadata.network ?? 'tcp').toLowerCase()
          return (
            <div className="flex flex-col items-start gap-1">
              <SoftBadge tone={network === 'udp' ? 'violet' : 'info'} className="font-mono text-[10px] uppercase">
                {network}
              </SoftBadge>
              <span className="text-[12px] font-medium text-[var(--text-3)]">{metadata.type || '—'}</span>
            </div>
          )
        },
      }),
      columnHelper.display({
        id: 'destination',
        header: '目标地址',
        cell: ({ row }) => {
          const metadata = row.original.metadata
          return (
            <div className="max-w-[175px]">
              <p className="truncate font-mono text-[12px] text-[var(--text-1)]" title={String(metadata.destinationIP ?? '')}>
                {String(metadata.destinationIP || '—')}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-3)]">
                :{String(metadata.destinationPort ?? '—')}
              </p>
            </div>
          )
        },
      }),
      columnHelper.display({
        id: 'rule',
        header: '匹配规则',
        cell: ({ row }) => (
          <div className="max-w-[160px]">
            <SoftBadge tone="neutral" className="max-w-full font-mono text-[10px]">
              <span className="truncate">{row.original.rule || 'Match'}</span>
            </SoftBadge>
            <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-3)]" title={row.original.rulePayload}>
              {row.original.rulePayload || '*'}
            </p>
          </div>
        ),
      }),
      columnHelper.display({
        id: 'chain',
        header: '代理链路',
        cell: ({ row }) => {
          const chains = row.original.chains
          if (chains.length === 0) return <span className="text-[12px] text-[var(--text-3)]">—</span>
          return (
            <div className="flex max-w-[210px] flex-wrap items-center gap-1">
              {chains.slice(0, 2).map((chain, index) => (
                <span key={`${chain}-${index}`} className="contents">
                  {index > 0 ? <ChevronRight size={11} className="flex-none text-[var(--text-3)]" /> : null}
                  <span
                    className={cn(
                      'max-w-[140px] truncate rounded-full px-2 py-0.5 text-[11px] font-medium',
                      index === chains.length - 1 || chains.length === 1
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
                    )}
                  >
                    {chain}
                  </span>
                </span>
              ))}
              {chains.length > 2 ? (
                <span className="text-[11px] text-[var(--text-3)]">+{chains.length - 2}</span>
              ) : null}
            </div>
          )
        },
      }),
      columnHelper.display({
        id: 'traffic',
        header: '流量',
        cell: ({ row }) => (
          <div className="coui-tabular space-y-1 text-[12px]">
            <p className="flex items-center gap-1 font-medium text-[var(--text-1)]">
              <ArrowDownToLine size={11} className="text-[var(--accent-text)]" />
              {formatBytes(row.original.download)}
            </p>
            <p className="flex items-center gap-1 text-[var(--text-2)]">
              <ArrowUpFromLine size={11} className="text-[var(--info)]" />
              {formatBytes(row.original.upload)}
            </p>
            <p className="text-[11px] text-[var(--text-3)]">合计 {formatBytes(connectionTraffic(row.original))}</p>
          </div>
        ),
      }),
      columnHelper.display({
        id: 'duration',
        header: '持续',
        cell: ({ row }) => (
          <span className="coui-tabular inline-flex items-center gap-1 font-mono text-[12px] text-[var(--text-2)]">
            <Clock3 size={11} className="text-[var(--text-3)]" />
            {formatDuration(row.original.start, tick)}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const pending = pendingClose === row.original.id
          return (
            <IconButton
              label={`关闭连接 ${connectionHost(row.original)}`}
              title="关闭此连接"
              tone="danger"
              disabled={pending}
              onClick={() => void handleClose(row.original)}
            >
              {pending ? <Spinner /> : <X size={15} />}
            </IconButton>
          )
        },
      }),
    ],
    // handleClose and pendingClose intentionally refresh action cells when a row starts or finishes closing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingClose, tick],
  )

  const table = useReactTable({
    data: filtered,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 12, pageIndex: 0 } },
  })

  if (connectionsQuery.isLoading) {
    return (
      <div>
        <PageHeader title="实时连接" description="正在读取当前活跃连接快照…" />
        <LoadingPanel rows={8} />
      </div>
    )
  }

  if (connectionsQuery.isError) {
    return (
      <div>
        <PageHeader title="实时连接" description="追踪活跃连接、链路与流量" />
        <ErrorPanel
          message={connectionsQuery.error?.message ?? '无法读取连接快照，请检查内核连接。'}
          onRetry={() => void refresh(['connections'])}
        />
      </div>
    )
  }

  const downSpark = trafficHistory.slice(-24).map((point) => point.down)
  const upSpark = trafficHistory.slice(-24).map((point) => point.up)
  const totalTransferred = (snapshot?.downloadTotal ?? 0) + (snapshot?.uploadTotal ?? 0)

  const paginationControls = (
    <>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-2)]">
        <span>
          第 <strong className="coui-tabular font-medium text-[var(--text-1)]">{table.getState().pagination.pageIndex + 1}</strong> /{' '}
          {table.getPageCount()} 页
        </span>
        <span className="text-[var(--text-3)]">·</span>
        <span>每页 12 条</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          variant="default"
          size="sm"
          className="h-9"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          上一页
        </Button>
        <span className="coui-tabular min-w-8 text-center font-mono text-[12px] font-medium text-[var(--text-1)]">
          {table.getState().pagination.pageIndex + 1}
        </span>
        <Button
          variant="default"
          size="sm"
          className="h-9"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          下一页
        </Button>
      </div>
    </>
  )

  return (
    <div>
      <PageHeader
        title="实时连接"
        description="实时观察每条活跃连接的来源、目标、匹配规则与代理链路，并可按单条或批量终止连接。"
        actions={
          <>
            <Button
              variant="danger"
              size="md"
              onClick={() => setConfirmCloseAll(true)}
              disabled={allConnections.length === 0}
            >
              <Trash2 size={15} />
              关闭全部连接
            </Button>
            <IconButton label="刷新连接快照" onClick={() => void refresh(['connections'])}>
              <RefreshCw size={16} />
            </IconButton>
          </>
        }
      />

      <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 min-[840px]:grid-cols-4">
        <div className="coui-card min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text-2)]">活跃连接</span>
            <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Activity size={15} />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <p className="coui-tabular text-[28px] leading-none font-[550] text-[var(--text-1)]">
              {formatCount(allConnections.length)}
              <span className="ml-1 text-[13px] font-medium text-[var(--text-2)]">条</span>
            </p>
            <div className="coui-tabular text-right text-[12px] text-[var(--text-2)]">
              <p>TCP {networkCounts.tcp}</p>
              <p className="mt-0.5">UDP {networkCounts.udp}</p>
            </div>
          </div>
        </div>
        <div className="coui-card min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text-2)]">实时下载</span>
            <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[var(--success-soft)] text-[var(--success)]">
              <ArrowDownToLine size={15} />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <p className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)]">
              {formatSpeed(currentTraffic.down)}
            </p>
            <Sparkline values={downSpark} color="var(--accent)" width={78} height={30} className="w-[78px] flex-none" />
          </div>
        </div>
        <div className="coui-card min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text-2)]">实时上传</span>
            <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[var(--info-soft)] text-[var(--info)]">
              <ArrowUpFromLine size={15} />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <p className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)]">
              {formatSpeed(currentTraffic.up)}
            </p>
            <Sparkline values={upSpark} color="var(--info)" width={78} height={30} className="w-[78px] flex-none" />
          </div>
        </div>
        <div className="coui-card min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text-2)]">累计传输</span>
            <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[var(--violet-soft)] text-[var(--violet)]">
              <Network size={15} />
            </span>
          </div>
          <div className="mt-3.5">
            <p className="coui-tabular text-[24px] leading-none font-[550] text-[var(--text-1)]">
              {formatBytes(totalTransferred)}
            </p>
            <p className="mt-2 text-[12px] text-[var(--text-3)]">
              下载 {formatBytes(snapshot?.downloadTotal)} · 上传 {formatBytes(snapshot?.uploadTotal)}
            </p>
          </div>
        </div>
      </section>

      <PageSearch
        value={search}
        onChange={setSearch}
        label="搜索连接"
        placeholder="搜索主机、IP、进程、规则或节点…"
      />

      <section className="coui-card mb-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <PlainSelect
            ariaLabel="网络协议"
            value={networkFilter}
            onChange={setNetworkFilter}
            options={[
              { value: 'all', label: '全部协议' },
              { value: 'tcp', label: 'TCP' },
              { value: 'udp', label: 'UDP' },
            ]}
            className="w-full sm:w-[116px]"
          />
          <PlainSelect
            ariaLabel="匹配规则"
            value={ruleFilter}
            onChange={setRuleFilter}
            options={ruleOptions}
            className="w-full sm:w-[142px]"
          />
          <PlainSelect
            ariaLabel="连接排序"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'recent', label: '最新建立优先' },
              { value: 'traffic', label: '总流量从高到低' },
              { value: 'download', label: '下载量从高到低' },
              { value: 'upload', label: '上传量从高到低' },
              { value: 'duration', label: '持续时间最长' },
            ]}
            className="w-full sm:w-[158px]"
          />
          {hasFilter ? (
            <Button
              variant="default"
              size="sm"
              onClick={resetFilters}
              className="h-11 w-full sm:w-auto"
            >
              <FilterX size={14} />
              清除筛选
            </Button>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--text-3)]">
          <span>
            显示 <strong className="coui-tabular font-medium text-[var(--text-1)]">{filtered.length}</strong> / {allConnections.length} 条连接
            {hasFilter ? '（已应用筛选）' : ''}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="status-dot bg-[var(--success)] text-[var(--success)]" />
            WebSocket 快照每秒更新，操作后立即同步
          </span>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="coui-card">
          <EmptyState
            icon={<Wifi size={20} />}
            title={allConnections.length === 0 ? '当前没有活跃连接' : '没有符合条件的连接'}
            description={
              allConnections.length === 0
                ? '当设备通过代理端口发起请求后，连接会实时出现在这里。'
                : '尝试调整搜索关键词、网络协议或规则筛选条件。'
            }
            action={
              hasFilter ? (
                <Button variant="default" size="sm" className="h-9" onClick={resetFilters}>
                  <FilterX size={14} />
                  清除全部筛选
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : wide ? (
        <section className="coui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table aria-label="实时连接" className="w-full min-w-[1050px] border-collapse text-left">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="border-b border-[var(--line)] bg-[var(--chip-bg)]">
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className={cn(
                          'px-3.5 py-3 text-[12px] font-medium whitespace-nowrap text-[var(--text-2)] first:pl-5 last:w-[64px] last:pr-5',
                        )}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--line)] transition-colors last:border-b-0 hover:bg-[var(--hover-layer)]"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn('px-3.5 py-3 align-middle first:pl-5 last:pr-5')}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-2.5 border-t border-[var(--line)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            {paginationControls}
          </div>
        </section>
      ) : (
        <div className="space-y-4">
          <ul aria-label="连接列表" className="grid gap-4">
            {table.getRowModel().rows.map((row) => {
              const item = row.original
              const host = connectionHost(item)
              const processName = item.metadata.process || item.metadata.processPath || '未知进程'
              const network = (item.metadata.network ?? 'tcp').toLowerCase()
              const pending = pendingClose === item.id
              const chains = item.chains
              return (
                <li key={row.id} className="coui-card min-w-0 p-4">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      aria-label={`查看连接 ${host}`}
                      onClick={() => setDetailId(item.id)}
                      className="group flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      <span className="grid size-10 flex-none place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                        <Globe2 size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-[16px] leading-[1.36] font-medium text-[var(--text-1)] underline-offset-2 [overflow-wrap:anywhere] group-hover:underline">
                          {host}
                        </span>
                        <span className="mt-0.5 block break-words text-[13px] text-[var(--text-3)] [overflow-wrap:anywhere]">
                          {processName}
                        </span>
                      </span>
                    </button>
                    <IconButton
                      label={`关闭连接 ${host}`}
                      tone="danger"
                      disabled={pending}
                      onClick={() => void handleClose(item)}
                    >
                      {pending ? <Spinner /> : <X size={16} />}
                    </IconButton>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <SoftBadge tone={network === 'udp' ? 'violet' : 'info'} className="font-mono text-[10px] uppercase">
                      {network}
                    </SoftBadge>
                    <span className="text-[13px] text-[var(--text-2)]">{item.metadata.type || '—'}</span>
                  </div>

                  <dl className="mt-3 space-y-2 text-[13px]">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <dt className="flex-none text-[var(--text-3)]">目标地址</dt>
                      <dd className="min-w-0 break-words text-right font-mono text-[13px] text-[var(--text-1)] [overflow-wrap:anywhere]">
                        {String(item.metadata.destinationIP || '—')}
                        <span className="text-[var(--text-3)]">:{String(item.metadata.destinationPort ?? '—')}</span>
                      </dd>
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <dt className="flex-none text-[var(--text-3)]">匹配规则</dt>
                      <dd className="min-w-0 text-right">
                        <span className="break-words font-mono text-[13px] text-[var(--text-1)] [overflow-wrap:anywhere]">
                          {item.rule || 'Match'} · {item.rulePayload || '*'}
                        </span>
                      </dd>
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <dt className="flex-none pt-0.5 text-[var(--text-3)]">代理链路</dt>
                      <dd className="min-w-0">
                        {chains.length === 0 ? (
                          <span className="text-[var(--text-3)]">—</span>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            {chains.map((chain, index) => (
                              <span key={`${chain}-${index}`} className="contents">
                                {index > 0 ? (
                                  <ChevronRight size={11} className="flex-none text-[var(--text-3)]" />
                                ) : null}
                                <span
                                  className={cn(
                                    'break-words rounded-full px-2 py-0.5 text-[12px] font-medium [overflow-wrap:anywhere]',
                                    index === chains.length - 1 || chains.length === 1
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                      : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
                                  )}
                                >
                                  {chain}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </dd>
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <dt className="flex-none pt-0.5 text-[var(--text-3)]">流量</dt>
                      <dd className="coui-tabular flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-1)]">
                          <ArrowDownToLine size={11} className="text-[var(--accent-text)]" />
                          {formatBytes(item.download)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-2)]">
                          <ArrowUpFromLine size={11} className="text-[var(--info)]" />
                          {formatBytes(item.upload)}
                        </span>
                        <span className="text-[var(--text-3)]">合计 {formatBytes(connectionTraffic(item))}</span>
                      </dd>
                    </div>
                    <div className="flex min-w-0 items-center justify-between gap-3">
                      <dt className="flex-none text-[var(--text-3)]">持续</dt>
                      <dd className="coui-tabular inline-flex items-center gap-1 font-mono text-[13px] text-[var(--text-2)]">
                        <Clock3 size={11} className="text-[var(--text-3)]" />
                        {formatDuration(item.start, tick)}
                      </dd>
                    </div>
                  </dl>
                </li>
              )
            })}
          </ul>
          <div className="coui-card flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            {paginationControls}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmCloseAll}
        onOpenChange={setConfirmCloseAll}
        title="关闭全部活跃连接？"
        description={`即将终止当前 ${allConnections.length} 条连接。依赖这些连接的请求会立即中断，随后新的请求仍可正常建立连接。`}
        confirmLabel="关闭全部连接"
        loading={closingAll}
        onConfirm={() => void handleCloseAll()}
      />

      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null)
        }}
      >
        <DialogContent className="min-[840px]:w-[720px]">
          {detail ? (
            <>
              <div className="flex items-start gap-3 pr-8">
                <span className="grid size-11 flex-none place-items-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Globe2 size={20} />
                </span>
                <div className="min-w-0">
                  <DialogTitle className="break-words [overflow-wrap:anywhere]">{connectionHost(detail)}</DialogTitle>
                  <DialogDescription className="mt-1 break-words [overflow-wrap:anywhere]">
                    {detail.metadata.process || '未知进程'} · {String(detail.metadata.network ?? 'tcp').toUpperCase()}{' '}
                    {detail.metadata.destinationIP}:{detail.metadata.destinationPort}
                  </DialogDescription>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="coui-inset min-w-0 p-3">
                  <p className="text-[12px] text-[var(--text-3)]">下载</p>
                  <p className="coui-tabular mt-1 break-words font-mono text-[13px] font-medium text-[var(--text-1)]">
                    {formatBytes(detail.download)}
                  </p>
                </div>
                <div className="coui-inset min-w-0 p-3">
                  <p className="text-[12px] text-[var(--text-3)]">上传</p>
                  <p className="coui-tabular mt-1 break-words font-mono text-[13px] font-medium text-[var(--text-1)]">
                    {formatBytes(detail.upload)}
                  </p>
                </div>
                <div className="coui-inset min-w-0 p-3">
                  <p className="text-[12px] text-[var(--text-3)]">持续时间</p>
                  <p className="coui-tabular mt-1 break-words font-mono text-[13px] font-medium text-[var(--text-1)]">
                    {formatDuration(detail.start, tick)}
                  </p>
                </div>
              </div>

              <div className="mt-4 max-h-[44vh] space-y-3 overflow-y-auto pr-1">
                <div className="coui-inset p-3.5">
                  <p className="mb-2 text-[12px] font-medium text-[var(--text-3)]">Proxy chain</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {detail.chains.length === 0 ? (
                      <span className="text-[13px] text-[var(--text-2)]">未经过代理链路</span>
                    ) : (
                      detail.chains.map((chain, index) => (
                        <span key={`${chain}-${index}`} className="contents">
                          {index > 0 ? <ChevronRight size={12} className="text-[var(--text-3)]" /> : null}
                          <SoftBadge tone={index === detail.chains.length - 1 ? 'accent' : 'neutral'}>{chain}</SoftBadge>
                        </span>
                      ))
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <SoftBadge tone="violet" className="font-mono text-[10px]">
                      {detail.rule || 'Match'}
                    </SoftBadge>
                    <SoftBadge className="font-mono text-[10px]">{detail.rulePayload || '*'}</SoftBadge>
                  </div>
                </div>

                <dl className="coui-inset grid grid-cols-1 gap-x-4 gap-y-2.5 p-3.5 text-[13px] sm:grid-cols-2">
                  {[
                    ['连接 ID', detail.id],
                    ['来源地址', `${String(detail.metadata.sourceIP ?? '—')}:${String(detail.metadata.sourcePort ?? '—')}`],
                    ['入站', `${String(detail.metadata.inboundName ?? '—')} :${String(detail.metadata.inboundPort ?? '—')}`],
                    ['Sniff Host', String(detail.metadata.sniffHost ?? '—')],
                    ['进程路径', String(detail.metadata.processPath ?? '—')],
                    ['建立时间', formatDateTime(detail.start)],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-[12px] text-[var(--text-3)]">{label}</dt>
                      <dd className="mt-0.5 break-words font-mono text-[12px] text-[var(--text-1)] [overflow-wrap:anywhere]">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <DialogActions>
                <Button variant="default" size="sm" onClick={() => setDetailId(null)}>
                  关闭
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleClose(detail)}
                  disabled={pendingClose === detail.id}
                >
                  {pendingClose === detail.id ? <Spinner className="text-[var(--danger)]" /> : <Trash2 size={13} />}
                  终止连接
                </Button>
              </DialogActions>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
