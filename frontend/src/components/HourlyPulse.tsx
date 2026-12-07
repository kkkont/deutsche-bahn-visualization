import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ChartHeader } from './ChartHeader'
import { DelayLegend } from './DelayLegend'
import { line, scaleLinear } from 'd3'
import { useTranslation } from 'react-i18next'
import { delayColor } from '../data/delayColors'
import { hourLabel, hourRange, numberFormatter } from '../data/formatting'
import type { ClockHour } from '../data/linkedHourly'

export function HourlyPulse({ hours, hour, playing, onHour, scopeLabel, controls, approximate = false }: { controls?: ReactNode; scopeLabel: string; approximate?: boolean; hours: ClockHour[]; hour: number; playing: boolean; onHour: (hour: number) => void }) {
  const { t, i18n } = useTranslation('charts')
  const titleId = useId()
  const tooltipId = useId()
  const [hoveredHour, setHoveredHour] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)
  const container = useRef<HTMLElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ width: 560, height: 180 })
  useEffect(() => {
    if (!svgRef.current) return
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.max(240, Math.round(entry.contentRect.width)), height: Math.max(100, Math.round(entry.contentRect.height)) }))
    observer.observe(svgRef.current)
    return () => observer.disconnect()
  }, [])
  const { width, height } = size
  const left = 60, right = 16, top = 16, bottom = 28
  const x = scaleLinear().domain([0, 24]).range([left, width - right])
  const y = scaleLinear().domain([Math.min(0, ...hours.map((point) => point.averageDelayMinutes ?? 0)), Math.max(1, ...hours.map((point) => point.averageDelayMinutes ?? 0)) * 1.15]).nice(4).range([height - bottom, top])
  const path = line<ClockHour>().defined((point) => point.averageDelayMinutes !== null).x((point) => x(point.hour + 0.5)).y((point) => y(point.averageDelayMinutes ?? 0))(hours)
  const selected = hours[hour]
  const inspectedHour = hoveredHour ?? (focused ? hour : null)
  const inspected = inspectedHour === null ? null : hours[inspectedHour]
  const number = numberFormatter(i18n.resolvedLanguage)
  const scrub = (event: React.PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    onHour(Math.min(23, Math.max(0, Math.floor(x.invert((event.clientX - bounds.left) / bounds.width * width)))))
  }
  return <section ref={container} className="linked-pulse" aria-labelledby={titleId}>
    <ChartHeader titleId={titleId} title={t('pulseTitle')} hint={t('pulseHintShort')}
      controls={controls} help={<><p>{t('pulseHint')}</p><p>{t('pulseKeyboard')}</p></>} />
    <p className="sr-only">{scopeLabel}</p><DelayLegend showMean />
    {inspected && <div className="pulse-tooltip" id={tooltipId} role="tooltip" style={{
      left: `${16 + Math.max(80, Math.min(width - 80, x(inspected.hour + 0.5)))}px`,
    }}>
      <strong>{hourRange(inspected.hour)}</strong>
      <span>{inspected.averageDelayMinutes === null ? t('clockNoData') : `${approximate ? '≈ ' : ''}${t('clockDelayValue', { value: number.format(inspected.averageDelayMinutes) })}`}</span>
    </div>}
    <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} role="slider" aria-label={t('pulseTime')} aria-valuemin={0} aria-valuemax={23} aria-valuenow={hour}
      aria-valuetext={hourLabel(hour)} aria-describedby={inspected ? tooltipId : undefined} tabIndex={0}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPointerLeave={() => setHoveredHour(null)}
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); scrub(event) }}
      onPointerMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect()
        setHoveredHour(Math.min(23, Math.max(0, Math.floor(x.invert((event.clientX - bounds.left) / bounds.width * width)))))
        if (event.currentTarget.hasPointerCapture(event.pointerId)) scrub(event)
      }}
      onKeyDown={(event) => {
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? 23 : event.key === 'ArrowRight' ? (hour + 1) % 24 : event.key === 'ArrowLeft' ? (hour + 23) % 24 : null
        if (next !== null) { event.preventDefault(); onHour(next) }
      }}>
      {y.ticks(3).map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="pulse-grid" /><text x={left - 8} y={y(tick) + 4} textAnchor="end">{t('clockDelayValue', { value: number.format(tick) })}</text></g>)}
      {(width < 560 ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24]).map((tick) => <text key={tick} x={x(tick)} y={height - 8} textAnchor="middle">{hourLabel(tick)}</text>)}
      <rect x={0} style={{ transform: `translateX(${x(hour)}px)` }} y={top} width={x(hour + 1) - x(hour)} height={height - bottom - top} className="pulse-hour-band" />
      <path d={path ?? undefined} className="pulse-mean" />
      {hours.filter((point) => point.averageDelayMinutes !== null).map((point) => <circle key={point.hour} cx={x(point.hour + 0.5)} cy={y(point.averageDelayMinutes!)} r={point.hour === hour ? 5 : 3} fill={delayColor(point.averageDelayMinutes!)} stroke="var(--mark-outline)" />)}
      {inspected && inspected.averageDelayMinutes !== null && <circle cx={x(inspected.hour + 0.5)} cy={y(inspected.averageDelayMinutes)} r={6} fill="none" stroke="var(--ink)" strokeWidth={2} pointerEvents="none" />}
      <line x1={0} x2={0} style={{ transform: `translateX(${x(hour + 0.5)}px)` }} y1={top} y2={height - bottom} className="pulse-cursor" />
      {selected.averageDelayMinutes !== null && <circle cx={x(hour + 0.5)} cy={y(selected.averageDelayMinutes)} r={7} className={playing ? 'pulse-heartbeat playing' : 'pulse-heartbeat'} />}
    </svg>
  </section>
}
