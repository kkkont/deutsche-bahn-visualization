import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RailStation } from '../data/railMapData'
import type { DelayHexagon } from '../data/delayHexagons'
import { hourRange, numberFormatter } from '../data/formatting'

/** Selection stays in App; expanding or hiding this inspector never changes it. */
export function MapDetailsTray({ station, cell, summary, hourlyStations, hour, period, selectedSide, visibleSide, approximate,
  onStation, onClear, onBack, onViewCell }: {
  station: RailStation | null; cell: DelayHexagon | null; summary: RailStation | DelayHexagon;
  hourlyStations: Map<string, RailStation>; hour: number; period: string;
  selectedSide: number; visibleSide: number; approximate: boolean;
  onStation: (id: string) => void; onClear: () => void; onBack?: () => void; onViewCell?: () => void;
}) {
  const { t, i18n } = useTranslation('map')
  const { t: stationText } = useTranslation('stations')
  const [expanded, setExpanded] = useState(false)
  const tray = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const id = useId()
  const count = numberFormatter(i18n.resolvedLanguage, 0), decimal = numberFormatter(i18n.resolvedLanguage)
  const delay = (mean: number | null | undefined) => mean == null ? t('noMeasurements')
    : `${approximate ? '≈ ' : ''}${t('charts:clockDelayValue', { value: decimal.format(mean) })}`
  const title = station?.stationName ?? t('binTitle', { id: cell!.cellId.split('/').at(-1), side: selectedSide / 1000 })
  const hide = () => { setExpanded(false); toggle.current?.focus({ preventScroll: true }) }
  useEffect(() => { tray.current?.focus({ preventScroll: true }) }, [])

  return <aside ref={tray} className="map-details-tray" aria-labelledby={`${id}-title`} tabIndex={-1}
    onKeyDown={(event) => { if (event.key === 'Escape' && expanded) { event.stopPropagation(); hide() } }}>
    <div className="map-tray-summary">
      <div className="map-tray-heading">
        <h3 id={`${id}-title`}>{title}</h3>
        <span>{t('trayStationCount', { count: cell?.stations.length ?? 1 })}</span>
      </div>
      <div className="map-tray-actions">
        {onBack && <button type="button" onClick={onBack}>{t('backToArea')}</button>}
        <button ref={toggle} type="button" aria-expanded={expanded} aria-controls={`${id}-details`}
          onClick={() => expanded ? hide() : setExpanded(true)}>{t(expanded ? 'hideDetails' : cell ? 'stationsAndDetails' : 'stationDetails')}</button>
        <button type="button" className="map-tray-clear" onClick={onClear} aria-label={t('clearSelection')} title={t('clearSelection')}><span aria-hidden="true">×</span></button>
      </div>
      <dl className="map-tray-metrics">
        <div><dt>{t('trayMeanDelay')}</dt><dd>{delay(summary.averageDelayMinutes)}</dd></div>
        <div><dt>{t('measuredStops')}</dt><dd>{count.format(summary.delayObservations)}</dd></div>
        <div><dt>{t('trayHour')}</dt><dd>{hourRange(hour)}</dd></div>
      </dl>
    </div>
    {expanded && <div id={`${id}-details`} className="map-tray-body" tabIndex={0} role="region" aria-label={t(cell ? 'stationsInCell' : 'stationDetails')}>
      {cell && <table className="map-tray-stations">
        <caption className="sr-only">{t('stationsInCell')} · {hourRange(hour)}</caption>
        <thead><tr><th scope="col">{t('trayStation')}</th><th scope="col">{t('trayMeanDelay')}</th><th scope="col">{t('measuredStops')}</th></tr></thead>
        <tbody>{cell.stations.map((item) => {
          const measured = hourlyStations.get(item.stationId)
          return <tr key={item.stationId}>
            <th scope="row"><button type="button" onClick={() => onStation(item.stationId)}>{item.stationName}</button></th>
            <td>{delay(measured?.averageDelayMinutes)}</td><td>{count.format(measured?.delayObservations ?? 0)}</td>
          </tr>
        })}</tbody>
      </table>}
      {cell && <details className="map-tray-secondary"><summary>{t('additionalDetails')}</summary>
        <p>{period}</p>
        <p>{t('measuredStations')}: {'measuredStationCount' in summary ? summary.measuredStationCount : 0} / {cell.stations.length}</p>
        {selectedSide !== visibleSide && <p>{t('preservedSelection', { side: selectedSide / 1000 })}</p>}
      </details>}
      {station && <>
        {!onBack && onViewCell && <button type="button" className="map-tray-area-link" onClick={onViewCell}>{t('viewCell')}</button>}
        <details className="map-tray-secondary"><summary>{t('additionalDetails')}</summary>
          <h4>{t('periodDetails')} · {period}</h4>
          <p>{t('fullPeriodDetails')}</p>
          <dl className="map-tray-period-metrics">
            <div><dt>{stationText('observations')}</dt><dd>{count.format(station.observations)}</dd></div>
            <div><dt>{stationText('overFive')}</dt><dd>{station.delayedOverFivePercent == null ? '—' : `≈ ${decimal.format(station.delayedOverFivePercent)}%`}</dd></div>
            <div><dt>{stationText('cancellation')}</dt><dd>{station.cancelledPercent == null ? '—' : `≈ ${decimal.format(station.cancelledPercent)}%`}</dd></div>
            <div><dt>{t('evaIds')}</dt><dd>{station.evas.join(', ')}</dd></div>
            <div><dt>{t('trainTypes')}</dt><dd>{station.trainTypes.join(', ') || '—'}</dd></div>
          </dl>
          <p>{t('coordinates', { latitude: station.latitude.toFixed(4), longitude: station.longitude.toFixed(4) })}</p>
        </details>
      </>}
    </div>}
  </aside>
}
