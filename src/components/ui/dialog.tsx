import type { ReactNode } from 'react'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { cn } from '@/lib/utils'

export const Dialog = BaseDialog.Root
export const DialogTrigger = BaseDialog.Trigger
export const DialogClose = BaseDialog.Close

export function DialogContent({
  children,
  className,
  ...popupProps
}: BaseDialog.Popup.Props) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-200 bg-[var(--scrim)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
      <BaseDialog.Popup
        {...popupProps}
        className={cn(
          'coui-material-pop fixed inset-x-3 bottom-[calc(var(--bottom-nav-gap)+env(safe-area-inset-bottom))] z-201 mx-auto max-h-[calc(100dvh-64px)] w-auto overflow-y-auto rounded-[32px] p-6 outline-none',
          'min-[840px]:inset-x-auto min-[840px]:top-1/2 min-[840px]:bottom-auto min-[840px]:left-1/2 min-[840px]:w-[360px] min-[840px]:max-w-[calc(100vw-2rem)] min-[840px]:-translate-x-1/2 min-[840px]:-translate-y-1/2',
          'transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.3,0,0.1,1)] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0',
          'min-[840px]:data-[ending-style]:scale-95 min-[840px]:data-[starting-style]:scale-95',
          className,
        )}
      >
        {children}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  )
}

export function DialogTitle({ className, ...props }: BaseDialog.Title.Props) {
  return (
    <BaseDialog.Title
      {...props}
      className={cn(
        'text-center text-[18px] leading-[1.36] font-[550] text-[var(--text-1)]',
        className,
      )}
    />
  )
}

export function DialogDescription({ className, ...props }: BaseDialog.Description.Props) {
  return (
    <BaseDialog.Description
      {...props}
      className={cn(
        'mt-2 text-center text-[13px] leading-[1.38] text-[var(--text-2)]',
        className,
      )}
    />
  )
}

export function DialogActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mt-6 flex justify-end gap-2', className)}>{children}</div>
}

const XIcon = (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden>
    <path
      d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
)

export function DialogDismiss({ className, ...props }: BaseDialog.Close.Props) {
  return (
    <BaseDialog.Close
      {...props}
      className={cn(
        'absolute top-4 right-4 inline-flex size-8 cursor-default items-center justify-center rounded-full outline-none',
        'text-[var(--text-2)] transition-[background-color,color] duration-150',
        'hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        className,
      )}
    >
      {XIcon}
      <span className="sr-only">关闭</span>
    </BaseDialog.Close>
  )
}
