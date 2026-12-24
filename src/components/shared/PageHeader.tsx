import { useLayoutEffect, type ReactNode } from 'react'

import { usePageChrome } from '@/context/page-chrome'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}) {
  const { setTitle } = usePageChrome()

  useLayoutEffect(() => {
    setTitle(title)
  }, [setTitle, title])

  if (!description && !actions) return null

  return (
    <div className={cn('mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between', className)}>
      {description ? (
        <p className="max-w-3xl text-[13px] leading-[1.38] text-[var(--text-2)]">{description}</p>
      ) : null}
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
