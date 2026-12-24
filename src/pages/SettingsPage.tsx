import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  Cloud,
  DatabaseZap,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  Plus,
  Radio,
  Save,
  Server,
  Sparkles,
  Trash2,
  Wand2,
  Wifi,
  XCircle,
} from 'lucide-react'

import { SoftBadge } from '@/components/shared/Badges'
import { Field, IconButton, NativeSwitch, Spinner } from '@/components/shared/Controls'
import { PageHeader } from '@/components/shared/PageHeader'
import {
  PreferenceRow,
  PreferenceSection,
  RadioPreference,
} from '@/components/shared/Preferences'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAppearance } from '@/context/appearance'
import { useMihomoCore } from '@/context/mihomo'
import { useMihomoQuery } from '@/hooks/useMihomoQuery'
import { useNotify } from '@/hooks/useNotify'
import { maskSecret } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ConnectionProfile } from '@/types/mihomo'

function ControllerStatus({
  isDemo,
  streamStatus,
  online,
}: {
  isDemo: boolean
  streamStatus: string
  online: boolean
}) {
  return (
    <div className="coui-inset flex items-center gap-3 px-4 py-3">
      <span
        className={cn(
          'grid size-9 flex-none place-items-center rounded-[10px]',
          isDemo
            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
            : online
              ? 'bg-[var(--success-soft)] text-[var(--success)]'
              : 'bg-[var(--info-soft)] text-[var(--info)]',
        )}
      >
        {isDemo ? <Sparkles size={16} /> : <Radio size={16} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium break-words text-[var(--text-1)]">
          {isDemo ? '演示数据模式' : online ? '实时控制器已连接' : '尚未连接控制器'}
        </p>
        <p className="mt-0.5 text-[13px] leading-[1.38] break-words text-[var(--text-2)]">
          {isDemo
            ? '本地模拟引擎驱动，所有页面操作仅作用于演示数据'
            : streamStatus === 'open'
              ? 'REST 与 WebSocket 流均处于在线状态'
              : `WebSocket 状态：${streamStatus}`}
        </p>
      </div>
      <SoftBadge tone={isDemo ? 'warning' : online ? 'success' : 'info'} dot>
        {isDemo ? 'DEMO' : online ? 'LIVE' : 'IDLE'}
      </SoftBadge>
    </div>
  )
}

export function SettingsPage() {
  const { theme, reduceMotion, resolvedTheme, setTheme, setReduceMotion } = useAppearance()
  const {
    client,
    controller,
    demoReason,
    streamStatus,
    profiles,
    probe,
    switchToLive,
    switchToDemo,
    saveProfile,
    removeProfile,
    applyProfile,
  } = useMihomoCore()
  const versionQuery = useMihomoQuery('version', { enabled: Boolean(client) })
  const notify = useNotify()

  const [endpoint, setEndpoint] = useState(controller.endpoint)
  const [secret, setSecret] = useState(controller.secret)
  const [showSecret, setShowSecret] = useState(false)
  const [testing, setTesting] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [probeResult, setProbeResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [profileName, setProfileName] = useState('')
  const [profileEndpoint, setProfileEndpoint] = useState('http://127.0.0.1:9090')
  const [profileSecret, setProfileSecret] = useState('')
  const [applyingId, setApplyingId] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  const isDemo = client?.kind === 'demo'
  const online = client?.kind === 'live'

  useEffect(() => {
    setEndpoint(controller.endpoint)
    setSecret(controller.secret)
  }, [controller.endpoint, controller.secret])

  const handleProbe = async () => {
    if (!endpoint.trim()) {
      setProbeResult({ ok: false, message: '请输入 mihomo 控制器地址' })
      return
    }
    setTesting(true)
    const result = await probe(endpoint, secret)
    setTesting(false)
    setProbeResult({ ok: result.ok, message: result.message })
  }

  const handleConnect = async () => {
    if (!endpoint.trim()) {
      setProbeResult({ ok: false, message: '请输入 mihomo 控制器地址' })
      return
    }
    setConnecting(true)
    const result = await switchToLive(endpoint, secret)
    setConnecting(false)
    setProbeResult({ ok: result.ok, message: result.message })
    if (result.ok) notify.success('已连接真实控制器', result.message)
    else notify.error('连接控制器失败', result.message)
  }

  const handleUseDemo = () => {
    switchToDemo()
    setProbeResult({ ok: true, message: '已切换为演示数据，可随时重新连接真实控制器' })
    notify.info('已切换到演示数据', '本地模拟引擎将接管所有页面数据与交互')
  }

  const handleSaveProfile = () => {
    if (!profileName.trim() || !profileEndpoint.trim()) {
      notify.error('请填写方案名称与控制器地址')
      return
    }
    setSavingProfile(true)
    const created = saveProfile(profileName, profileEndpoint, profileSecret)
    setSavingProfile(false)
    if (!created) {
      notify.error('保存方案失败', '请检查方案名称与控制器地址是否有效')
      return
    }
    setProfileName('')
    setProfileSecret('')
    notify.success('控制器方案已保存', `${created.name} · ${created.endpoint}`)
  }

  const handleApplyProfile = async (profile: ConnectionProfile) => {
    setApplyingId(profile.id)
    const result = await applyProfile(profile.id)
    setApplyingId(null)
    setProbeResult({ ok: result.ok, message: result.message })
    if (result.ok) notify.success('已应用控制器方案', `${profile.name} · ${result.message}`)
    else notify.error('应用方案失败', result.message)
  }

  const handleRemoveProfile = (profile: ConnectionProfile) => {
    removeProfile(profile.id)
    notify.info('已删除控制器方案', profile.name)
  }

  const kernelDetail = versionQuery.data
    ? versionQuery.data.os
      ? `${versionQuery.data.os} / ${versionQuery.data.arch ?? '—'}`
      : versionQuery.data.meta
        ? 'Meta 内核 · 实时控制器'
        : '实时控制器'
    : '等待版本信息'

  return (
    <div>
      <PageHeader
        title="偏好设置"
        description="管理明暗外观、动效偏好，以及 mihomo 控制器连接与本地保存的连接方案。"
        actions={
          <SoftBadge tone="accent" className="h-9 px-3">
            <Wand2 size={13} />
            所有外观更改即时生效
          </SoftBadge>
        }
      />

      <PreferenceSection
        title="明暗模式"
        description="选择明暗主题与动效偏好，设置会保存在当前浏览器中"
        action={<SoftBadge tone="neutral">{resolvedTheme === 'dark' ? '当前：深色' : '当前：浅色'}</SoftBadge>}
      >
        <RadioPreference
          name="settings-theme"
          label="浅色"
          description="始终使用浅色外观"
          checked={theme === 'light'}
          onChange={() => setTheme('light')}
        />
        <RadioPreference
          name="settings-theme"
          label="深色"
          description="始终使用深色外观"
          checked={theme === 'dark'}
          onChange={() => setTheme('dark')}
        />
        <RadioPreference
          name="settings-theme"
          label="跟随系统"
          description="随设备外观自动切换"
          checked={theme === 'system'}
          onChange={() => setTheme('system')}
        />
        <PreferenceRow
          title="减少动态效果"
          description="关闭页面过渡与动画效果；系统开启“减少动态效果”时也会自动生效。"
          end={
            <NativeSwitch
              checked={reduceMotion}
              onChange={setReduceMotion}
              label="减少动态效果"
            />
          }
        />
      </PreferenceSection>

      <div className="mb-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <PreferenceSection
          title="控制器连接"
          description="配置 mihomo 外部控制器的 REST 与 WebSocket 地址及密钥"
          className="xl:col-span-7"
          action={
            <Button variant="default" size="sm" onClick={handleUseDemo} disabled={isDemo}>
              <DatabaseZap size={13} />
              {isDemo ? '当前为演示模式' : '使用演示数据'}
            </Button>
          }
        >
          <div className="space-y-4 p-4">
            <ControllerStatus isDemo={isDemo} online={online} streamStatus={streamStatus} />
            {isDemo && demoReason ? (
              <div className="flex items-start gap-2.5 rounded-[12px] bg-[var(--warning-soft)] px-4 py-3 text-[13px] leading-[1.38] text-[var(--text-2)]">
                <Info size={14} className="mt-0.5 flex-none text-[var(--warning)]" />
                <span className="min-w-0 break-words">{demoReason}</span>
              </div>
            ) : null}
            <div>
              <Field label="控制器地址" hint="External Controller">
                <Input
                  aria-label="控制器地址"
                  value={endpoint}
                  onChange={(event) => {
                    setEndpoint(event.target.value)
                    setProbeResult(null)
                  }}
                  placeholder="http://127.0.0.1:9090"
                  spellCheck={false}
                  autoComplete="off"
                  inputClassName="font-mono text-[14px]"
                />
              </Field>
              <p className="mt-1.5 text-[12px] leading-[1.38] break-words text-[var(--text-3)]">
                填写 mihomo 配置中 <code className="font-mono">external-controller</code> 的完整监听地址。
                若通过内核的 <code className="font-mono">external-ui</code> 访问，通常可填写当前页面来源（同源）。
              </p>
            </div>
            <div>
              <Field label="控制器密钥" hint="Secret · 可留空">
                <Input
                  aria-label="控制器密钥"
                  type={showSecret ? 'text' : 'password'}
                  value={secret}
                  onChange={(event) => {
                    setSecret(event.target.value)
                    setProbeResult(null)
                  }}
                  placeholder="输入 external-controller 对应的 secret"
                  spellCheck={false}
                  autoComplete="off"
                  inputClassName="font-mono text-[14px]"
                  end={
                    <IconButton
                      label={showSecret ? '隐藏密钥' : '显示密钥'}
                      onClick={() => setShowSecret((value) => !value)}
                      className="-mr-3 size-9"
                    >
                      {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                    </IconButton>
                  }
                />
              </Field>
              <p className="mt-1.5 text-[12px] leading-[1.38] break-words text-[var(--text-3)]">
                密钥仅保存在当前浏览器的本地存储中，用于向控制器发送 Bearer 鉴权请求，不会上传到任何第三方。
              </p>
            </div>

            {probeResult ? (
              <div
                className={cn(
                  'flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-[13px] leading-[1.38]',
                  probeResult.ok
                    ? 'bg-[var(--success-soft)] text-[var(--success)]'
                    : 'bg-[var(--danger-soft)] text-[var(--danger)]',
                )}
                role="status"
              >
                {probeResult.ok ? (
                  <CheckCircle2 size={15} className="mt-0.5 flex-none" />
                ) : (
                  <XCircle size={15} className="mt-0.5 flex-none" />
                )}
                <span className="min-w-0 font-medium break-words">{probeResult.message}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="accent"
                size="md"
                onClick={() => void handleConnect()}
                disabled={connecting || testing}
              >
                {connecting ? <Spinner className="text-white" /> : <Wifi size={14} />}
                {connecting ? '正在连接…' : '保存并连接'}
              </Button>
              <Button
                variant="default"
                size="md"
                onClick={() => void handleProbe()}
                disabled={testing || connecting}
              >
                {testing ? <Spinner /> : <Radio size={14} />}
                {testing ? '正在探测…' : '测试连接'}
              </Button>
              <Button variant="default" size="md" onClick={handleUseDemo} disabled={isDemo}>
                <DatabaseZap size={14} />
                切换到演示数据
              </Button>
            </div>

            <div className="coui-inset p-4">
              <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--text-1)]">
                <LockKeyhole size={14} className="text-[var(--accent-text)]" />
                连接与安全提示
              </div>
              <ul className="mt-2 space-y-1.5 text-[13px] leading-[1.38] break-words text-[var(--text-2)]">
                <li>• 远程访问控制器时建议使用 HTTPS 反向代理，并启用强随机密钥。</li>
                <li>• 浏览器直连不同端口需要内核或反向代理允许对应来源的跨域请求（CORS）。</li>
                <li>• 不要把未受鉴权的控制器直接暴露在公网；可通过 mihomo 的 <code className="font-mono">external-ui</code> 同源托管本界面，避免跨域配置。</li>
              </ul>
            </div>
          </div>
        </PreferenceSection>

        <PreferenceSection
          title="连接方案"
          description="保存多个控制器地址与密钥，随时一键切换"
          className="xl:col-span-5"
          action={<SoftBadge tone="accent">{profiles.length} 个方案</SoftBadge>}
        >
          <div className="p-4">
            {profiles.length === 0 ? (
              <div className="coui-inset px-4 py-7 text-center">
                <span className="mx-auto grid size-10 place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Cloud size={18} />
                </span>
                <p className="mt-3 text-[14px] font-medium text-[var(--text-1)]">还没有保存的方案</p>
                <p className="mx-auto mt-1 max-w-xs text-[13px] leading-[1.38] text-[var(--text-2)]">
                  将常用的本机、软路由或远程控制器保存为方案，之后无需重复输入地址与密钥。
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {profiles.map((profile) => {
                  const isCurrent =
                    online &&
                    profile.endpoint.replace(/\/+$/, '') === controller.endpoint.replace(/\/+$/, '') &&
                    profile.secret === controller.secret
                  const applying = applyingId === profile.id
                  return (
                    <div
                      key={profile.id}
                      className={cn(
                        'flex items-center gap-3 rounded-[12px] border p-3 transition',
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-transparent bg-[var(--surface)]',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-9 flex-none place-items-center rounded-[10px]',
                          isCurrent
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[var(--chip-bg)] text-[var(--text-2)]',
                        )}
                      >
                        <Server size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="min-w-0 text-[14px] font-medium break-words text-[var(--text-1)]">
                            {profile.name}
                          </p>
                          {isCurrent ? <SoftBadge tone="accent">当前</SoftBadge> : null}
                        </div>
                        <p className="mt-0.5 font-mono text-[12px] break-all text-[var(--text-2)]">
                          {profile.endpoint.replace(/^https?:\/\//, '')}
                        </p>
                        <p className="mt-0.5 text-[12px] break-words text-[var(--text-3)]">
                          密钥：{profile.secret ? maskSecret(profile.secret) : '未设置'}
                        </p>
                      </div>
                      <div className="flex flex-none items-center gap-1">
                        <Button
                          variant={isCurrent ? 'default' : 'accent'}
                          size="sm"
                          onClick={() => void handleApplyProfile(profile)}
                          disabled={applying || isCurrent}
                        >
                          {applying ? <Spinner /> : <ChevronRight size={12} />}
                          {isCurrent ? '使用中' : applying ? '连接中' : '应用'}
                        </Button>
                        <IconButton
                          label={`删除方案 ${profile.name}`}
                          tone="danger"
                          onClick={() => handleRemoveProfile(profile)}
                          className="size-9"
                        >
                          <Trash2 size={13} />
                        </IconButton>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="mt-4 border-t border-[var(--line)] pt-4">
              <div className="mb-3 flex items-center gap-2">
                <Plus size={14} className="text-[var(--accent-text)]" />
                <p className="text-[14px] font-medium text-[var(--text-1)]">添加连接方案</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="方案名称" className="sm:col-span-2">
                  <Input
                    aria-label="方案名称"
                    value={profileName}
                    onChange={(event) => setProfileName(event.target.value)}
                    placeholder="例如：本机内核 / 家中软路由"
                  />
                </Field>
                <Field label="控制器地址">
                  <Input
                    aria-label="方案控制器地址"
                    value={profileEndpoint}
                    onChange={(event) => setProfileEndpoint(event.target.value)}
                    placeholder="http://127.0.0.1:9090"
                    spellCheck={false}
                    autoComplete="off"
                    inputClassName="font-mono text-[14px]"
                  />
                </Field>
                <Field label="密钥（可选）">
                  <Input
                    aria-label="方案密钥"
                    type="password"
                    value={profileSecret}
                    onChange={(event) => setProfileSecret(event.target.value)}
                    placeholder="Bearer secret"
                    spellCheck={false}
                    autoComplete="off"
                    inputClassName="font-mono text-[14px]"
                  />
                </Field>
              </div>
              <div className="mt-3 flex justify-end">
                <Button variant="accent" size="md" onClick={handleSaveProfile} disabled={savingProfile}>
                  {savingProfile ? <Spinner className="text-white" /> : <Save size={14} />}
                  保存为新方案
                </Button>
              </div>
            </div>
          </div>
        </PreferenceSection>
      </div>

      <PreferenceSection
        title="关于 Mihomo 凝光控制台"
        description="COUI 17 设计规范 · 界面信息"
      >
        <PreferenceRow
          title="内核版本"
          description={kernelDetail}
          end={
            <span className="whitespace-nowrap text-[14px] font-medium text-[var(--text-1)]">
              {versionQuery.data?.version ?? '—'}
            </span>
          }
        />
        <PreferenceRow
          title="数据源"
          description={client?.endpoint.replace(/^https?:\/\//, '') ?? '—'}
          end={
            <span className="text-[14px] font-medium text-[var(--text-1)]">
              {isDemo ? '演示引擎' : '实时控制器'}
            </span>
          }
        />
        <PreferenceRow
          title="WebSocket"
          description="traffic · memory · connections · logs"
          end={
            <span className="text-[14px] font-medium break-words text-[var(--text-1)]">
              {streamStatus === 'open' ? '实时在线' : streamStatus}
            </span>
          }
        />
        <PreferenceRow
          title="界面版本"
          description="Mihomo 凝光控制台"
          end={<span className="whitespace-nowrap text-[14px] font-medium text-[var(--text-1)]">v1.0.0</span>}
        />
      </PreferenceSection>
    </div>
  )
}
