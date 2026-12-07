import { ChartHeader } from './ChartHeader'
import { DelayLegend } from './DelayLegend'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AttributionControl, Map as MapLibreMap, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import type { ExpressionSpecification, GeoJSONSource } from 'maplibre-gl'
import { useTranslation } from 'react-i18next'
import 'maplibre-gl/dist/maplibre-gl.css'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { lockToGermany } from './germanyBounds'
import { colorStops, DELAY_MAX_MINUTES } from '../data/delayColors'
import { HEX_AREA_KM2, HEX_SIDE_METRES } from '../data/delayHexagons'
import { binSideForZoom, BIN_RESOLUTIONS } from '../data/zoomBins'
import type { DelayHexagon } from '../data/delayHexagons'
import type { RailStation } from '../data/railMapData'
import { OVERVIEW_HUBS } from '../data/overviewHubs'
import type { prepareRailMap } from '../data/railMapData'
import { hourRange, numberFormatter } from '../data/formatting'
import { refreshCell } from '../data/linkedHourly'
import type { MapSelection, ZoomGrids, resolveMapSelection } from '../data/mapSelection'

setWorkerUrl(mapWorkerUrl)
type MapData = ReturnType<typeof prepareRailMap> & { source: string; coverageLabel: string; periodLabel: string }

const cellFeatures = (cells: DelayHexagon[]) => ({ type: 'FeatureCollection' as const, features: cells.map((item) => ({
  type: 'Feature' as const, geometry: { type: 'Polygon' as const, coordinates: [item.coordinates] },
  properties: { cellId: item.cellId, averageDelayMinutes: item.averageDelayMinutes },
})) })
const stationFeatures = (stations: RailStation[]) => ({ type: 'FeatureCollection' as const, features: stations.map((item) => ({
  type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [item.longitude, item.latitude] },
  properties: { stationId: item.stationId, stationName: item.stationName, overview: OVERVIEW_HUBS.has(item.stationId) },
})) })
const STATION_LAYERS = ['stations', 'stations-overview']

export function RailMap({ data, hourlyStations, hour, approximate, selection, selected, grids, onSelect }: {
  data: MapData; hourlyStations: RailStation[]; hour: number; approximate: boolean;
  selection: MapSelection; selected: ReturnType<typeof resolveMapSelection>; grids: ZoomGrids;
  onSelect: (selection: MapSelection) => void;
}) {
  const { t, i18n } = useTranslation('map')
  const { t: stationText } = useTranslation('stations')
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<Popup | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [side, setSide] = useState<number>(HEX_SIDE_METRES)
  const cells = useMemo(() => grids.find((grid) => grid.side === side)!.cells, [grids, side])
  const cellsById = useMemo(() => new Map(cells.map((cell) => [cell.cellId, cell])), [cells])
  const chooseCell = (id: string) => {
    const target = cellsById.get(id)
    if (target) onSelect({ kind: 'cell', cellId: target.cellId, side })
  }
  const chooseStation = (id: string) => onSelect({ kind: 'station', id })
  const locale = i18n.resolvedLanguage ?? 'en'
  const count = numberFormatter(locale, 0)
  const decimal = numberFormatter(locale)
  const value = (mean: number | null | undefined) => mean == null ? t('noMeasurements') : `${approximate ? '≈ ' : ''}${t('charts:clockDelayValue', { value: decimal.format(mean) })}`
  const period = data.periodLabel
  const { station, cell } = selected
  const selectedSide = selection?.kind === 'cell' ? selection.side : side
  const highlightedIds = useMemo(() => station ? [station.stationId] : cell?.stations.map((item) => item.stationId) ?? [], [station, cell])

  const stationById = useMemo(() => new Map(hourlyStations.map((item) => [item.stationId, item])), [hourlyStations])
  const displayCells = useMemo(() => cells.map((item) => refreshCell(item, stationById)), [cells, stationById])
  const displayCellsById = useMemo(() => new Map(displayCells.map((item) => [item.cellId, item])), [displayCells])
  const summary = station ? stationById.get(station.stationId)! : cell ? refreshCell(cell, stationById) : null
  const latest = useRef({ t, stationText, value, count, period, side, chooseCell, chooseStation, stationById, displayCells, displayCellsById, hour, data })
  useEffect(() => { latest.current = { t, stationText, value, count, period, side, chooseCell, chooseStation, stationById, displayCells, displayCellsById, hour, data } })

  useEffect(() => {
    if (selection) {
      panelRef.current?.focus()
      if (panelRef.current) panelRef.current.scrollTop = 0
    }
  }, [selection])

  useEffect(() => {
    const map = mapRef.current
    if (!map?.getLayer('station-selected')) return
    map.setFilter('station-selected', ['in', ['get', 'stationId'], ['literal', highlightedIds]])
    map.getSource<GeoJSONSource>('selected-bin')!.setData(cellFeatures(cell ? [cell] : []))
    map.setFilter('station-name-selected', ['==', ['get', 'stationId'], station?.stationId ?? ''])
    map.setFilter('station-labels', ['!=', ['get', 'stationId'], station?.stationId ?? ''])
    map.setFilter('station-labels-overview', ['all', ['==', ['get', 'overview'], true], ['!=', ['get', 'stationId'], station?.stationId ?? '']])
  }, [highlightedIds, cell, station, status])

  useEffect(() => {
    const map = mapRef.current
    if (!map?.getSource('delay-hexagons')) return
    popupRef.current?.remove()
    map.getSource<GeoJSONSource>('delay-hexagons')!.setData(cellFeatures(displayCells))
    map.setLayoutProperty('station-labels', 'visibility', side < HEX_SIDE_METRES ? 'visible' : 'none')
  }, [displayCells, side, status])

  useEffect(() => {
    const source = mapRef.current?.getSource<GeoJSONSource>('stations')
    source?.setData(stationFeatures(data.stations))
  }, [data.stations, status])


  useEffect(() => {
    if (!containerRef.current) return
    const map = new MapLibreMap({
      container: containerRef.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      maxZoom: 13, attributionControl: false,
    })
    mapRef.current = map
    lockToGermany(map, 24, false)
    map.on('zoom', () => setSide(binSideForZoom(map.getZoom())))
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    // MapLibre opens compact attribution initially. Keep its native toggle, but
    // start closed even before asynchronous basemap/source credits arrive.
    const attribution = map.getContainer().querySelector<HTMLDetailsElement>('.maplibregl-ctrl-attrib')!
    attribution.classList.add('maplibregl-compact')
    attribution.classList.remove('maplibregl-compact-show')
    attribution.open = false
    const popup = new Popup({ closeButton: false, closeOnClick: false })
    popupRef.current = popup
    map.on('movestart', () => popup.remove())
    const color: ExpressionSpecification = ['interpolate', ['linear'], ['coalesce', ['get', 'averageDelayMinutes'], 0]]
    colorStops(DELAY_MAX_MINUTES).forEach(([value, hex]) => color.push(value, hex))
    map.on('load', () => {
      map.addSource('delay-hexagons', { type: 'geojson', data: cellFeatures(latest.current.displayCells),
        attribution: 'Train observations: Deutsche Bahn · CC BY 4.0 · piebro/deutsche-bahn-data' })
      map.addSource('selected-bin', { type: 'geojson', data: cellFeatures([]) })
      // Bins go beneath the basemap's labels so town names stay readable.
      const labelLayer = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id
      map.addLayer({ id: 'hex-fill', type: 'fill', source: 'delay-hexagons', paint: {
        'fill-color': color, 'fill-opacity': ['case', ['==', ['get', 'averageDelayMinutes'], null], 0, 0.72],
      } }, labelLayer)
      map.addLayer({ id: 'hex-outline', type: 'line', source: 'delay-hexagons', paint: {
        'line-color': '#666666', 'line-width': 1,
      } }, labelLayer)
      map.addLayer({ id: 'hex-missing', type: 'line', source: 'delay-hexagons',
        filter: ['==', ['get', 'averageDelayMinutes'], null],
        paint: { 'line-color': '#333333', 'line-width': 1.5, 'line-dasharray': [3, 2] } }, labelLayer)
      map.addLayer({ id: 'selected-bin-outline', type: 'line', source: 'selected-bin', paint: {
        'line-color': '#222222', 'line-width': 3, 'line-dasharray': [4, 2],
      } }, labelLayer)
      map.addSource('stations', { type: 'geojson', data: stationFeatures(latest.current.data.stations),
        attribution: 'Station locations: Deutsche Bahn · CC BY 4.0 · db-stations' })
      map.addLayer({ id: 'stations', type: 'circle', source: 'stations', minzoom: BIN_RESOLUTIONS[1].minZoom, paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.5, 10, 7],
        'circle-color': '#77AADD', 'circle-stroke-color': '#222222', 'circle-stroke-width': 1,
      } })
      // Overview zoom shows only curated long-distance hubs as landmarks; all stations appear once bins shrink.
      map.addLayer({ id: 'stations-overview', type: 'circle', source: 'stations', maxzoom: BIN_RESOLUTIONS[1].minZoom,
        filter: ['==', ['get', 'overview'], true], paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 2.5, BIN_RESOLUTIONS[1].minZoom, 3.5],
          'circle-color': '#77AADD', 'circle-stroke-color': '#222222', 'circle-stroke-width': 1,
        } })
      map.addLayer({ id: 'station-selected', type: 'circle', source: 'stations',
        filter: ['in', ['get', 'stationId'], ['literal', []]], paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 2, BIN_RESOLUTIONS[1].minZoom - 0.01, 3, BIN_RESOLUTIONS[1].minZoom, 6.5, 10, 8.5],
          'circle-color': '#77AADD', 'circle-opacity': 0, 'circle-stroke-color': '#222222',
          'circle-stroke-width': ['step', ['zoom'], 1, BIN_RESOLUTIONS[1].minZoom, 2],
        } })
      map.addLayer({ id: 'station-labels', type: 'symbol', source: 'stations', layout: {
        'visibility': latest.current.side < HEX_SIDE_METRES ? 'visible' : 'none',
        'text-field': ['get', 'stationName'], 'text-size': 12,
        'text-font': ['Open Sans Regular'], 'text-anchor': 'top', 'text-offset': [0, 0.9],
        'text-allow-overlap': false,
      }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } })
      map.addLayer({ id: 'station-labels-overview', type: 'symbol', source: 'stations', maxzoom: BIN_RESOLUTIONS[1].minZoom,
        filter: ['==', ['get', 'overview'], true], layout: {
          'text-field': ['get', 'stationName'], 'text-size': 11,
          'text-font': ['Open Sans Regular'], 'text-anchor': 'top', 'text-offset': [0, 0.6],
          'text-allow-overlap': false,
        }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } })
      map.addLayer({ id: 'station-name-selected', type: 'symbol', source: 'stations',
        filter: ['==', ['get', 'stationId'], ''], layout: {
          'text-field': ['get', 'stationName'], 'text-size': 13,
          'text-font': ['Open Sans Regular'], 'text-anchor': 'top', 'text-offset': [0, 1],
          'text-allow-overlap': true, 'text-ignore-placement': true,
        }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } })
      // One hit test gives station markers priority over their underlying bins.
      map.on('click', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: [...STATION_LAYERS, 'hex-fill'] })[0]
        popup.remove()
        if (!feature) return
        if (STATION_LAYERS.includes(feature.layer.id)) {
          latest.current.chooseStation(String(feature.properties.stationId))
        }
        else latest.current.chooseCell(String(feature.properties.cellId))
      })
      map.on('mousemove', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: [...STATION_LAYERS, 'hex-fill'] })[0]
        map.getCanvas().style.cursor = feature ? 'pointer' : ''
        if (!feature) { popup.remove(); return }
        const ui = latest.current
        const content = document.createElement('div')
        const title = document.createElement('strong'), mean = document.createElement('div'), stops = document.createElement('div'), period = document.createElement('div')
        const item = STATION_LAYERS.includes(feature.layer.id)
          ? ui.stationById.get(String(feature.properties.stationId))
          : ui.displayCellsById.get(String(feature.properties.cellId))
        if (!item) return
        title.textContent = 'stationName' in item ? item.stationName : ui.t('binTitle', { id: item.cellId.split('/').at(-1), side: ui.side / 1000 })
        mean.textContent = `${ui.stationText('averageDelay')}: ${ui.value(item.averageDelayMinutes)}`
        stops.textContent = `${ui.t('measuredStops')}: ${ui.count.format(item.delayObservations)}`
        period.textContent = `${ui.period} · ${hourRange(ui.hour)}`
        content.append(title, mean, stops, period)
        popup.setLngLat(event.lngLat).setDOMContent(content).addTo(map)
      })
      map.getCanvas().addEventListener('mouseleave', () => popup.remove())
      setSide(binSideForZoom(map.getZoom()))
      setStatus('ready')
    })
    const observer = new ResizeObserver(() => map.resize())
    observer.observe(containerRef.current)
    return () => { popup.remove(); observer.disconnect(); map.remove(); mapRef.current = null }
  }, [])

  const closePanel = () => { onSelect(null); mapRef.current?.getCanvas().focus() }
  return <>
    <ChartHeader title={t('delayMapTitle')} hint={t('charts:mapHintShort')}
      context={`${hourRange(hour)} · ${t('zoomScope', { side: side / 1000 })}`}
      help={<>
        <p>{t('zoomHint', { regional: BIN_RESOLUTIONS[1].minZoom, local: BIN_RESOLUTIONS[2].minZoom, count: OVERVIEW_HUBS.size })}</p>
        <p>{t('selectionHint')}</p>
        <p>{t('coverageNote')} {approximate && t('hourlyApproximateNote')}</p>
        <p>{t('gridNote', { side: side / 1000, area: count.format(Math.round(HEX_AREA_KM2 * (side / HEX_SIDE_METRES) ** 2)) })}</p>
        <p>{t('charts:typicalDayNote')}</p><p>{t('dataPeriod')}: {data.coverageLabel}</p>
        <a href={data.source} target="_blank" rel="noreferrer">{t('dataSource')}</a>
      </>} />
    <div className="map-legend"><DelayLegend /><span className="legend-key"><i className="rail-station-key" />{t(side < HEX_SIDE_METRES ? 'stationKey' : 'stationKeyOverview', { count: OVERVIEW_HUBS.size })}</span></div>
    <div className={selection ? 'map-workspace has-selection' : 'map-workspace'}>
      <div className="map-frame">
        <div className="rail-map" ref={containerRef} role="region" aria-label={t('delayMapTitle')} />
        {status !== 'ready' && <div className="station-status" role={status === 'error' ? 'alert' : 'status'}>{t(status === 'error' ? 'stationError' : 'loadingStations')}</div>}
      </div>
      {(station || cell) && <aside ref={panelRef} className="station-panel" aria-labelledby="station-panel-name" tabIndex={-1}
        onKeyDown={(event) => { if (event.key === 'Escape') closePanel() }}>
        <div className="station-panel-header"><span>{station ? stationText('selectedStation') : t('selectedCell')}</span><button type="button" onClick={closePanel}>{stationText('closePanel')}</button></div>
        <h2 id="station-panel-name">{station?.stationName ?? t('binTitle', { id: cell!.cellId.split('/').at(-1), side: selectedSide / 1000 })}</h2>
        {cell && selectedSide !== side && <p className="rail-sparse-note">{t('preservedSelection', { side: selectedSide / 1000 })}</p>}
        <h3 className="rail-hour-scope">{t('hourlyDetails', { range: hourRange(hour) })}</h3>
        <dl className="rail-detail-metrics">
          <div><dt>{stationText('averageDelay')}</dt><dd>{value(summary!.averageDelayMinutes)}</dd></div>
          <div><dt>{t('measuredStops')}</dt><dd>{count.format(summary!.delayObservations)}</dd></div>
          {cell && <div><dt>{t('measuredStations')}</dt><dd>{'measuredStationCount' in summary! ? summary.measuredStationCount : 0} / {cell.stations.length}</dd></div>}
        </dl>
        {station && <>
          <h3 className="rail-hour-scope">{t('periodDetails')}</h3>
          <p className="rail-period-note">{t('fullPeriodDetails')}</p>
          <dl className="rail-detail-metrics">
            <div><dt>{stationText('observations')}</dt><dd>{count.format(station.observations)}</dd></div>
            <div><dt>{stationText('overFive')}</dt><dd>{station.delayedOverFivePercent == null ? '—' : `≈ ${decimal.format(station.delayedOverFivePercent)}%`}</dd></div>
            <div><dt>{stationText('cancellation')}</dt><dd>{station.cancelledPercent == null ? '—' : `≈ ${decimal.format(station.cancelledPercent)}%`}</dd></div>
            <div><dt>{t('evaIds')}</dt><dd>{station.evas.join(', ')}</dd></div>
            <div><dt>{t('trainTypes')}</dt><dd>{station.trainTypes.join(', ') || '—'}</dd></div>
          </dl>
        </>}
        {station && <p>{t('coordinates', { latitude: station.latitude.toFixed(4), longitude: station.longitude.toFixed(4) })}</p>}
        {cell && <><h3>{t('stationsInCell')}</h3><ul className="rail-cell-stations">{cell.stations.map((item) => <li key={item.stationId}>
          <button type="button" onClick={() => chooseStation(item.stationId)}>{item.stationName}</button>
        </li>)}</ul></>}
        {station && <button type="button" className="rail-parent-cell" onClick={() => chooseCell(cells.find((item) => item.stations.some((entry) => entry.stationId === station.stationId))!.cellId)}>{t('viewCell')}</button>}
      </aside>}
    </div>

  </>
}
