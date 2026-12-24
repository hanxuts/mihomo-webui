import { useEffect, useRef } from 'react'

import { Input } from '@/components/ui/input'
import { usePageChrome } from '@/context/page-chrome'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

export function PageSearch({
  value,
  onChange,
  label,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder: string
  className?: string
}) {
  const { searchActive, setSearchActive } = usePageChrome()
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (value) setSearchActive(true)
  }, [setSearchActive, value])

  const cancel = () => {
    onChange('')
    setSearchActive(false)
    inputRef.current?.blur()
  }

  return (
    <div
      className={cn(
        'sticky top-[52px] z-20 -mx-4 mb-4 flex h-[52px] items-center gap-2 bg-[color-mix(in_srgb,var(--page-bg)_90%,transparent)] px-4 min-[600px]:-mx-6 min-[600px]:px-6 min-[840px]:-mx-10 min-[840px]:px-10',
        className,
      )}
    >
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setSearchActive(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            cancel()
          }
        }}
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="min-h-10 flex-1 rounded-full border-transparent bg-[var(--chip-bg)] px-3 has-[input:focus-visible]:border-transparent has-[input:focus-visible]:shadow-none"
        inputClassName="py-0 text-[16px]"
        end={
          value ? (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={cancel}
              className="grid size-7 place-items-center rounded-full text-[var(--text-3)] transition-colors hover:bg-[var(--hover-layer)] hover:text-[var(--text-1)]"
            >
              <X size={14} />
            </button>
          ) : null
        }
      />
      {searchActive ? (
        <button
          type="button"
          onClick={cancel}
          className="h-10 flex-none rounded-full px-2 text-[16px] font-medium text-[var(--accent-text)] outline-none hover:bg-[var(--hover-layer)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          取消
        </button>
      ) : null}
    </div>
  )
}
