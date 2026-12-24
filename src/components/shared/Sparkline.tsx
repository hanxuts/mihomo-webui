import { useId } from 'react'

import { cn } from '@/lib/utils'

function buildLinePath(values: number[], width: number, height: number, pad: number): string {
  if (values.length === 0) return ''
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = Math.max(max - min, 1)
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  const step = values.length > 1 ? innerW / (values.length - 1) : 0
  return values
    .map((value, index) => {
      const x = pad + index * step
      const y = pad + innerH - ((value - min) / span) * innerH
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')
}

export function Sparkline({
  values,
  color = 'var(--accent)',
  width = 112,
  height = 38,
  className,
  fill = true,
}: {
  values: number[]
  color?: string
  width?: number
  height?: number
  className?: string
  fill?: boolean
}) {
  const rawId = useId()
  const gradientId = `spark-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
  const safeValues = values.length >= 2 ? values : [0, 0]
  const linePath = buildLinePath(safeValues, width, height, 4)
  const areaPath = `${linePath} L${(width - 4).toFixed(2)},${(height - 2).toFixed(2)} L4,${(height - 2).toFixed(2)} Z`
  const lastX = width - 4
  const max = Math.max(...safeValues, 1)
  const min = Math.min(...safeValues, 0)
  const lastY =
    4 + (height - 8) - ((safeValues[safeValues.length - 1] - min) / Math.max(max - min, 1)) * (height - 8)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn('block h-auto overflow-visible', className)}
      role="img"
      aria-label="趋势迷你图"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2.6" fill={color} stroke="var(--card)" strokeWidth="1.2" />
    </svg>
  )
}

export function MiniBars({
  values,
  color = 'var(--accent)',
  className,
}: {
  values: number[]
  color?: string
  className?: string
}) {
  const max = Math.max(...values, 1)
  return (
    <div className={cn('flex h-9 items-end gap-[3px]', className)} aria-hidden="true">
      {values.map((value, index) => (
        <span
          key={index}
          className="flex-1 rounded-full"
          style={{
            height: `${Math.max(12, (value / max) * 100)}%`,
            background: color,
            opacity: 0.28 + (index / Math.max(values.length - 1, 1)) * 0.62,
          }}
        />
      ))}
    </div>
  )
}
