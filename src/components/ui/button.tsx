import { Button as BaseButton } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  cn(
    'coui-btn inline-flex flex-none cursor-default select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-none font-medium outline-none',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
    'disabled:cursor-not-allowed',
  ),
  {
    variants: {
      variant: {
        default: cn(
          'bg-[var(--secondary-button)] text-[var(--text-1)]',
          'hover:not-disabled:bg-[color-mix(in_srgb,var(--secondary-button)_88%,var(--text-1)_4%)]',
          'disabled:bg-[var(--disabled-secondary)] disabled:text-[var(--disabled-on-secondary)]',
        ),
        accent: cn(
          'bg-[var(--accent)] text-white',
          'hover:not-disabled:brightness-105',
          'disabled:bg-[var(--disabled-primary)] disabled:text-[var(--disabled-on-primary)]',
        ),
        danger: cn(
          'bg-[var(--secondary-button)] text-[var(--danger)]',
          'hover:not-disabled:bg-[color-mix(in_srgb,var(--secondary-button)_88%,var(--danger)_8%)]',
          'disabled:bg-[var(--disabled-secondary)] disabled:text-[var(--disabled-on-secondary)]',
        ),
      },
      size: {
        sm: 'coui-btn-sm h-7 min-w-[52px] px-3 text-[14px] leading-[1.38]',
        md: 'h-11 min-w-[132px] px-6 text-[16px] leading-[1.36]',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
)

export interface ButtonProps
  extends BaseButton.Props,
    VariantProps<typeof buttonVariants> {}

export function Button({ variant = 'default', size = 'md', className, ...props }: ButtonProps) {
  return <BaseButton {...props} className={cn(buttonVariants({ variant, size }), className)} />
}

export { buttonVariants }
