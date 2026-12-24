import type * as React from 'react'
import { Input as BaseInput } from '@base-ui/react/input'

import { cn } from '@/lib/utils'

export interface InputProps extends BaseInput.Props {
  ref?: React.Ref<HTMLInputElement>
  className?: string
  start?: React.ReactNode
  end?: React.ReactNode
  inputClassName?: string
}

export function Input({ className, inputClassName, start, end, ref, ...props }: InputProps) {
  return (
    <div
      className={cn(
        'flex min-h-11 w-full items-center gap-2 rounded-[10px] border border-[var(--outline)] bg-transparent px-4 transition-[border-color,box-shadow,background-color] duration-150',
        'has-[input:focus-visible]:border-[var(--accent)] has-[input:focus-visible]:shadow-[0_0_0_3px_var(--focus-outline)]',
        'has-[input[aria-invalid=true]]:border-[var(--danger)]',
        'has-[input:disabled]:border-[var(--disabled-secondary)] has-[input:disabled]:bg-[var(--disabled-secondary)] has-[input:disabled]:opacity-70',
        className,
      )}
    >
      {start ? <span className="flex flex-none items-center text-[var(--text-3)]">{start}</span> : null}
      <BaseInput
        ref={ref}
        {...props}
        className={cn(
          'h-11 min-w-0 flex-1 border-none bg-transparent text-[16px] leading-[1.36] font-normal text-[var(--text-1)] outline-none',
          'placeholder:text-[var(--text-3)]',
          'disabled:cursor-not-allowed disabled:text-[var(--text-disabled)]',
          inputClassName,
        )}
      />
      {end ? <span className="flex flex-none items-center">{end}</span> : null}
    </div>
  )
}
