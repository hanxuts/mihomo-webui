import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArchiveRestore,
  Database,
  Eraser,
  FileCode2,
  FileText,
  HardDrive,
  Network,
  Power,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react'

import {
  ErrorPanel,
  Field,
  LoadingPanel,
  NativeSwitch,
  PlainSelect,
  SegmentedControl,
  Spinner,
  ToggleRow,
} from '@/components/shared/Controls'
import { SoftBadge } from '@/components/shared/Badges'
import { PageHeader } from '@/components/shared/PageHeader'
import { PreferenceRow, PreferenceSection } from '@/components/shared/Preferences'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { useMihomoActions, useMihomoCore } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import { modeLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ConfigPatch, MihomoConfig, ProxyMode } from '@/types/mihomo'

interface ConfigForm {
  mode: ProxyMode
  mixedPort: number
  socksPort: number
  port: number
  allowLan: boolean
  bindAddress: string
  logLevel: string
  ipv6: boolean
  tcpConcurrent: boolean
  unifiedDelay: boolean
  findProcessMode: string
  geodataLoader: string
  geoAutoUpdate: boolean
  geoUpdateInterval: number
  interfaceName: string
  routingMark: number
  tunEnable: boolean
  tunStack: string
  tunDevice: string
  tunAutoRoute: boolean
  tunAutoDetectInterface: boolean
}

function readForm(config: MihomoConfig): ConfigForm {
  const tun = config.tun ?? {}
  const rawTunStack = String(tun.stack ?? 'mixed').toLowerCase()
  const tunStack = ['mixed', 'system', 'gvisor'].includes(rawTunStack) ? rawTunStack : 'mixed'
  return {
    mode: config.mode === 'global' || config.mode === 'direct' ? config.mode : 'rule',
    mixedPort: Number(config['mixed-port'] ?? 7890),
    socksPort: Number(config['socks-port'] ?? 0),
    port: Number(config.port ?? 0),
    allowLan: Boolean(config['allow-lan']),
    bindAddress: String(config['bind-address'] ?? '*'),
    logLevel: String(config['log-level'] ?? 'info').toLowerCase(),
    ipv6: Boolean(config.ipv6),
    tcpConcurrent: Boolean(config['tcp-concurrent']),
    unifiedDelay: Boolean(config['unified-delay']),
    findProcessMode: String(config['find-process-mode'] ?? 'strict'),
    geodataLoader: String(config['geodata-loader'] ?? 'standard'),
    geoAutoUpdate: Boolean(config['geo-auto-update']),
    geoUpdateInterval: Number(config['geo-update-interval'] ?? 24),
    interfaceName: String(config['interface-name'] ?? ''),
    routingMark: Number(config['routing-mark'] ?? 0),
    tunEnable: Boolean(tun.enable),
    tunStack,
    tunDevice: String(tun.device || 'Mihomo'),
    tunAutoRoute: tun['auto-route'] !== false,
    tunAutoDetectInterface: tun['auto-detect-interface'] !== false,
  }
}

function toPatch(form: ConfigForm): ConfigPatch {
  return {
    mode: form.mode,
    'mixed-port': Number(form.mixedPort) || 0,
    'socks-port': Number(form.socksPort) || 0,
    port: Number(form.port) || 0,
    'allow-lan': form.allowLan,
    'bind-address': form.bindAddress.trim() || '*',
    'log-level': form.logLevel,
    ipv6: form.ipv6,
    'tcp-concurrent': form.tcpConcurrent,
    'unified-delay': form.unifiedDelay,
    'find-process-mode': form.findProcessMode,
    'geodata-loader': form.geodataLoader,
    'geo-auto-update': form.geoAutoUpdate,
    'geo-update-interval': Number(form.geoUpdateInterval) || 24,
    'interface-name': form.interfaceName.trim(),
    'routing-mark': Number(form.routingMark) || 0,
    tun: {
      enable: form.tunEnable,
      stack: form.tunStack,
      device: form.tunDevice.trim() || 'Mihomo',
      'auto-route': form.tunAutoRoute,
      'auto-detect-interface': form.tunAutoDetectInterface,
    },
  }
}

const inputClass = 'coui-field font-mono'

function SaveBar({
  saving,
  onReset,
  onSave,
}: {
  saving: boolean
  onReset: () => void
  onSave: () => void
}) {
  const barRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const node = barRef.current
    if (!node) return
    const root = document.documentElement
    const update = () => {
      root.style.setProperty('--save-bar-height', `${node.offsetHeight}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      root.style.setProperty('--save-bar-height', '0px')
    }
  }, [])

  return (
    <div
      ref={barRef}
      role="region"
      aria-label="未保存的配置更改"
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-3 border-t border-[var(--line)] bg-[var(--surface-top)] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6 min-[840px]:sticky min-[840px]:inset-x-auto min-[840px]:bottom-4 min-[840px]:z-20 min-[840px]:mt-5 min-[840px]:rounded-[20px] min-[840px]:border min-[840px]:border-[var(--line)] min-[840px]:px-5 min-[840px]:py-3 min-[840px]:pb-3"
    >
      <div className="flex items-center gap-2.5">
        <span className="size-2 flex-none rounded-full bg-[var(--warning)]" />
        <p className="text-[14px] font-medium text-[var(--text-1)]">
          运行时配置有未保存的更改
          <span className="ml-2 hidden text-[13px] font-normal text-[var(--text-2)] sm:inline">
            保存后将通过 PATCH /configs 立即应用
          </span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="default" size="sm" onClick={onReset} disabled={saving}>
          还原修改
        </Button>
        <Button variant="accent" size="sm" onClick={onSave} disabled={saving}>
          {saving ? <Spinner className="text-white" /> : <Save size={13} />}
          {saving ? '保存中…' : '保存并应用'}
        </Button>
      </div>
    </div>
  )
}

export function ConfigPage() {
  const configQuery = useMihomoQuery('config')
  const { client } = useMihomoCore()
  const { refresh, patchConfigs, reloadConfig, flushFakeIp, flushDns, restartCore } = useMihomoActions()
  const notify = useNotify()
  const [form, setForm] = useState<ConfigForm | null>(null)
  const [baseline, setBaseline] = useState<ConfigForm | null>(null)
  const formRef = useRef<ConfigForm | null>(null)
  const baselineRef = useRef<ConfigForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [reloadMode, setReloadMode] = useState<'path' | 'payload'>('payload')
  const [reloadPath, setReloadPath] = useState('')
  const [reloadPayload, setReloadPayload] = useState('')
  const [reloading, setReloading] = useState(false)
  const [flushingFakeIp, setFlushingFakeIp] = useState(false)
  const [flushingDns, setFlushingDns] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [restarting, setRestarting] = useState(false)

  const config = configQuery.data
  const isDemo = client?.kind === 'demo'
  const dirty = useMemo(
    () => Boolean(form && baseline && JSON.stringify(form) !== JSON.stringify(baseline)),
    [baseline, form],
  )
  formRef.current = form
  baselineRef.current = baseline

  useEffect(() => {
    if (!config) return
    const next = readForm(config)
    const current = formRef.current
    const base = baselineRef.current
    if (!current || !base || JSON.stringify(current) === JSON.stringify(base)) {
      setForm(next)
      setBaseline(next)
    }
  }, [config])

  const update = <K extends keyof ConfigForm>(key: K, value: ConfigForm[K]) => {
    setForm((current) => (current ? { ...current, [key]: value } : current))
  }

  const applyConfig = async () => {
    if (!form) return
    const ports: Array<[string, number]> = [
      ['混合端口', form.mixedPort],
      ['SOCKS 端口', form.socksPort],
      ['HTTP 端口', form.port],
    ]
    const invalid = ports.find(([, port]) => !Number.isInteger(port) || port < 0 || port > 65535)
    if (invalid) {
      notify.error('端口参数无效', `${invalid[0]}必须是 0–65535 之间的整数`)
      return
    }
    if (form.routingMark < 0 || !Number.isInteger(form.routingMark)) {
      notify.error('Routing Mark 无效', '请输入大于或等于 0 的整数')
      return
    }
    if (form.geoAutoUpdate && (!Number.isFinite(form.geoUpdateInterval) || form.geoUpdateInterval < 1)) {
      notify.error('更新间隔无效', 'Geo 数据自动更新间隔至少为 1 小时')
      return
    }
    setSaving(true)
    const ok = await patchConfigs(toPatch(form), 180)
    setSaving(false)
    if (ok) {
      setBaseline(form)
      notify.success('配置已应用', `已保存运行时参数，当前模式为${modeLabel(form.mode)}`)
    }
  }

  const handleReload = async () => {
    const payload = reloadMode === 'path' ? { path: reloadPath.trim() } : { payload: reloadPayload }
    if (reloadMode === 'path' && !payload.path) {
      notify.error('请填写配置文件路径', '路径应为 mihomo 内核可访问的本地文件路径')
      return
    }
    if (reloadMode === 'payload' && !payload.payload?.trim()) {
      notify.error('请填写 YAML 配置内容', '粘贴完整的 mihomo YAML 配置后再重载')
      return
    }
    setReloading(true)
    const ok = await reloadConfig(payload)
    setReloading(false)
    if (ok) {
      notify.success('配置已重新加载', reloadMode === 'path' ? payload.path! : '已使用内联 YAML 配置')
      if (reloadMode === 'payload') setReloadPayload('')
    }
  }

  const handleFlushFakeIp = async () => {
    setFlushingFakeIp(true)
    const ok = await flushFakeIp()
    setFlushingFakeIp(false)
    if (ok) notify.success('FakeIP 缓存已清理', '后续请求会重新分配 FakeIP 映射')
  }

  const handleFlushDns = async () => {
    setFlushingDns(true)
    const ok = await flushDns()
    setFlushingDns(false)
    if (ok) notify.success('DNS 缓存已清理', '新的域名解析请求会重新向上游查询')
  }

  const handleRestart = async () => {
    setRestarting(true)
    const ok = await restartCore()
    setRestarting(false)
    setConfirmRestart(false)
    if (ok) notify.success('内核已重启', '配置已重新载入，连接与运行状态已刷新')
  }

  if (configQuery.isLoading || !form || !baseline) {
    return (
      <div>
        <PageHeader title="配置中心" description="正在读取运行时配置…" />
        <LoadingPanel rows={9} />
      </div>
    )
  }

  if (configQuery.isError) {
    return (
      <div>
        <PageHeader title="配置中心" description="运行时参数、重载与内核维护" />
        <ErrorPanel
          message={configQuery.error?.message ?? '无法读取运行时配置，请检查内核连接。'}
          onRetry={() => void refresh(['config'])}
        />
      </div>
    )
  }

  return (
    <div className={cn(dirty && 'pb-[calc(var(--save-bar-height,0px)+16px)] min-[840px]:pb-0')}>
      <PageHeader
        title="配置中心"
        description="调整内核运行时参数、重新加载 YAML 配置，并执行缓存清理或重启等维护操作。"
        actions={
          <>
            <SoftBadge tone={isDemo ? 'warning' : 'success'} dot className="h-9 px-3">
              {isDemo ? '演示内核参数' : '实时运行时配置'}
            </SoftBadge>
            <Button
              variant="default"
              size="md"
              onClick={() => {
                setForm(baseline)
                void refresh(['config'])
              }}
              disabled={saving}
            >
              <RotateCcw size={14} />
              重新读取
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 min-[840px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <PreferenceSection
            title="代理与监听"
            description="配置本地代理端口、局域网共享及上游调度模式"
          >
            <PreferenceRow
              title="出站代理模式"
              description="切换后立即影响新建连接的分流方式"
              className="flex-col items-stretch gap-3 sm:flex-row sm:items-center"
              end={
                <SegmentedControl
                  value={form.mode}
                  onChange={(value) => update('mode', value)}
                  size="sm"
                  ariaLabel="代理模式"
                  className="flex w-full sm:inline-flex sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
                  options={[
                    { value: 'rule', label: '规则模式' },
                    { value: 'global', label: '全局模式' },
                    { value: 'direct', label: '直连模式' },
                  ]}
                />
              }
            />
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--line)] px-4 py-4 sm:grid-cols-3">
              <Field label="混合端口" hint="Mixed">
                <input
                  type="number"
                  min={0}
                  max={65535}
                  value={form.mixedPort}
                  onChange={(event) => update('mixedPort', Number(event.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="SOCKS 端口" hint="SOCKS5">
                <input
                  type="number"
                  min={0}
                  max={65535}
                  value={form.socksPort}
                  onChange={(event) => update('socksPort', Number(event.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="HTTP 端口" hint="HTTP(S)">
                <input
                  type="number"
                  min={0}
                  max={65535}
                  value={form.port}
                  onChange={(event) => update('port', Number(event.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="绑定地址" hint="Bind Address" className="sm:col-span-2">
                <input
                  value={form.bindAddress}
                  onChange={(event) => update('bindAddress', event.target.value)}
                  placeholder="* 或 127.0.0.1"
                  className={inputClass}
                />
              </Field>
              <Field label="日志级别" hint="Log Level">
                <PlainSelect
                  value={form.logLevel}
                  onChange={(value) => update('logLevel', value)}
                  options={[
                    { value: 'silent', label: 'silent · 静默' },
                    { value: 'error', label: 'error · 仅错误' },
                    { value: 'warning', label: 'warning · 警告' },
                    { value: 'info', label: 'info · 信息' },
                    { value: 'debug', label: 'debug · 调试' },
                  ]}
                />
              </Field>
            </div>
            <div className="border-t border-[var(--line)]">
              <ToggleRow
                label="允许局域网连接"
                description="开启后同一局域网内的其他设备可通过本机代理端口访问网络，请确认已设置鉴权或防火墙。"
                checked={form.allowLan}
                onChange={(value) => update('allowLan', value)}
              />
              <ToggleRow
                label="启用 IPv6"
                description="允许解析与连接 IPv6 目标地址；关闭后仅使用 IPv4。"
                checked={form.ipv6}
                onChange={(value) => update('ipv6', value)}
              />
            </div>
          </PreferenceSection>

          <PreferenceSection
            title="路由与解析"
            description="调整并发连接、延迟统计口径、进程匹配与 Geo 数据更新"
          >
            <div>
              <ToggleRow
                label="TCP 并发"
                description="同时向多个解析地址发起连接，取最先成功的请求以降低握手延迟。"
                checked={form.tcpConcurrent}
                onChange={(value) => update('tcpConcurrent', value)}
              />
              <ToggleRow
                label="统一延迟"
                description="测速时统一完成握手与首包响应，使不同协议间的延迟数值更可比。"
                checked={form.unifiedDelay}
                onChange={(value) => update('unifiedDelay', value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--line)] px-4 py-4 sm:grid-cols-2">
              <Field label="进程匹配模式" hint="Find Process Mode">
                <PlainSelect
                  value={form.findProcessMode}
                  onChange={(value) => update('findProcessMode', value)}
                  options={[
                    { value: 'always', label: 'always · 始终查找' },
                    { value: 'strict', label: 'strict · 按需查找' },
                    { value: 'off', label: 'off · 关闭' },
                  ]}
                />
              </Field>
              <Field label="Geo 数据加载器" hint="Geodata Loader">
                <PlainSelect
                  value={form.geodataLoader}
                  onChange={(value) => update('geodataLoader', value)}
                  options={[
                    { value: 'standard', label: 'standard · 标准' },
                    { value: 'memconservative', label: 'memconservative · 省内存' },
                  ]}
                />
              </Field>
            </div>
            <div className="border-t border-[var(--line)]">
              <ToggleRow
                label="自动更新 Geo 数据库"
                description="周期性拉取 GeoIP 与 GeoSite 数据，规则匹配会更准确。"
                checked={form.geoAutoUpdate}
                onChange={(value) => update('geoAutoUpdate', value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--line)] px-4 py-4 sm:grid-cols-2">
              <Field label="Geo 更新间隔" hint="小时">
                <input
                  type="number"
                  min={1}
                  max={720}
                  disabled={!form.geoAutoUpdate}
                  value={form.geoUpdateInterval}
                  onChange={(event) => update('geoUpdateInterval', Number(event.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="路由标记" hint="Routing Mark · 仅 Linux">
                <input
                  type="number"
                  min={0}
                  value={form.routingMark}
                  onChange={(event) => update('routingMark', Number(event.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="出站网卡" hint="Interface Name · 可选" className="sm:col-span-2">
                <input
                  value={form.interfaceName}
                  onChange={(event) => update('interfaceName', event.target.value)}
                  placeholder="留空表示由系统自动选择默认网卡"
                  className={inputClass}
                />
              </Field>
            </div>
          </PreferenceSection>

          <PreferenceSection
            title="TUN 虚拟网卡"
            description="开启后接管系统全局流量；通常需要管理员或 root 权限"
          >
            <PreferenceRow
              title="启用 TUN 模式"
              description="创建虚拟网卡并接管不遵守系统代理的应用流量。修改后需保存并应用。"
              end={
                <div className="flex items-center gap-2.5">
                  <SoftBadge tone={form.tunEnable ? 'accent' : 'neutral'}>
                    {form.tunEnable ? '已开启' : '未开启'}
                  </SoftBadge>
                  <NativeSwitch
                    checked={form.tunEnable}
                    onChange={(value) => update('tunEnable', value)}
                    label="启用 TUN 模式"
                  />
                </div>
              }
            />
            <div
              className={cn(
                'grid grid-cols-1 gap-4 border-t border-[var(--line)] px-4 py-4 sm:grid-cols-2',
                !form.tunEnable && 'pointer-events-none opacity-55',
              )}
            >
              <Field label="协议栈" hint="Stack">
                <PlainSelect
                  value={form.tunStack}
                  onChange={(value) => update('tunStack', value)}
                  disabled={!form.tunEnable}
                  options={[
                    { value: 'mixed', label: 'mixed · 混合（推荐）' },
                    { value: 'system', label: 'system · 系统栈' },
                    { value: 'gvisor', label: 'gvisor · 用户态栈' },
                  ]}
                />
              </Field>
              <Field label="设备名称" hint="Device">
                <input
                  value={form.tunDevice}
                  disabled={!form.tunEnable}
                  onChange={(event) => update('tunDevice', event.target.value)}
                  placeholder="Mihomo"
                  className={inputClass}
                />
              </Field>
            </div>
            <div
              className={cn(
                'border-t border-[var(--line)]',
                !form.tunEnable && 'pointer-events-none opacity-55',
              )}
            >
              <ToggleRow
                label="自动配置路由"
                description="由内核自动添加系统路由表，将流量导向 TUN 虚拟网卡。"
                checked={form.tunAutoRoute}
                disabled={!form.tunEnable}
                onChange={(value) => update('tunAutoRoute', value)}
              />
              <ToggleRow
                label="自动探测出站接口"
                description="自动识别默认物理网卡，避免代理回环并保证出站正确。"
                checked={form.tunAutoDetectInterface}
                disabled={!form.tunEnable}
                onChange={(value) => update('tunAutoDetectInterface', value)}
              />
            </div>
          </PreferenceSection>
        </div>

        <div className="min-w-0">
          <PreferenceSection
            title="重新加载配置"
            description="使用文件路径或内联 YAML 热重载内核配置"
          >
            <div className="px-4 py-4">
              <SegmentedControl
                value={reloadMode}
                onChange={setReloadMode}
                className="mb-4 flex w-full [&>button]:flex-1"
                ariaLabel="重载来源"
                options={[
                  { value: 'payload', label: 'YAML 内容', icon: <FileCode2 size={13} /> },
                  { value: 'path', label: '文件路径', icon: <FileText size={13} /> },
                ]}
              />
              {reloadMode === 'path' ? (
                <div>
                  <Field label="配置文件路径" hint="内核所在主机上的路径">
                    <input
                      value={reloadPath}
                      onChange={(event) => setReloadPath(event.target.value)}
                      placeholder="例如 /etc/mihomo/config.yaml 或 D:\mihomo\config.yaml"
                      className={cn(inputClass, 'text-[14px]')}
                    />
                  </Field>
                  <p className="mt-2 text-[12px] leading-relaxed text-[var(--text-3)]">
                    路径必须位于内核进程可访问的文件系统中，且不能指向未授权的任意文件。
                  </p>
                </div>
              ) : (
                <div>
                  <Field label="YAML 配置内容" hint="将覆盖当前运行时配置">
                    <textarea
                      value={reloadPayload}
                      onChange={(event) => setReloadPayload(event.target.value)}
                      rows={9}
                      spellCheck={false}
                      placeholder={'mixed-port: 7890\nmode: rule\nlog-level: info\n\nproxies: []\nproxy-groups: []\nrules:\n  - MATCH,DIRECT'}
                      className={cn(
                        inputClass,
                        'h-auto min-h-[200px] resize-y py-3 text-[13px] leading-relaxed',
                      )}
                    />
                  </Field>
                  <p className="mt-2 text-[12px] leading-relaxed text-[var(--text-3)]">
                    重载会完整替换当前配置。建议先在本地校验 YAML 语法并在维护窗口执行。
                  </p>
                </div>
              )}
              <Button
                variant="accent"
                size="md"
                className="mt-4 w-full"
                onClick={() => void handleReload()}
                disabled={reloading}
              >
                {reloading ? <Spinner className="text-white" /> : <ArchiveRestore size={14} />}
                {reloading ? '正在重载配置…' : '重载配置'}
              </Button>
            </div>
          </PreferenceSection>

          <PreferenceSection title="内核维护" description="清理缓存与重启内核等操作">
            <PreferenceRow
              title="清理 FakeIP 缓存"
              description="释放 FakeIP 地址池中已有映射，后续请求会重新分配。"
              start={
                <span className="grid size-9 flex-none place-items-center rounded-[12px] bg-[var(--info-soft)] text-[var(--info)]">
                  <Database size={16} />
                </span>
              }
              end={
                <Button variant="default" size="sm" onClick={() => void handleFlushFakeIp()} disabled={flushingFakeIp}>
                  {flushingFakeIp ? <Spinner /> : <Eraser size={13} />}
                  清理
                </Button>
              }
            />
            <PreferenceRow
              title="清理 DNS 缓存"
              description="丢弃已缓存的域名解析结果，立即重新向上游查询。"
              start={
                <span className="grid size-9 flex-none place-items-center rounded-[12px] bg-[var(--warning-soft)] text-[var(--warning)]">
                  <HardDrive size={16} />
                </span>
              }
              end={
                <Button variant="default" size="sm" onClick={() => void handleFlushDns()} disabled={flushingDns}>
                  {flushingDns ? <Spinner /> : <Trash2 size={13} />}
                  清理
                </Button>
              }
            />
            <PreferenceRow
              title="重启 mihomo 内核"
              description="所有活跃连接会中断，内核重新载入配置并恢复服务。"
              start={
                <span className="grid size-9 flex-none place-items-center rounded-[12px] bg-[var(--danger-soft)] text-[var(--danger)]">
                  <Power size={16} />
                </span>
              }
              end={
                <Button variant="danger" size="sm" onClick={() => setConfirmRestart(true)}>
                  <RotateCcw size={13} />
                  重启
                </Button>
              }
            />
            <div className="border-t border-[var(--line)] p-4">
              <div className="flex items-start gap-2 rounded-[12px] bg-[var(--warning-soft)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--text-2)]">
                <AlertTriangle size={14} className="mt-0.5 flex-none text-[var(--warning)]" />
                部分运行时参数需要内核版本支持；若接口返回 404 或参数错误，请升级 mihomo 或通过 YAML 重载。
              </div>
            </div>
          </PreferenceSection>
        </div>
      </div>

      {dirty ? (
        <SaveBar
          saving={saving}
          onReset={() => setForm(baseline)}
          onSave={() => void applyConfig()}
        />
      ) : null}

      <ConfirmDialog
        open={confirmRestart}
        onOpenChange={setConfirmRestart}
        title="确认重启 mihomo 内核？"
        description="重启期间代理服务会短暂不可用，当前所有活跃连接将被中断；内核恢复后配置会重新载入。"
        confirmLabel="重启内核"
        loading={restarting}
        onConfirm={() => void handleRestart()}
      >
        <div className="coui-inset flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] text-[var(--text-2)]">
          <Network size={15} className="flex-none text-[var(--danger)]" />
          目标控制器：<span className="min-w-0 break-all font-mono text-[var(--text-1)]">{client?.endpoint ?? '—'}</span>
        </div>
      </ConfirmDialog>
    </div>
  )
}
