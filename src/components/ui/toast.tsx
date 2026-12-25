import type * as React from 'react'
import { Toast as BaseToast } from '@base-ui/react/toast'

import { cn } from '@/lib/utils'

export const ToastProvider = BaseToast.Provider
export const useToast = BaseToast.useToastManager

const GAP = '0.75rem'

export function Toast({
  toast,
  children,
  className,
  ...props
}: BaseToast.Root.Props) {
  return (
    <BaseToast.Root
      toast={toast}
      {...props}
      style={{ '--gap': GAP } as React.CSSProperties}
      className={cn(
        'coui-material-pop absolute right-0 bottom-0 left-auto w-full origin-bottom select-none rounded-[24px]',
        'z-[calc(1000-var(--toast-index))]',
        '[--offset-y:calc(var(--toast-offset-y)*-1+(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))]',
        '[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]',
        '[transition:transform_420ms_cubic-bezier(0.3,0,0.1,1),opacity_150ms_ease]',
        'data-[swiping]:transition-none',
        'data-[starting-style]:[transform:translateY(150%)]',
        'data-[limited]:opacity-0',
        'data-[ending-style]:opacity-0',
        'data-[ending-style]:[transform:translateY(150%)]',
        'data-[ending-style]:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]',
        'data-[ending-style]:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]',
        'data-[ending-style]:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
        'data-[ending-style]:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
        "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        className,
      )}
    >
      <BaseToast.Content className="flex items-start gap-3 p-4">{children}</BaseToast.Content>
    </BaseToast.Root>
  )
}

export function ToastTitle({ className, ...props }: BaseToast.Title.Props) {
  return (
    <BaseToast.Title
      {...props}
      className={cn(
        'text-[16px] leading-[1.36] font-medium text-[var(--text-1)]',
        className,
      )}
    />
  )
}

export function ToastDescription({ className, ...props }: BaseToast.Description.Props) {
  return (
    <BaseToast.Description
      {...props}
      className={cn('mt-1 text-[13px] leading-[1.38] text-[var(--text-2)]', className)}
    />
  )
}

export function ToastAction({ className, ...props }: BaseToast.Action.Props) {
  return (
    <BaseToast.Action
      {...props}
      className={cn(
        'mt-2 inline-flex cursor-default items-center justify-center rounded-full px-3 py-1.5',
        'text-[13px] font-medium text-[var(--accent-text)] outline-none transition-colors duration-150',
        'hover:bg-[var(--hover-layer)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        className,
      )}
    />
  )
}

const XIcon = (
  <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden>
    <path
      d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
)

export function ToastClose({ className, ...props }: BaseToast.Close.Props) {
  return (
    <BaseToast.Close
      {...props}
      className={cn(
        'ml-auto inline-flex size-7 flex-none cursor-default items-center justify-center rounded-full',
        'text-[var(--text-2)] outline-none transition-[background-color,color] duration-150',
        'hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        className,
      )}
    >
      {XIcon}
      <span className="sr-only">关闭通知</span>
    </BaseToast.Close>
  )
}

export function Toaster({ className, ...props }: BaseToast.Viewport.Props) {
  const { toasts } = BaseToast.useToastManager()

  return (
    <BaseToast.Portal>
      <BaseToast.Viewport
        {...props}
        className={cn(
          'fixed right-4 bottom-[calc(16px+env(safe-area-inset-bottom)+var(--bottom-nav-height,70px)+var(--bottom-nav-gap,12px)+var(--save-bar-height,0px)+8px)] z-300 w-[calc(100vw-2rem)] outline-none sm:right-6 sm:w-[360px]',
          className,
        )}
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast}>
            <div className="min-w-0 flex-1">
              <ToastTitle />
              <ToastDescription />
              {toast.actionProps ? <ToastAction /> : null}
            </div>
            <ToastClose />
          </Toast>
        ))}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  )
}
