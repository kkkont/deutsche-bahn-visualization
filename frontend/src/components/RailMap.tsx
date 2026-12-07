import { MapDetailsTray } from './MapDetailsTray'
import { ChartHeader } from './ChartHeader'
import { DelayLegend } from './DelayLegend'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AttributionControl, Map as MapLibreMap, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import type { ExpressionSpecification, GeoJSONSource } from 'maplibre-gl'
import { useTranslation } from 'react-i18next'
import { color as d3Color } from 'd3'
import 'maplibre-gl/dist/maplibre-gl.css'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { lockToGermany } from './germanyBounds'
import { colorStops, DELAY_MAX_MINUTES } from '../data/delayColors'
import type { RailStation, prepareRailMap } from '../data/railMapData'
import { hourRange, numberFormatter } from '../data/formatting'
import { summarizeStations } from '../data/linkedHourly'
import type { PointSelection, resolvePointSelection } from '../data/mapSelection'

setWorkerUrl(mapWorkerUrl)
type MapData = ReturnType<typeof prepareRailMap> & { source: string; coverageLabel: string; periodLabel: string }
type ClusterSelection = Extract<PointSelection, { kind: 'cluster' }>

const stationFeatures = (stations: RailStation[]) => ({ type: 'FeatureCollection' as const, features: stations.map((item) => ({
  type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [item.longitude, item.latitude] },
  properties: { stationId: item.stationId, stationName: item.stationName,
    totalDelayMinutes: item.totalDelayMinutes, delayObservations: item.delayObservations },
})) })

export function RailMap({ data, hourlyStations, hour, approximate, selection, selected, onSelect }: {
  data: MapData; hourlyStations: RailStation[]; hour: number; approximate: boolean;
  selection: PointSelection; selected: ReturnType<typeof resolvePointSelection>;
  onSelect: (selection: PointSelection) => void;
}) {
  const { t, i18n } = useTranslation('map')
  const { t: stationText } = useTranslation('stations')
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<Popup | null>(null)
  const revision = useRef(0)
  const [returnCluster, setReturnCluster] = useState<{ stationId: string; cluster: ClusterSelection } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [clusterError, setClusterError] = useState(false)
  // Cluster IDs are only valid for the zoom level and station set they were clicked in.
  const [clickedCluster, setClickedCluster] = useState<{ id: number; selection: ClusterSelection; stations: RailStation[] } | null>(null)
  const locale = i18n.resolvedLanguage ?? 'en'
  const count = numberFormatter(locale, 0)
  const decimal = numberFormatter(locale)
  const value = (mean: number | null | undefined) => mean == null ? t('noMeasurements')
    : `${approximate ? '≈ ' : ''}${t('charts:clockDelayValue', { value: decimal.format(mean) })}`
  const stationById = useMemo(() => new Map(hourlyStations.map((item) => [item.stationId, item])), [hourlyStations])
  const { station, members } = selected
  const summary = station ? stationById.get(station.stationId) : members.length ? summarizeStations(members, stationById) : null
  const chooseStation = (id: string) => {
    revision.current++
    setClusterError(false)
    setReturnCluster(selection?.kind === 'cluster' && selected.stationIds.includes(id) ? { stationId: id, cluster: selection } : null)
    onSelect({ kind: 'station', id })
  }
  const chooseCluster = (id: number, stationIds: string[]) => {
    const next: ClusterSelection = { kind: 'cluster', stationIds }
    setClusterError(false)
    setReturnCluster(null)
    setClickedCluster({ id, selection: next, stations: data.stations })
    onSelect(next)
  }
  const latest = useRef({ t, stationText, value, count, data, hour, hourlyStations, chooseStation, chooseCluster })
  useEffect(() => { latest.current = { t, stationText, value, count, data, hour, hourlyStations, chooseStation, chooseCluster } })

  const activeIds = useMemo(() => new Set(data.stations.map((item) => item.stationId)), [data.stations])
  const returnIds = returnCluster?.cluster.stationIds.filter((id) => activeIds.has(id)) ?? []
  const canReturn = selection?.kind === 'station' && selection.id === returnCluster?.stationId && returnIds.includes(selection.id)
  if (returnCluster && !canReturn) setReturnCluster(null)
  else if (returnCluster && returnIds.length !== returnCluster.cluster.stationIds.length)
    setReturnCluster({ ...returnCluster, cluster: { kind: 'cluster', stationIds: returnIds } })

  useEffect(() => {
    const map = mapRef.current
    const source = map?.getSource<GeoJSONSource>('stations')
    if (!source) return
    revision.current++
    popupRef.current?.remove()
    void source.setData(stationFeatures(hourlyStations)).catch((error: unknown) => {
      if (mapRef.current === map) {
        console.error('Could not update map stations', error)
        setStatus('error')
      }
    })
  }, [hourlyStations, status])

  const highlightedClusterId = clickedCluster && clickedCluster.selection === selection
    && clickedCluster.stations === data.stations ? clickedCluster.id : null
  useEffect(() => {
    const map = mapRef.current
    if (!map?.getLayer('points-selected')) return
    map.setFilter('points-selected', highlightedClusterId !== null
      ? ['==', ['get', 'cluster_id'], highlightedClusterId]
      : ['all', ['!', ['has', 'point_count']], ['==', ['get', 'stationId'], selection?.kind === 'station' ? selection.id : '']])
  }, [selection, highlightedClusterId, status])

  useEffect(() => {
    if (!containerRef.current) return
    const map = new MapLibreMap({
      container: containerRef.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      maxZoom: 13, attributionControl: false,
    })
    mapRef.current = map
    lockToGermany(map, 24, false)
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    const attribution = map.getContainer().querySelector<HTMLDetailsElement>('.maplibregl-ctrl-attrib')!
    attribution.classList.add('maplibregl-compact')
    attribution.classList.remove('maplibregl-compact-show')
    attribution.open = false
    const popup = new Popup({ closeButton: false, closeOnClick: false })
    popupRef.current = popup
    map.on('movestart', () => popup.remove())
    const mean: ExpressionSpecification = ['/', ['get', 'totalDelayMinutes'], ['max', ['get', 'delayObservations'], 1]]
    const color: ExpressionSpecification = ['interpolate', ['linear'], mean]
    colorStops(DELAY_MAX_MINUTES).forEach(([value, hex]) => color.push(value, hex))
    const outline: ExpressionSpecification = ['interpolate', ['linear'], mean]
    colorStops(DELAY_MAX_MINUTES).forEach(([value, hex]) => outline.push(value, d3Color(hex)!.darker(0.7).formatHex()))
    const selectedOutline: ExpressionSpecification = ['interpolate', ['linear'], mean]
    colorStops(DELAY_MAX_MINUTES).forEach(([value, hex]) => selectedOutline.push(value, d3Color(hex)!.darker(2).formatHex()))
    const radius: ExpressionSpecification = ['interpolate', ['linear'], ['sqrt', ['get', 'delayObservations']],
      0, 5, 25, 9, 100, 14, 400, 22]
    map.on('load', () => {
      map.addSource('stations', { type: 'geojson', data: stationFeatures(latest.current.hourlyStations),
        cluster: true, clusterRadius: 20, clusterMaxZoom: 12,
        clusterProperties: {
          totalDelayMinutes: ['+', ['get', 'totalDelayMinutes']],
          delayObservations: ['+', ['get', 'delayObservations']],
        },
        attribution: 'Train observations: Deutsche Bahn · CC BY 4.0 · piebro/deutsche-bahn-data; Station locations: db-stations' })
      map.addLayer({ id: 'points', type: 'circle', source: 'stations', paint: {
        'circle-radius': radius, 'circle-color': color,
        'circle-opacity': ['case', ['==', ['get', 'delayObservations'], 0], 0, 0.9],
        // Unmeasured points have a transparent fill, so they keep a dark outline.
        'circle-stroke-color': ['case', ['==', ['get', 'delayObservations'], 0], '#333333', outline],
        'circle-stroke-width': 1.5,
      } })
      map.addLayer({ id: 'points-selected', type: 'circle', source: 'stations',
        filter: ['==', ['get', 'stationId'], ''], paint: {
          'circle-radius': radius, 'circle-opacity': 0,
          'circle-stroke-color': ['case', ['==', ['get', 'delayObservations'], 0], '#000000', selectedOutline],
          'circle-stroke-width': 3,
        } })
      map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'stations', filter: ['has', 'point_count'], layout: {
        'text-field': ['to-string', ['get', 'point_count']], 'text-size': 11,
        'text-font': ['Open Sans Regular'], 'text-allow-overlap': true,
      }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 1 } })
      map.addLayer({ id: 'station-labels', type: 'symbol', source: 'stations', minzoom: 9,
        filter: ['!', ['has', 'point_count']], layout: {
          'text-field': ['get', 'stationName'], 'text-size': 12,
          'text-font': ['Open Sans Regular'], 'text-anchor': 'top', 'text-offset': [0, 1],
        }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } })
      map.on('click', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['points'] })[0]
        popup.remove()
        if (!feature) return
        if (!feature.properties.cluster) {
          latest.current.chooseStation(String(feature.properties.stationId))
          return
        }
        const currentRevision = ++revision.current
        const source = map.getSource<GeoJSONSource>('stations')
        if (!source) {
          setClusterError(true)
          return
        }
        void source.getClusterLeaves(Number(feature.properties.cluster_id), Number(feature.properties.point_count), 0).then((leaves) => {
          if (currentRevision !== revision.current || mapRef.current !== map) return
          const ids = leaves.map((leaf) => String(leaf.properties?.stationId))
          if (!ids.length || ids.some((id) => id === 'undefined')) throw new Error('Cluster has invalid station membership')
          latest.current.chooseCluster(Number(feature.properties.cluster_id), ids)
        }).catch((error: unknown) => {
          if (currentRevision !== revision.current || mapRef.current !== map) return
          console.error('Could not select map cluster', error)
          setClusterError(true)
        })
      })
      map.on('mousemove', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['points'] })[0]
        map.getCanvas().style.cursor = feature ? 'pointer' : ''
        if (!feature) { popup.remove(); return }
        const ui = latest.current
        const properties = feature.properties
        const observations = Number(properties.delayObservations)
        const content = document.createElement('div')
        const title = document.createElement('strong'), meanText = document.createElement('div')
        const stops = document.createElement('div'), period = document.createElement('div')
        title.textContent = properties.cluster
          ? ui.t('clusterCount', { count: Number(properties.point_count) }) : String(properties.stationName)
        meanText.textContent = `${ui.stationText('averageDelay')}: ${ui.value(observations ? Number(properties.totalDelayMinutes) / observations : null)}`
        stops.textContent = `${ui.t('measuredStops')}: ${ui.count.format(observations)}`
        period.textContent = `${ui.data.periodLabel} · ${hourRange(ui.hour)}`
        content.append(title, meanText, stops, period)
        popup.setLngLat(event.lngLat).setDOMContent(content).addTo(map)
      })
      map.getCanvas().addEventListener('mouseleave', () => popup.remove())
      setStatus('ready')
    })
    const observer = new ResizeObserver(() => map.resize())
    observer.observe(containerRef.current)
    return () => { popup.remove(); observer.disconnect(); map.remove(); mapRef.current = null }
  }, [])

  const clearSelection = () => {
    revision.current++
    setReturnCluster(null)
    setClusterError(false)
    onSelect(null)
    mapRef.current?.getCanvas().focus({ preventScroll: true })
  }
  return <>
    <ChartHeader title={t('delayMapTitle')} hint={t('charts:mapHintShort')}
      context={`${hourRange(hour)} · ${t('clusterScope')}`}
      help={<>
        <p>{t('zoomHint')}</p>
        <p>{t('selectionHint')}</p>
        <p>{t('coverageNote')} {approximate && t('hourlyApproximateNote')}</p>
        <p>{t('charts:typicalDayNote')}</p><p>{t('dataPeriod')}: {data.coverageLabel}</p>
        <a href={data.source} target="_blank" rel="noreferrer">{t('dataSource')}</a>
      </>} />
    <div className="map-legend"><DelayLegend /><span>{t('pointSizeKey')}</span></div>
    <div className="map-workspace">
      <div className="map-frame">
        <div className="rail-map" ref={containerRef} role="region" aria-label={t('delayMapTitle')} />
        {status !== 'ready' && <div className="station-status" role={status === 'error' ? 'alert' : 'status'}>{t(status === 'error' ? 'stationError' : 'loadingStations')}</div>}
      </div>
    </div>
    {clusterError && <p role="alert">{t('clusterError')}</p>}
    {summary && (station || members.length > 0) && <MapDetailsTray key={station ? `station:${station.stationId}` : `cluster:${selected.stationIds.join(',')}`}
      station={station} members={members} summary={summary} hourlyStations={stationById}
      hour={hour} period={data.periodLabel} approximate={approximate}
      onStation={chooseStation} onClear={clearSelection}
      onBack={canReturn ? () => { onSelect(returnCluster!.cluster); setReturnCluster(null) } : undefined} />}
  </>
}
