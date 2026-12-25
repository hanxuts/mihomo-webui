import { useEffect, useState } from 'react'
import { CheckCircle2, Eye, EyeOff, Settings2, Wifi, XCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Field, IconButton, Spinner } from '@/components/shared/Controls'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useMihomoCore } from '@/context/mihomo'
import { useNotify } from '@/hooks/useNotify'
import { cn } from '@/lib/utils'

export function CoreSetupDialog({
  open,
  onSkip,
}: {
  open: boolean
  onSkip: () => void
}) {
  const navigate = useNavigate()
  const notify = useNotify()
  const { controller, connectionError, switchToLive } = useMihomoCore()
  const [endpoint, setEndpoint] = useState(controller.endpoint)
  const [secret, setSecret] = useState(controller.secret)
  const [showSecret, setShowSecret] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  useEffect(() => {
    if (!open) return
    setEndpoint(controller.endpoint)
    setSecret(controller.secret)
    setResult(null)
  }, [controller.endpoint, controller.secret, open])

  const status = result ?? (connectionError ? { ok: false, message: connectionError } : null)

  const handleConnect = async () => {
    if (!endpoint.trim()) {
      setResult({ ok: false, message: '请输入 mihomo 控制器地址' })
      return
    }
    setConnecting(true)
    const next = await switchToLive(endpoint, secret)
    setConnecting(false)
    setResult({ ok: next.ok, message: next.message })
    if (next.ok) notify.success('控制器已连接', next.message)
  }

  return (
    <Dialog open={open}>
      <DialogContent className="min-[840px]:w-[420px]">
        <DialogTitle className="text-left text-[20px]">添加核心</DialogTitle>
        <DialogDescription className="text-left">
          未检测到可用的 mihomo 控制器。请开启 external-controller 后填写地址与密钥。
        </DialogDescription>

        <div className="mt-4 space-y-3">
          <Field label="控制器地址" hint="External Controller">
            <Input
              aria-label="控制器地址"
              value={endpoint}
              onChange={(event) => {
                setEndpoint(event.target.value)
                setResult(null)
              }}
              placeholder="http://127.0.0.1:9090"
              spellCheck={false}
              autoComplete="off"
              inputClassName="font-mono text-[14px]"
            />
          </Field>
          <Field label="控制器密钥" hint="Secret · 可留空">
            <Input
              aria-label="控制器密钥"
              type={showSecret ? 'text' : 'password'}
              value={secret}
              onChange={(event) => {
                setSecret(event.target.value)
                setResult(null)
              }}
              placeholder="external-controller secret"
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
        </div>

        {status ? (
          <div
            className={cn(
              'mt-3 flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-[13px] leading-[1.38]',
              status.ok
                ? 'bg-[var(--success-soft)] text-[var(--success)]'
                : 'bg-[var(--danger-soft)] text-[var(--danger)]',
            )}
            role="status"
          >
            {status.ok ? (
              <CheckCircle2 size={15} className="mt-0.5 flex-none" />
            ) : (
              <XCircle size={15} className="mt-0.5 flex-none" />
            )}
            <span className="min-w-0 font-medium break-words">{status.message}</span>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="default"
            size="md"
            onClick={() => {
              onSkip()
              navigate('/settings')
            }}
            disabled={connecting}
          >
            <Settings2 size={14} />
            在偏好设置中配置
          </Button>
          <Button variant="accent" size="md" onClick={() => void handleConnect()} disabled={connecting}>
            {connecting ? <Spinner className="text-white" /> : <Wifi size={14} />}
            {connecting ? '正在连接…' : '保存并连接'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
