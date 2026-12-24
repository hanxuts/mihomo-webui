import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function PreferenceSection({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={cn('mb-4 last:mb-0', className)}
    >
      <div className="flex items-center justify-between gap-3 px-4">
        <div className="min-w-0">
          <h2 className="text-[18px] leading-[1.36] font-[550] text-[var(--text-1)]">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-[13px] leading-[1.38] text-[var(--text-2)]">{description}</p>
          ) : null}
        </div>
        {action ? <div className="flex flex-none items-center gap-2">{action}</div> : null}
      </div>
      <div className="coui-card mt-2 overflow-hidden py-0.5">{children}</div>
    </section>
  )
}

export function PreferenceRow({
  title,
  description,
  start,
  end,
  disabled,
  className,
}: {
  title: string
  description?: string
  start?: ReactNode
  end?: ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <div
      className={cn('coui-pref-row', className)}
      data-disabled={disabled ? 'true' : undefined}
    >
      {start ? <div className="flex flex-none items-center">{start}</div> : null}
      <div className="min-w-0 flex-1">
        <p className="text-[16px] leading-[1.36] font-medium break-words text-[var(--text-1)]">
          {title}
        </p>
        {description ? (
          <p className="mt-0.5 text-[13px] leading-[1.38] break-words text-[var(--text-2)]">
            {description}
          </p>
        ) : null}
      </div>
      {end ? <div className="flex flex-none items-center">{end}</div> : null}
    </div>
  )
}

export function RadioPreference({
  name,
  label,
  description,
  checked,
  onChange,
}: {
  name: string
  label: string
  description?: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <label
      className="coui-pref-row cursor-pointer select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[-2px] has-[:focus-visible]:outline-[var(--accent)]"
      data-active={checked ? 'true' : undefined}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] leading-[1.36] font-medium break-words text-[var(--text-1)]">
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block text-[13px] leading-[1.38] break-words text-[var(--text-2)]">
            {description}
          </span>
        ) : null}
      </span>
      <input
        type="radio"
        name={name}
        value={label}
        aria-label={label}
        checked={checked}
        onChange={onChange}
        className="size-5 flex-none accent-[var(--accent)]"
      />
    </label>
  )
}
