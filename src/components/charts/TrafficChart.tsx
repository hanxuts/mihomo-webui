import { useEffect, useRef } from 'react'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import type { EChartsType } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'

import { formatShortClock, formatSpeed } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrafficPoint } from '@/types/mihomo'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

interface TooltipParam {
  axisValue?: string
  marker?: string
  seriesName?: string
  value?: number
}

interface ChartTokens {
  text: string
  textDim: string
  surface: string
  line: string
  outline: string
  gridLine: string
  downColor: string
  upColor: string
  fontFamily: string
}

const FALLBACK_TOKENS: ChartTokens = {
  text: '#000000e6',
  textDim: '#00000066',
  surface: '#ffffff',
  line: '#0000001f',
  outline: '#00000026',
  gridLine: '#0000001f',
  downColor: '#0080ff',
  upColor: '#00bd13',
  fontFamily: 'system-ui, sans-serif',
}

function readChartTokens(): ChartTokens {
  const styles = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback
  const line = read('--line', FALLBACK_TOKENS.line)
  return {
    text: read('--text-1', FALLBACK_TOKENS.text),
    textDim: read('--text-3', FALLBACK_TOKENS.textDim),
    surface: read('--surface', FALLBACK_TOKENS.surface),
    line,
    outline: read('--outline', FALLBACK_TOKENS.outline),
    gridLine: line,
    downColor: read('--accent', FALLBACK_TOKENS.downColor),
    upColor: read('--success', FALLBACK_TOKENS.upColor),
    fontFamily: read('--font-ui', FALLBACK_TOKENS.fontFamily),
  }
}

export function TrafficChart({
  history,
  theme,
  reduceMotion = false,
  height = 268,
  className,
}: {
  history: TrafficPoint[]
  theme: 'light' | 'dark'
  reduceMotion?: boolean
  height?: number
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<EChartsType | null>(null)
  const tokensRef = useRef<ChartTokens>(FALLBACK_TOKENS)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const chart = echarts.init(container, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(container)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    tokensRef.current = readChartTokens()
  }, [theme])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    const tokens = tokensRef.current
    const labels = history.map((point) => formatShortClock(point.time))
    const downValues = history.map((point) => point.down)
    const upValues = history.map((point) => point.up)

    chart.setOption(
      {
        animation: !reduceMotion,
        animationDuration: 520,
        animationEasing: 'cubicOut',
        grid: { left: 54, right: 14, top: 18, bottom: 28 },
        tooltip: {
          trigger: 'axis',
          confine: true,
          backgroundColor: tokens.surface,
          borderColor: tokens.line,
          borderWidth: 1,
          padding: [10, 12],
          extraCssText: 'border-radius:12px;box-shadow:none;',
          textStyle: {
            color: tokens.text,
            fontFamily: tokens.fontFamily,
            fontSize: 12,
          },
          axisPointer: {
            type: 'line',
            lineStyle: { color: tokens.outline, type: 'dashed' },
          },
          formatter: (raw: unknown) => {
            const list = Array.isArray(raw) ? (raw as TooltipParam[]) : []
            if (list.length === 0) return ''
            const rows = list
              .map(
                (item) =>
                  `<div style="display:flex;align-items:center;gap:10px;justify-content:space-between;margin-top:5px">
                    <span style="display:inline-flex;align-items:center;gap:6px;opacity:.74">${item.marker ?? ''}${item.seriesName ?? ''}</span>
                    <strong style="font-variant-numeric:tabular-nums">${formatSpeed(Number(item.value ?? 0))}</strong>
                  </div>`,
              )
              .join('')
            return `<div style="font-size:11px;opacity:.62">${list[0]?.axisValue ?? ''}</div>${rows}`
          },
        },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: labels,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.textDim,
            fontSize: 10,
            margin: 12,
            interval: Math.max(0, Math.floor(labels.length / 6) - 1),
            fontFamily: tokens.fontFamily,
          },
        },
        yAxis: {
          type: 'value',
          min: 0,
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.textDim,
            fontSize: 10,
            margin: 10,
            formatter: (value: number) => formatSpeed(value),
            fontFamily: tokens.fontFamily,
          },
          splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
        },
        series: [
          {
            name: '下载',
            type: 'line',
            data: downValues,
            smooth: 0.42,
            showSymbol: false,
            symbol: 'circle',
            symbolSize: 7,
            lineStyle: { width: 2, color: tokens.downColor, cap: 'round' },
            itemStyle: { color: tokens.downColor, borderColor: tokens.surface, borderWidth: 2 },
            emphasis: { focus: 'series', scale: 1.2 },
            areaStyle: { color: tokens.downColor, opacity: 0.14 },
          },
          {
            name: '上传',
            type: 'line',
            data: upValues,
            smooth: 0.42,
            showSymbol: false,
            symbol: 'circle',
            symbolSize: 7,
            lineStyle: { width: 2, color: tokens.upColor, cap: 'round' },
            itemStyle: { color: tokens.upColor, borderColor: tokens.surface, borderWidth: 2 },
            emphasis: { focus: 'series', scale: 1.2 },
            areaStyle: { color: tokens.upColor, opacity: 0.1 },
          },
        ],
      },
      true,
    )
  }, [history, reduceMotion, theme])

  return (
    <div
      ref={containerRef}
      className={cn('w-full min-w-0', className)}
      style={{ height }}
      role="img"
      aria-label="最近 60 秒上传与下载速率趋势图"
    />
  )
}
