import { useId, useState } from 'react'
import { scaleLinear } from 'd3'
import { useTranslation } from 'react-i18next'
import type { ServiceReliability as ReliabilityData, ReliabilityTotal } from '../data/serviceReliability'
import type { ServiceCategory, ServiceGroup } from '../data/serviceGroups'
import { DELAY_COLORS } from '../data/delayColors'

// Same palette as delay minutes, with a separate fixed 0–100% domain and legend.
const frequencyColor = scaleLinear<string>()
  .domain(DELAY_COLORS.map((_, index) => index * 100 / (DELAY_COLORS.length - 1)))
  .range(DELAY_COLORS).clamp(true)

export function ServiceReliability({ data, scopeLabel, periodLabel, hour, selectedCategory, hasFilter, compareAllGroups, onCompare, onGroup, onClear }: {
  data: ReliabilityData; scopeLabel: string; periodLabel: string; hour: number;
  selectedCategory: ServiceCategory | null; hasFilter: boolean;
  compareAllGroups: boolean; onCompare: (value: boolean) => void;
  onGroup: (group: ServiceGroup) => void; onClear: () => void;
}) {
  const { t, i18n } = useTranslation('charts')
  const titleId = useId(), tooltipId = useId(), axisId = useId()
  const [hovered, setHovered] = useState<ServiceGroup | null>(null)
  const [focused, setFocused] = useState<ServiceGroup | null>(null)
  const inspected = data.groups.find((group) => group.id === (hovered ?? focused))
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 })
  const count = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 0 })
  const rate = (total: ReliabilityTotal) => total.percent === null ? t('clockNoData') : `${percent.format(total.percent)}%`
  const detail = (total: ReliabilityTotal) => total.measured
    ? t('reliabilityCounts', { delayed: count.format(total.delayed), measured: count.format(total.measured) })
    : t('clockNoData')
  const context = `${scopeLabel} · ${periodLabel}`
  const labelHour = (value: number) => `${String(value).padStart(2, '0')}:00`
  const range = `${labelHour(hour)}–${labelHour((hour + 1) % 24)}`
  return <section className="service-reliability" aria-labelledby={titleId}>
    <header className="reliability-heading"><h2 id={titleId}>{t('reliabilityTitle')}</h2>
      <label className="reliability-compare" title={t(hasFilter ? 'reliabilityComparisonNote' : 'reliabilityAlreadyAll')}><input type="checkbox" checked={compareAllGroups} disabled={!hasFilter}
        onChange={(event) => onCompare(event.target.checked)} />{t('reliabilityCompareAll')}</label>
    </header>
    <p className="reliability-scope" title={context}>{context}</p>
    <div className="reliability-legend"><span><i className="reliability-local-key" />{t('reliabilityScope')}</span><span><i className="reliability-reference-key" />{t('reliabilityReference')}</span><span>{t('reliabilityPlaybackNote', { range })}</span></div>
    {data.groups.length ? <>
    <div className="reliability-rows" aria-describedby={axisId}>
      {data.groups.map((group) => {
        const active = selectedCategory === group.id || data.activeGroups.includes(group.id)
        const local = group.local.percent, reference = group.reference.percent
        return <button type="button" className={`reliability-row${hasFilter && !active ? ' reliability-context' : ''}`}
          key={group.id} aria-pressed={active} aria-disabled={local === null}
          aria-label={t('reliabilityRow', { group: t(`serviceGroups.${group.id}`), range, local: rate(group.local), reference: rate(group.reference) })}
          aria-describedby={inspected?.id === group.id ? tooltipId : undefined}
          onMouseEnter={() => setHovered(group.id)} onMouseLeave={() => setHovered(null)}
          onFocus={() => setFocused(group.id)} onBlur={() => setFocused(null)}
          onClick={() => {
            if (local === null) return
            if (active) onClear()
            else onGroup(group.id)
          }}>
          <span className="reliability-name">{t(`serviceGroups.${group.id}`)}</span>
          <span className="reliability-track" aria-hidden="true">
            {[0, 25, 50, 75, 100].map((tick) => <i key={tick} className="reliability-grid" style={{ left: `${tick}%` }} />)}
            {local !== null && reference !== null && <i className="reliability-connector" style={{ left: `${Math.min(local, reference)}%`, width: `${Math.abs(local - reference)}%` }} />}
            {reference !== null && <i className="reliability-reference-dot" style={{ left: `${reference}%` }} />}
            {local !== null && <i className="reliability-local-dot" style={{ left: `${local}%`, backgroundColor: frequencyColor(local) }} />}
          </span>
          <span className="reliability-value">{local === null ? '—' : rate(group.local)}</span>
        </button>
      })}
      {data.groups.length === 1 && <p className="reliability-single-summary">{t('reliabilitySingleSummary', {
        local: rate(data.groups[0].local), reference: rate(data.groups[0].reference),
      })}</p>}
    </div>
    <div className="reliability-axis" aria-hidden="true"><span />
      <div><i className="reliability-color-ramp" />{[0, 25, 50, 75, 100].map((tick) => <span key={tick} style={{ left: `${tick}%` }}>{tick}</span>)}</div><span />
    </div>
    <p className="reliability-axis-label" id={axisId}>{t('reliabilityAxis')}</p>
    </> : <p className="reliability-empty" role="status">{t(data.unavailable ? 'reliabilityUnavailable' : 'reliabilityEmpty')}</p>}
    <footer className="reliability-footer">
      <details className="reliability-method"><summary>{t('reliabilityMethod')}</summary><div>
        <p>{t('reliabilityHint')}</p><p>{t('reliabilityTiming')}</p><p>{t('reliabilityContext')}</p><p>{t('reliabilityColorMeaning')}</p>
        {data.outsideFilter && <p>{t('reliabilityOutsideFilter')}</p>}
        {!data.unavailable && <p>{t('reliabilityCoverage', { range, bus: count.format(data.outside.busReplacement), unknown: count.format(data.outside.unclassified), total: count.format(data.outside.observations) })}</p>}
        <p>{t('reliabilityMissing')}</p>
      </div></details>
      {hasFilter ? <button type="button" onClick={onClear}>{t('filterAllServices')}</button> : <span>{t('reliabilityClick')}</span>}
    </footer>
    {inspected && <div className="reliability-tooltip" id={tooltipId} role="tooltip">
      <strong>{t(`serviceGroups.${inspected.id}`)}</strong>
      <p>{t('reliabilityScope')}: {rate(inspected.local)}<br />{detail(inspected.local)}</p>
      <p>{t('reliabilityReference')}: {rate(inspected.reference)}<br />{detail(inspected.reference)}</p>
      <p>{scopeLabel} · {periodLabel} · {t('reliabilityHourScope', { range })}</p>
      {inspected.local.percent !== null && inspected.reference.percent !== null && <p>{t('reliabilityGap', {
        value: (() => {
          const gap = Math.round((inspected.local.percent! - inspected.reference.percent!) * 10) / 10
          return `${gap > 0 ? '+' : ''}${percent.format(gap === 0 ? 0 : gap)}`
        })(),
      })}</p>}
      <p>{t('reliabilityCodes', { codes: inspected.local.codes.join(', ') || '—' })}</p>
    </div>}
  </section>
}
