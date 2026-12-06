import { ChartHeader } from './ChartHeader'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ServiceReliability as ReliabilityData, ReliabilityTotal } from '../data/serviceReliability'
import type { ServiceCategory, ServiceGroup } from '../data/serviceGroups'
import { reliabilityColor } from '../data/delayColors'

import { hourRange, numberFormatter } from '../data/formatting'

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
  const percent = numberFormatter(i18n.resolvedLanguage)
  const count = numberFormatter(i18n.resolvedLanguage, 0)
  const rate = (total: ReliabilityTotal) => total.percent === null ? t('clockNoData') : `${percent.format(total.percent)}%`
  const detail = (total: ReliabilityTotal) => total.measured
    ? t('reliabilityCounts', { delayed: count.format(total.delayed), measured: count.format(total.measured) })
    : t('clockNoData')
  const context = `${scopeLabel} · ${periodLabel}`
  const range = hourRange(hour)
  const comparing = !data.isNetworkScope
  return <section className="service-reliability" aria-labelledby={titleId}>
    <ChartHeader titleId={titleId} title={t('reliabilityTitle')} hint={t('reliabilityClick')}
      context={range} controls={<>
        <label className="reliability-compare" title={t(hasFilter ? 'reliabilityComparisonNote' : 'reliabilityAlreadyAll')}>
          <input type="checkbox" checked={compareAllGroups} disabled={!hasFilter}
            onChange={(event) => onCompare(event.target.checked)} />{t('reliabilityCompareAll')}
        </label>
        {hasFilter && <button className="chart-clear" type="button" onClick={onClear}>{t('filterAllServices')}</button>}
      </>}
      help={<>
        <p>{t('reliabilityOverviewHint')}</p><p>{t('reliabilityHint')}</p><p>{t('reliabilityTiming')}</p><p>{t('reliabilityContext')}</p><p>{t('reliabilityColorMeaning')}</p>
        {data.outsideFilter && <p>{t('reliabilityOutsideFilter')}</p>}
        {!data.unavailable && <p>{t('reliabilityCoverage', { range, bus: count.format(data.outside.busReplacement), unknown: count.format(data.outside.unclassified), total: count.format(data.outside.observations) })}</p>}
        <p>{t('reliabilityMissing')}</p>
      </>} />
    <p className="sr-only">{context}</p>
    <div className="reliability-legend chart-legend"><p className="legend-metric">{t('reliabilityMetric')}</p><span><i className="reliability-local-key" />{t(comparing ? 'reliabilityScope' : 'reliabilityNetwork')}</span>{comparing && <span><i className="reliability-reference-key" />{t('reliabilityReference')}</span>}<div className="frequency-legend-scale delay-legend-scale" aria-label={t('reliabilityMetric')}><i /><div>{[0, 50, 100].map((value) => <span key={value}>{value}%</span>)}</div></div><span className="sr-only">{t('reliabilityPlaybackNote', { range })}</span></div>
    {data.groups.length ? <>
    <div className="reliability-rows" aria-describedby={axisId}>
      {data.groups.map((group) => {
        const active = selectedCategory === group.id || data.activeGroups.includes(group.id)
        const local = group.local.percent, reference = group.reference.percent
        return <button type="button" className={`reliability-row${hasFilter && !active ? ' reliability-context' : ''}`}
          key={group.id} aria-pressed={active} aria-disabled={local === null}
          aria-label={comparing ? t('reliabilityRow', { group: t(`serviceGroups.${group.id}`), range, local: rate(group.local), reference: rate(group.reference) }) : t('reliabilityNetworkRow', { group: t(`serviceGroups.${group.id}`), range, value: rate(group.local) })}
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
            {comparing && local !== null && reference !== null && <i className="reliability-connector" style={{ left: `${Math.min(local, reference)}%`, width: `${Math.abs(local - reference)}%` }} />}
            {comparing && reference !== null && <i className="reliability-reference-dot" style={{ left: `${reference}%` }} />}
            {local !== null && <i className="reliability-local-dot" style={{ left: `${local}%`, backgroundColor: reliabilityColor(local) }} />}
          </span>
          <span className="reliability-value">{local === null ? '—' : rate(group.local)}</span>
        </button>
      })}
      {data.groups.length === 1 && <p className="reliability-single-summary">{comparing ? t('reliabilitySingleSummary', {
        local: rate(data.groups[0].local), reference: rate(data.groups[0].reference),
      }) : t('reliabilityNetworkSummary', { value: rate(data.groups[0].local) })}</p>}
    </div>
    <div className="reliability-axis" aria-hidden="true"><span />
      <div>{[0, 25, 50, 75, 100].map((tick) => <span key={tick} style={{ left: `${tick}%` }}>{tick}</span>)}</div><span />
    </div>
    <p className="sr-only" id={axisId}>{t('reliabilityAxis')}</p>
    </> : <p className="reliability-empty" role="status">{t(data.unavailable ? 'reliabilityUnavailable' : 'reliabilityEmpty')}</p>}

    {inspected && <div className="reliability-tooltip" id={tooltipId} role="tooltip">
      <strong>{t(`serviceGroups.${inspected.id}`)}</strong>
      <p>{t(comparing ? 'reliabilityScope' : 'reliabilityNetwork')}: {rate(inspected.local)}<br />{detail(inspected.local)}</p>
      {comparing && <p>{t('reliabilityReference')}: {rate(inspected.reference)}<br />{detail(inspected.reference)}</p>}
      <p>{scopeLabel} · {periodLabel} · {t('reliabilityHourScope', { range })}</p>
      {comparing && inspected.local.percent !== null && inspected.reference.percent !== null && <p>{t('reliabilityGap', {
        value: (() => {
          const gap = Math.round((inspected.local.percent! - inspected.reference.percent!) * 10) / 10
          return `${gap > 0 ? '+' : ''}${percent.format(gap === 0 ? 0 : gap)}`
        })(),
      })}</p>}
      <p>{t('reliabilityCodes', { codes: inspected.local.codes.join(', ') || '—' })}</p>
    </div>}
  </section>
}
