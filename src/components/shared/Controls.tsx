import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { LoaderCircle, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PreferenceRow } from '@/components/shared/Preferences'
import { cn } from '@/lib/utils'

export function IconButton({
  label,
  children,
  className,
  tone = 'default',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  tone?: 'default' | 'accent' | 'danger'
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        'inline-flex size-11 flex-none items-center justify-center rounded-full border-none bg-transparent text-[var(--text-2)] outline-none transition-[background-color,color,transform] duration-150',
        'hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)] active:scale-[0.96]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        'disabled:pointer-events-none disabled:text-[var(--text-disabled)]',
        tone === 'accent' && 'text-[var(--accent-text)]',
        tone === 'danger' && 'hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn('animate-spin', className)} size={15} strokeWidth={2.2} />
}

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  hint?: string
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
  ariaLabel,
}: {
  value: T
  onChange: (value: T) => void
  options: SegmentOption<T>[]
  className?: string
  size?: 'sm' | 'md'
  ariaLabel?: string
}) {
  const buttonsRef = useRef<Array<HTMLButtonElement | null>>([])
  const activeIndex = Math.max(
    options.findIndex((option) => option.value === value),
    0,
  )

  const move = (nextIndex: number) => {
    const next = options[(nextIndex + options.length) % options.length]
    if (!next) return
    onChange(next.value)
    buttonsRef.current[(nextIndex + options.length) % options.length]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex flex-none items-center rounded-full bg-[var(--chip-bg)]',
        size === 'sm' ? 'h-8 p-0.5' : 'h-10 p-1',
        className,
      )}
    >
      {options.map((option, index) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttonsRef.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={index === activeIndex ? 0 : -1}
            title={option.hint}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                event.preventDefault()
                move(activeIndex + 1)
              } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault()
                move(activeIndex - 1)
              } else if (event.key === 'Home') {
                event.preventDefault()
                move(0)
              } else if (event.key === 'End') {
                event.preventDefault()
                move(options.length - 1)
              }
            }}
            className={cn(
              'relative inline-flex h-full flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-[14px] leading-[1.38] font-medium whitespace-nowrap outline-none transition-[background-color,color] duration-200',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
              active
                ? 'bg-[var(--segment-indicator)] text-[var(--text-1)]'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)]',
              size === 'sm' && 'px-3 text-[13px]',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function LoadingPanel({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div
      className={cn('coui-card p-6', className)}
      aria-busy="true"
      aria-label="加载中"
    >
      <div className="flex items-center gap-3">
        <div className="skeleton-shimmer size-10 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="skeleton-shimmer h-3 w-1/3 rounded-full" />
          <div className="skeleton-shimmer h-2.5 w-1/2 rounded-full" />
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="skeleton-shimmer h-9 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}

export function ErrorPanel({
  title = '数据加载失败',
  message,
  onRetry,
  className,
}: {
  title?: string
  message?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'coui-card flex flex-col items-center px-6 py-12 text-center',
        className,
      )}
    >
      <span className="grid size-12 place-items-center rounded-xl bg-[var(--danger-soft)] text-[var(--danger)]">
        <WifiOff size={21} />
      </span>
      <h3 className="mt-4 text-[16px] font-medium text-[var(--text-1)]">{title}</h3>
      {message ? (
        <p className="mt-1.5 max-w-md text-[13px] leading-[1.38] text-[var(--text-2)]">{message}</p>
      ) : null}
      {onRetry ? (
        <Button variant="accent" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw size={13} />
          重新加载
        </Button>
      ) : null}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-5 py-12 text-center', className)}>
      <span className="grid size-12 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
        {icon ?? <TriangleAlert size={20} />}
      </span>
      <h3 className="mt-3.5 text-[16px] font-medium text-[var(--text-1)]">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-[13px] leading-[1.38] text-[var(--text-2)]">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-[12px] leading-[1.38] font-medium text-[var(--text-2)]">
        <span>{label}</span>
        {hint ? <span className="text-[12px] font-normal text-[var(--text-3)]">{hint}</span> : null}
      </span>
      {children}
    </label>
  )
}

export function PlainSelect({
  value,
  onChange,
  options,
  className,
  ariaLabel,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  className?: string
  ariaLabel?: string
  disabled?: boolean
}) {
  return (
    <div className={cn('relative', className)}>
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'coui-field h-11 w-full appearance-none pr-9 pl-4 font-medium',
          'hover:border-[var(--outline)] focus:border-[var(--accent)]',
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <svg
        viewBox="0 0 10 6"
        className="pointer-events-none absolute top-1/2 right-3.5 w-2.5 -translate-y-1/2 text-[var(--text-3)]"
        fill="none"
        aria-hidden="true"
      >
        <path d="m1 1 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <PreferenceRow
      title={label}
      description={description}
      disabled={disabled}
      end={
        <NativeSwitch
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          label={label}
        />
      }
    />
  )
}

export function NativeSwitch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 flex-none items-center rounded-full border-none p-0 outline-none transition-[background-color] duration-200',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        checked
          ? disabled
            ? 'bg-[var(--disabled-primary)]'
            : 'bg-[var(--accent)]'
          : disabled
            ? 'bg-[var(--switch-disabled-off)]'
            : 'bg-[var(--switch-off)]',
      )}
    >
      <span
        className={cn(
          'pointer-events-none block size-[18px] rounded-full transition-transform duration-200 ease-[cubic-bezier(0.3,0,0.1,1)]',
          disabled ? 'bg-[var(--disabled-thumb)]' : 'bg-white',
        )}
        style={{ transform: `translateX(${checked ? 20 : 0}px)`, marginLeft: 3 }}
      />
    </button>
  )
}
