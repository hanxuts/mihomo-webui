import { useLayoutEffect, type ReactNode } from 'react'

import { usePageChrome } from '@/context/page-chrome'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  actions,
  className,
}: {
  title: string
  actions?: ReactNode
  className?: string
}) {
  const { setTitle } = usePageChrome()

  useLayoutEffect(() => {
    setTitle(title)
  }, [setTitle, title])

  if (!actions) return null

  return (
    <div className={cn('mb-4 flex flex-wrap items-center justify-end gap-2', className)}>
      {actions}
    </div>
  )
}
