import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  CircleSlash2,
  FilterX,
  Hash,
  ListTree,
  RefreshCw,
  Search,
  Target,
} from 'lucide-react'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { Link } from 'react-router-dom'

import { SoftBadge } from '@/components/shared/Badges'
import {
  EmptyState,
  ErrorPanel,
  IconButton,
  LoadingPanel,
  NativeSwitch,
  PlainSelect,
  Spinner,
} from '@/components/shared/Controls'
import { PageHeader } from '@/components/shared/PageHeader'
import { PageSearch } from '@/components/shared/PageSearch'
import { Button } from '@/components/ui/button'
import { useMihomoActions } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import { useWideLayout } from '@/hooks/useWideLayout'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { RuleItem } from '@/types/mihomo'

function formatRuleType(type: string): string {
  const normalized = type.trim()
  const map: Record<string, string> = {
    Domain: 'DOMAIN',
    DomainSuffix: 'DOMAIN-SUFFIX',
    DomainKeyword: 'DOMAIN-KEYWORD',
    DomainRegex: 'DOMAIN-REGEX',
    DomainWildcard: 'DOMAIN-WILDCARD',
    RuleSet: 'RULE-SET',
    IPCIDR: 'IP-CIDR',
    IPCIDR6: 'IP-CIDR6',
    IPSuffix: 'IP-SUFFIX',
    IPASN: 'IP-ASN',
    GeoIP: 'GEOIP',
    SrcGeoIP: 'SRC-GEOIP',
    GeoSite: 'GEOSITE',
    SrcIPCIDR: 'SRC-IP-CIDR',
    SrcPort: 'SRC-PORT',
    DstPort: 'DST-PORT',
    InboundPort: 'IN-PORT',
    InboundName: 'IN-NAME',
    InboundUser: 'IN-USER',
    InboundType: 'IN-TYPE',
    ProcessName: 'PROCESS-NAME',
    ProcessPath: 'PROCESS-PATH',
    ProcessNameRegex: 'PROCESS-NAME-REGEX',
    ProcessPathRegex: 'PROCESS-PATH-REGEX',
    Match: 'MATCH',
    Network: 'NETWORK',
    Dscp: 'DSCP',
    Uid: 'UID',
    Logic: 'AND/OR/NOT',
    SubRule: 'SUB-RULE',
  }
  if (map[normalized]) return map[normalized]
  return normalized
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toUpperCase()
}

function ruleTone(type: string): 'accent' | 'info' | 'violet' | 'warning' | 'danger' | 'neutral' {
  const upper = formatRuleType(type)
  if (upper === 'MATCH') return 'danger'
  if (upper.startsWith('DOMAIN')) return 'info'
  if (upper.startsWith('RULE-SET')) return 'violet'
  if (upper.startsWith('IP') || upper.includes('GEOIP')) return 'accent'
  if (upper === 'AND/OR/NOT' || upper === 'SUB-RULE') return 'warning'
  return 'neutral'
}

const columnHelper = createColumnHelper<RuleItem>()

export function RulesPage() {
  const rulesQuery = useMihomoQuery('rules')
  const { refresh, setRuleDisabled } = useMihomoActions()
  const notify = useNotify()
  const wide = useWideLayout()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [targetFilter, setTargetFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [pendingIndex, setPendingIndex] = useState<number | null>(null)

  const rules = useMemo(() => rulesQuery.data ?? [], [rulesQuery.data])

  const stats = useMemo(() => {
    let disabled = 0
    let hits = 0
    for (const rule of rules) {
      if (rule.extra?.disabled) disabled += 1
      hits += Number(rule.extra?.hitCount ?? 0)
    }
    return { total: rules.length, disabled, enabled: rules.length - disabled, hits }
  }, [rules])

  const typeOptions = useMemo(() => {
    const unique = Array.from(new Set(rules.map((rule) => rule.type))).sort()
    return [
      { value: 'all', label: '全部类型' },
      ...unique.map((type) => ({ value: type, label: formatRuleType(type) })),
    ]
  }, [rules])

  const targetOptions = useMemo(() => {
    const unique = Array.from(new Set(rules.map((rule) => rule.proxy || '未知'))).sort((a, b) =>
      a.localeCompare(b, 'zh-CN'),
    )
    return [
      { value: 'all', label: '全部策略' },
      ...unique.map((proxy) => ({ value: proxy, label: proxy })),
    ]
  }, [rules])

  const filteredRules = useMemo(() => {
    const query = search.trim().toLowerCase()
    return rules.filter((rule) => {
      const disabled = Boolean(rule.extra?.disabled)
      if (typeFilter !== 'all' && rule.type !== typeFilter) return false
      if (targetFilter !== 'all' && (rule.proxy || '未知') !== targetFilter) return false
      if (statusFilter === 'enabled' && disabled) return false
      if (statusFilter === 'disabled' && !disabled) return false
      if (!query) return true
      return `${rule.index ?? ''} ${rule.type} ${formatRuleType(rule.type)} ${rule.payload} ${rule.proxy}`
        .toLowerCase()
        .includes(query)
    })
  }, [rules, search, statusFilter, targetFilter, typeFilter])

  const hasActiveFilter = Boolean(search || typeFilter !== 'all' || targetFilter !== 'all' || statusFilter !== 'all')
  const resetFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setTargetFilter('all')
    setStatusFilter('all')
  }

  const handleToggle = async (rule: RuleItem, rowIndex: number) => {
    const index = rule.index ?? rowIndex
    const nextDisabled = !rule.extra?.disabled
    setPendingIndex(index)
    const ok = await setRuleDisabled(index, nextDisabled)
    setPendingIndex(null)
    if (ok) {
      notify.success(
        nextDisabled ? '规则已临时停用' : '规则已重新启用',
        `${formatRuleType(rule.type)} ${rule.payload || '*'}`,
      )
    }
  }

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'index',
        header: '#',
        cell: ({ row }) => (
          <span className="coui-tabular font-mono text-[12px] text-[var(--text-3)]">
            {String((row.original.index ?? row.index) + 1).padStart(3, '0')}
          </span>
        ),
      }),
      columnHelper.accessor('type', {
        header: '规则类型',
        cell: ({ getValue }) => (
          <SoftBadge tone={ruleTone(getValue())} className="font-mono text-[10px] tracking-[0.02em]">
            {formatRuleType(getValue())}
          </SoftBadge>
        ),
      }),
      columnHelper.accessor('payload', {
        header: '匹配内容',
        cell: ({ getValue, row }) => (
          <span
            className={cn(
              'block max-w-[430px] truncate font-mono text-[12px] text-[var(--text-1)]',
              row.original.extra?.disabled && 'text-[var(--text-3)] line-through',
            )}
            title={getValue()}
          >
            {getValue() || <span className="font-sans text-[var(--text-3)]">（匹配全部剩余流量）</span>}
          </span>
        ),
      }),
      columnHelper.accessor('proxy', {
        header: '目标策略',
        cell: ({ getValue }) => (
          <span className="inline-flex max-w-[190px] items-center gap-1.5 rounded-full bg-[var(--chip-bg)] px-2 py-1 text-[12px] font-medium text-[var(--text-1)]">
            <Target size={12} className="flex-none text-[var(--accent-text)]" />
            <span className="truncate">{getValue() || '—'}</span>
          </span>
        ),
      }),
      columnHelper.display({
        id: 'hit',
        header: '命中',
        cell: ({ row }) => {
          const hit = Number(row.original.extra?.hitCount ?? 0)
          return (
            <span
              className={cn(
                'coui-tabular inline-flex items-center gap-1 font-mono text-[12px]',
                hit > 0 ? 'font-bold text-[var(--text-1)]' : 'text-[var(--text-3)]',
              )}
            >
              {hit > 0 ? <CheckCircle2 size={12} className="text-[var(--accent-text)]" /> : <CircleSlash2 size={12} />}
              {formatCount(hit)}
            </span>
          )
        },
      }),
      columnHelper.display({
        id: 'enabled',
        header: '启用',
        cell: ({ row }) => {
          const disabled = Boolean(row.original.extra?.disabled)
          const index = row.original.index ?? row.index
          const pending = pendingIndex === index
          return (
            <div className="flex items-center justify-end gap-2">
              {pending ? <Spinner className="text-[var(--accent)]" /> : null}
              <NativeSwitch
                checked={!disabled}
                disabled={pending}
                label={`${disabled ? '启用' : '停用'}规则 ${row.original.payload}`}
                onChange={() => void handleToggle(row.original, row.index)}
              />
            </div>
          )
        },
      }),
    ],
    // handleToggle only reads stable setters and action hooks from the provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingIndex],
  )

  const table = useReactTable({
    data: filteredRules,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 12, pageIndex: 0 } },
  })

  if (rulesQuery.isLoading) {
    return (
      <div>
        <PageHeader title="路由规则" description="正在读取内核规则列表…" />
        <LoadingPanel rows={8} />
      </div>
    )
  }

  if (rulesQuery.isError) {
    return (
      <div>
        <PageHeader title="路由规则" description="查看、筛选并临时启停分流规则" />
        <ErrorPanel
          message={rulesQuery.error?.message ?? '无法读取规则列表，请检查内核连接。'}
          onRetry={() => void refresh(['rules'])}
        />
      </div>
    )
  }

  const statCards = [
    { label: '规则总数', value: stats.total, icon: ListTree, tone: 'accent' as const, hint: '按配置顺序自上而下匹配' },
    { label: '已启用', value: stats.enabled, icon: CheckCircle2, tone: 'success' as const, hint: '正在参与流量分流' },
    { label: '已停用', value: stats.disabled, icon: Ban, tone: 'danger' as const, hint: '匹配时会被跳过' },
    { label: '累计命中', value: stats.hits, icon: Hash, tone: 'violet' as const, hint: '来自规则命中计数' },
  ]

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
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
        <Button
          variant="default"
          size="sm"
          className="h-9"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          <ArrowLeft size={13} />
          上一页
        </Button>
        <div className="flex items-center gap-1 px-1">
          {Array.from({ length: Math.min(table.getPageCount(), 5) }, (_, index) => {
            const totalPages = table.getPageCount()
            const current = table.getState().pagination.pageIndex
            const start = Math.max(0, Math.min(current - 2, totalPages - 5))
            const page = start + index
            if (page >= totalPages) return null
            return (
              <button
                key={page}
                type="button"
                onClick={() => table.setPageIndex(page)}
                aria-label={`第 ${page + 1} 页`}
                aria-current={current === page ? 'page' : undefined}
                className={cn(
                  'coui-tabular grid size-9 place-items-center rounded-full text-[13px] font-medium transition-colors',
                  current === page
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-2)] hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)]',
                )}
              >
                {page + 1}
              </button>
            )
          })}
        </div>
        <Button
          variant="default"
          size="sm"
          className="h-9"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          下一页
          <ArrowRight size={13} />
        </Button>
      </div>
    </>
  )

  return (
    <div>
      <PageHeader
        title="路由规则"
        description="逐条查看分流逻辑、命中次数与目标策略，并按需临时启停某条规则。"
        actions={
          <>
            <Link
              to="/providers"
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[var(--secondary-button)] px-4 text-[16px] font-medium text-[var(--text-1)] transition-colors hover:bg-[var(--hover-layer)]"
            >
              <ListTree size={15} />
              管理规则集
            </Link>
            <IconButton label="刷新规则" onClick={() => void refresh(['rules'])}>
              <RefreshCw size={16} />
            </IconButton>
          </>
        }
      />

      <section className="mb-5 grid grid-cols-2 gap-3 min-[840px]:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon
          const toneClass = {
            accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
            success: 'bg-[var(--success-soft)] text-[var(--success)]',
            danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
            violet: 'bg-[var(--violet-soft)] text-[var(--violet)]',
          }[stat.tone]
          return (
            <div key={stat.label} className="coui-card min-w-0 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--text-2)]">{stat.label}</span>
                <span className={cn('grid size-8 flex-none place-items-center rounded-[10px]', toneClass)}>
                  <Icon size={15} />
                </span>
              </div>
              <p className="coui-tabular mt-2.5 text-[28px] leading-none font-[550] text-[var(--text-1)]">
                {formatCount(stat.value)}
              </p>
              <p className="mt-2 text-[12px] text-[var(--text-3)]">{stat.hint}</p>
            </div>
          )
        })}
      </section>

      <PageSearch
        value={search}
        onChange={setSearch}
        label="搜索规则"
        placeholder="搜索规则内容、目标策略或序号…"
      />

      <section className="coui-card mb-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <PlainSelect
            ariaLabel="规则类型"
            value={typeFilter}
            onChange={setTypeFilter}
            options={typeOptions}
            className="w-full sm:w-[160px]"
          />
          <PlainSelect
            ariaLabel="目标策略"
            value={targetFilter}
            onChange={setTargetFilter}
            options={targetOptions}
            className="w-full sm:w-[158px]"
          />
          <PlainSelect
            ariaLabel="启用状态"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: '全部状态' },
              { value: 'enabled', label: '仅已启用' },
              { value: 'disabled', label: '仅已停用' },
            ]}
            className="w-full sm:w-[126px]"
          />
          {hasActiveFilter ? (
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
            显示 <strong className="coui-tabular font-medium text-[var(--text-1)]">{filteredRules.length}</strong> / {rules.length} 条规则
            {hasActiveFilter ? '（已应用筛选）' : ''}
          </span>
          <span>规则按从上到下的顺序匹配，停用后重启或重载配置会恢复</span>
        </div>
      </section>

      {filteredRules.length === 0 ? (
        <div className="coui-card">
          <EmptyState
            icon={<Search size={20} />}
            title={rules.length === 0 ? '当前配置没有路由规则' : '没有符合条件的规则'}
            description={
              rules.length === 0
                ? '添加规则或 rule-providers 后，可在这里查看每条规则的命中与策略。'
                : '调整关键词或筛选条件，或者清除全部筛选重新查看。'
            }
            action={
              hasActiveFilter ? (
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
            <table aria-label="路由规则" className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="border-b border-[var(--line)] bg-[var(--chip-bg)]">
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className={cn(
                          'px-4 py-3 text-[12px] font-medium whitespace-nowrap text-[var(--text-2)]',
                          header.column.id === 'index' && 'w-[58px] pl-5',
                          header.column.id === 'enabled' && 'w-[88px] pr-5 text-right',
                          header.column.id === 'hit' && 'w-[90px]',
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
                    className={cn(
                      'border-b border-[var(--line)] transition-colors last:border-b-0 hover:bg-[var(--hover-layer)]',
                      row.original.extra?.disabled &&
                        'bg-[color-mix(in_srgb,var(--danger-soft)_40%,transparent)]',
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn(
                          'px-4 py-3 align-middle',
                          cell.column.id === 'index' && 'pl-5',
                          cell.column.id === 'enabled' && 'pr-5',
                        )}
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
          <ul aria-label="规则列表" className="grid gap-4">
            {table.getRowModel().rows.map((row) => {
              const rule = row.original
              const disabled = Boolean(rule.extra?.disabled)
              const index = rule.index ?? row.index
              const pending = pendingIndex === index
              const hit = Number(rule.extra?.hitCount ?? 0)
              return (
                <li key={row.id} className="coui-card min-w-0 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="coui-tabular font-mono text-[12px] text-[var(--text-3)]">
                        {String(index + 1).padStart(3, '0')}
                      </span>
                      <SoftBadge tone={ruleTone(rule.type)} className="font-mono text-[10px] tracking-[0.02em]">
                        {formatRuleType(rule.type)}
                      </SoftBadge>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      {pending ? <Spinner className="text-[var(--accent)]" /> : null}
                      <NativeSwitch
                        checked={!disabled}
                        disabled={pending}
                        label={`${disabled ? '启用' : '停用'}规则 ${rule.payload}`}
                        onChange={() => void handleToggle(rule, row.index)}
                      />
                    </div>
                  </div>
                  <p
                    className={cn(
                      'mt-3 break-words font-mono text-[13px] [overflow-wrap:anywhere]',
                      disabled ? 'text-[var(--text-3)] line-through' : 'text-[var(--text-1)]',
                    )}
                  >
                    {rule.payload || <span className="font-sans text-[var(--text-3)]">（匹配全部剩余流量）</span>}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-[var(--chip-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-1)]">
                      <Target size={12} className="flex-none text-[var(--accent-text)]" />
                      <span className="min-w-0 truncate">{rule.proxy || '—'}</span>
                    </span>
                    <span
                      className={cn(
                        'coui-tabular inline-flex items-center gap-1 font-mono text-[12px]',
                        hit > 0 ? 'font-bold text-[var(--text-1)]' : 'text-[var(--text-3)]',
                      )}
                    >
                      {hit > 0 ? (
                        <CheckCircle2 size={12} className="text-[var(--accent-text)]" />
                      ) : (
                        <CircleSlash2 size={12} />
                      )}
                      {formatCount(hit)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="coui-card flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            {paginationControls}
          </div>
        </div>
      )}
    </div>
  )
}
