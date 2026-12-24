import { cn } from '@/lib/utils'

export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'grid size-10 flex-none place-items-center rounded-[12px] bg-[var(--accent)] text-white',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="size-full" fill="none">
        <circle cx="20" cy="20" r="12.4" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="2.4 3.2" />
        <circle cx="20" cy="20" r="8.6" fill="currentColor" fillOpacity="0.92" />
        <path d="M14.6 20.4 18 23.6l7-7.4" stroke="#0080FF" className="stroke-[var(--accent)]" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="30" cy="13.6" r="1.6" fill="currentColor" />
      </svg>
    </div>
  )
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandMark className={compact ? 'size-9' : undefined} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-1)]">
            Mihomo
          </span>
          <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-[1px] text-[10px] font-medium text-[var(--accent-text)]">
            凝光
          </span>
        </div>
      </div>
    </div>
  )
}
