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
import { whenMapSourcesReady } from '../data/mapPlayback'
import { isOutlier, outlierThreshold, worstStation } from '../data/outliers'
import { summarizeStations } from '../data/linkedHourly'
import type { PointSelection, resolvePointSelection } from '../data/mapSelection'

setWorkerUrl(mapWorkerUrl)
type MapData = ReturnType<typeof prepareRailMap> & { source: string; coverageLabel: string; periodLabel: string }
type ClusterSelection = Extract<PointSelection, { kind: 'cluster' }>
// Alternate data sources so MapLibre can crossfade constant layer opacity on the GPU.
// Data-driven colour expressions themselves cannot transition when setData replaces values.
const MAP_BUFFERS = [0, 1].map((index) => ({
  source: `stations-${index}`, points: `points-${index}`, selected: `points-selected-${index}`,
  outliers: `outliers-${index}`, outlierPoints: `outlier-points-${index}`, outlierSelected: `outlier-selected-${index}`,
}))

const OUTLIER_RADIUS = 5
const stationFeatures = (stations: RailStation[]) => ({ type: 'FeatureCollection' as const, features: stations.map((item) => ({
  type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [item.longitude, item.latitude] },
  properties: { stationId: item.stationId, stationName: item.stationName,
    totalDelayMinutes: item.totalDelayMinutes, delayObservations: item.delayObservations },
})) })

export function RailMap({ data, hourlyStations, hour, approximate, selection, selected, onSelect, transitionDuration }: {
  transitionDuration: number;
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
  const sourceUpdate = useRef(0)
  const frontBuffer = useRef(0)
  const [activeBuffer, setActiveBuffer] = useState(0)
  const previousSplitKey = useRef('')
  const previousOutlierMode = useRef(false)
  const previousPopulation = useRef(data.stations)
  const fadeBuffers = useRef<((duration: number) => void) | null>(null)
  const [returnCluster, setReturnCluster] = useState<{ stationId: string; cluster: ClusterSelection } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [clusterError, setClusterError] = useState(false)
  // Cluster IDs are only valid for the zoom level and station set they were clicked in.
  const [clickedCluster, setClickedCluster] = useState<{ id: number; selection: ClusterSelection; stations: RailStation[]; outlierKey: string } | null>(null)
  const locale = i18n.resolvedLanguage ?? 'en'
  const count = numberFormatter(locale, 0)
  const decimal = numberFormatter(locale)
  const value = (mean: number | null | undefined) => mean == null ? t('noMeasurements')
    : `${approximate ? '≈ ' : ''}${t('charts:clockDelayValue', { value: decimal.format(mean) })}`
  const stationById = useMemo(() => new Map(hourlyStations.map((item) => [item.stationId, item])), [hourlyStations])
  const [showOutliers, setShowOutliers] = useState(false)
  const outlierLimit = useMemo(() => outlierThreshold(data.stations, hourlyStations), [data.stations, hourlyStations])
  const threshold = showOutliers ? outlierLimit : null
  const split = useMemo(() => {
    const regular: RailStation[] = [], outliers: RailStation[] = []
    for (const item of hourlyStations) (isOutlier(item, threshold) ? outliers : regular).push(item)
    return { regular, outliers, key: outliers.map((item) => item.stationId).join(',') }
  }, [hourlyStations, threshold])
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
    setClickedCluster({ id, selection: next, stations: data.stations, outlierKey: split.key })
    onSelect(next)
  }
  const latest = useRef({ t, stationText, value, count, data, hour, split, stationById, chooseStation, chooseCluster, transitionDuration })
  useEffect(() => { latest.current = { t, stationText, value, count, data, hour, split, stationById, chooseStation, chooseCluster, transitionDuration } })

  const worstCache = useRef(new Map<string, Promise<RailStation | null>>())

  const activeIds = useMemo(() => new Set(data.stations.map((item) => item.stationId)), [data.stations])
  const returnIds = returnCluster?.cluster.stationIds.filter((id) => activeIds.has(id)) ?? []
  const canReturn = selection?.kind === 'station' && selection.id === returnCluster?.stationId && returnIds.includes(selection.id)
  if (returnCluster && !canReturn) setReturnCluster(null)
  else if (returnCluster && returnIds.length !== returnCluster.cluster.stationIds.length)
    setReturnCluster({ ...returnCluster, cluster: { kind: 'cluster', stationIds: returnIds } })

  useEffect(() => {
    const map = mapRef.current
    const back = 1 - frontBuffer.current
    const source = map?.getSource<GeoJSONSource>(MAP_BUFFERS[back].source)
    if (!map || !source || status !== 'ready') return
    let cancelReadiness: (() => void) | undefined
    const update = ++sourceUpdate.current
    const populationChanged = previousPopulation.current !== data.stations
    const splitChanged = previousSplitKey.current !== split.key
    const modeChanged = previousOutlierMode.current !== showOutliers
    const duration = populationChanged || modeChanged ? 0 : latest.current.transitionDuration
    previousPopulation.current = data.stations
    previousSplitKey.current = split.key
    previousOutlierMode.current = showOutliers
    revision.current++
    worstCache.current.clear()
    popupRef.current?.remove()
    const outliers = map.getSource<GeoJSONSource>(MAP_BUFFERS[back].outliers)!
    const updates = [source.setData(stationFeatures(split.regular)), outliers.setData(stationFeatures(split.outliers))]
    const sources = [MAP_BUFFERS[back].source, MAP_BUFFERS[back].outliers]
    if (populationChanged || splitChanged) {
      for (const [id, stations] of [['station-labels-source', split.regular], ['outlier-labels-source', split.outliers]] as const) {
        updates.push(map.getSource<GeoJSONSource>(id)!.setData(stationFeatures(stations)))
        sources.push(id)
      }
    }
    void Promise.all(updates).then(() => {
      if (mapRef.current !== map || update !== sourceUpdate.current) return
      cancelReadiness = whenMapSourcesReady(map, sources, () => {
        if (mapRef.current !== map || update !== sourceUpdate.current) return
        frontBuffer.current = back
        setActiveBuffer(back)
        worstCache.current.clear()
        fadeBuffers.current?.(Math.min(duration, latest.current.transitionDuration))
      })
    }).catch((error: unknown) => {
      if (mapRef.current === map && update === sourceUpdate.current) {
        console.error('Could not update map stations', error)
        setStatus('error')
      }
    })
    return () => { cancelReadiness?.() }
  }, [split, showOutliers, data.stations, status])

  // Pausing, scrubbing or enabling reduced motion immediately settles the target hour.
  useEffect(() => {
    if (transitionDuration === 0) fadeBuffers.current?.(0)
  }, [transitionDuration])

  const highlightedClusterId = clickedCluster && clickedCluster.selection === selection
    && clickedCluster.stations === data.stations && clickedCluster.outlierKey === split.key ? clickedCluster.id : null
  // A selected station hidden inside a group outlines that group; groups change with
  // zoom, pan and data, so the containing group is looked up again after each change.
  const selectedStationId = selection?.kind === 'station' ? selection.id : null
  const [stationCluster, setStationCluster] = useState<{ stationId: string; clusterId: number } | null>(null)
  useEffect(() => {
    const map = mapRef.current
    const target = selectedStationId ? split.regular.find((item) => item.stationId === selectedStationId) : undefined
    if (!map || status !== 'ready' || !target) { setStationCluster(null); return }
    let cancelled = false
    const locate = async () => {
      const source = map.getSource<GeoJSONSource>(MAP_BUFFERS[frontBuffer.current].source)
      if (!source) return
      const point = map.project([target.longitude, target.latitude])
      const seen = new Set<number>()
      const candidates = map.queryRenderedFeatures([[point.x - 80, point.y - 80], [point.x + 80, point.y + 80]],
        { layers: [MAP_BUFFERS[frontBuffer.current].points], filter: ['has', 'point_count'] })
        .filter((feature) => !seen.has(feature.properties.cluster_id) && seen.add(feature.properties.cluster_id))
        .map((feature) => {
          const [lng, lat] = (feature.geometry as GeoJSON.Point).coordinates
          return { feature, distance: map.project([lng, lat]).dist(point) }
        })
        .sort((a, b) => a.distance - b.distance)
      for (const { feature } of candidates) {
        const leaves = await source.getClusterLeaves(feature.properties.cluster_id, feature.properties.point_count, 0)
        if (cancelled) return
        if (leaves.some((leaf) => leaf.properties?.stationId === target.stationId)) {
          setStationCluster({ stationId: target.stationId, clusterId: feature.properties.cluster_id })
          return
        }
      }
      if (!cancelled) setStationCluster(null)
    }
    const schedule = () => map.once('idle', () => { if (!cancelled) locate().catch(() => { if (!cancelled) setStationCluster(null) }) })
    schedule()
    map.on('moveend', schedule)
    return () => { cancelled = true; map.off('moveend', schedule) }
  }, [selectedStationId, split, activeBuffer, status])

  useEffect(() => {
    const map = mapRef.current
    if (!map?.getLayer(MAP_BUFFERS[0].selected)) return
    const stationFilter: ExpressionSpecification = ['all', ['!', ['has', 'point_count']], ['==', ['get', 'stationId'], selectedStationId ?? '']]
    const containingCluster = stationCluster && stationCluster.stationId === selectedStationId ? stationCluster.clusterId : null
    for (const buffer of MAP_BUFFERS) {
      map.setFilter(buffer.selected, highlightedClusterId !== null ? ['==', ['get', 'cluster_id'], highlightedClusterId]
        : containingCluster !== null ? ['any', stationFilter, ['==', ['get', 'cluster_id'], containingCluster]] : stationFilter)
      map.setFilter(buffer.outlierSelected, stationFilter)
    }
  }, [selectedStationId, highlightedClusterId, stationCluster, status])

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
      frontBuffer.current = 0
      for (const [index, buffer] of MAP_BUFFERS.entries()) {
        const visible = index === 0
        map.addSource(buffer.source, { type: 'geojson', data: stationFeatures(latest.current.split.regular),
          cluster: true, clusterRadius: 20, clusterMaxZoom: 12,
          clusterProperties: {
            totalDelayMinutes: ['+', ['get', 'totalDelayMinutes']],
            delayObservations: ['+', ['get', 'delayObservations']],
          },
          attribution: 'Train observations: Deutsche Bahn · CC BY 4.0 · piebro/deutsche-bahn-data; Station locations: db-stations' })
        // Outliers stay separate from the clustered population in both fade buffers.
        map.addSource(buffer.outliers, { type: 'geojson', data: stationFeatures(latest.current.split.outliers) })
        for (const [points, selectedLayer, source, size] of [
          [buffer.points, buffer.selected, buffer.source, radius],
          [buffer.outlierPoints, buffer.outlierSelected, buffer.outliers, OUTLIER_RADIUS],
        ] as const) {
          map.addLayer({ id: points, type: 'circle', source, paint: {
            'circle-radius': size, 'circle-color': ['case', ['==', ['get', 'delayObservations'], 0], 'rgba(0,0,0,0)', color],
            'circle-opacity': visible ? 0.9 : 0, 'circle-stroke-opacity': visible ? 1 : 0,
            'circle-stroke-color': ['case', ['==', ['get', 'delayObservations'], 0], '#AAAAAA', outline],
            'circle-stroke-width': 1.5,
          } })
          map.addLayer({ id: selectedLayer, type: 'circle', source,
            filter: ['==', ['get', 'stationId'], ''], paint: {
              'circle-radius': size, 'circle-opacity': 0,
              'circle-stroke-color': ['case', ['==', ['get', 'delayObservations'], 0], '#666666', selectedOutline],
              'circle-stroke-width': 3, 'circle-stroke-opacity': visible ? 1 : 0,
            } })
        }
      }
      // A single set of labels avoids duplicate symbol placement during crossfades.
      // Its membership changes only with filters or the outlier split.
      map.addSource('station-labels-source', { type: 'geojson', data: stationFeatures(latest.current.split.regular),
        cluster: true, clusterRadius: 20, clusterMaxZoom: 12 })
      map.addSource('outlier-labels-source', { type: 'geojson', data: stationFeatures(latest.current.split.outliers) })
      map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'station-labels-source', filter: ['has', 'point_count'], layout: {
        'text-field': ['to-string', ['get', 'point_count']], 'text-size': 11,
        'text-font': ['Open Sans Regular'], 'text-allow-overlap': true,
      }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 1 } })
      for (const [layer, source] of [['station-labels', 'station-labels-source'], ['outlier-labels', 'outlier-labels-source']] as const)
        map.addLayer({ id: layer, type: 'symbol', source, minzoom: 9,
          filter: ['!', ['has', 'point_count']], layout: {
            'text-field': ['get', 'stationName'], 'text-size': 12,
            'text-font': ['Open Sans Regular'], 'text-anchor': 'top', 'text-offset': [0, 1],
          }, paint: { 'text-color': '#222222', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } })
      fadeBuffers.current = (duration) => {
        for (const [index, buffer] of MAP_BUFFERS.entries()) {
          const visible = index === frontBuffer.current
          const transition = { duration, delay: 0 }
          // Replace an in-flight transition on pause even if its target is unchanged.
          const opacity = (value: number): number | ExpressionSpecification => duration ? value : ['literal', value]
          for (const id of [buffer.points, buffer.selected, buffer.outlierPoints, buffer.outlierSelected]) {
            map.setPaintProperty(id, 'circle-stroke-opacity-transition', transition)
            map.setPaintProperty(id, 'circle-stroke-opacity', opacity(visible ? 1 : 0))
          }
          for (const id of [buffer.points, buffer.outlierPoints]) {
            map.setPaintProperty(id, 'circle-opacity-transition', transition)
            map.setPaintProperty(id, 'circle-opacity', opacity(visible ? 0.9 : 0))
          }
        }
      }
      const currentFeature = (point: Parameters<MapLibreMap['queryRenderedFeatures']>[0]) => {
        const buffer = MAP_BUFFERS[frontBuffer.current]
        return map.queryRenderedFeatures(point, { layers: [buffer.outlierPoints, buffer.points] })[0]
      }
      map.on('click', (event) => {
        const feature = currentFeature(event.point)
        popup.remove()
        if (!feature) return
        if (!feature.properties.cluster) {
          latest.current.chooseStation(String(feature.properties.stationId))
          return
        }
        const currentRevision = ++revision.current
        const source = map.getSource<GeoJSONSource>(feature.source)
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
        const feature = currentFeature(event.point)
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
        content.append(title, meanText, stops)
        if (properties.cluster) {
          const worstText = document.createElement('div')
          content.append(worstText)
          const clusterId = Number(properties.cluster_id)
          const cacheKey = `${sourceUpdate.current}:${feature.source}:${clusterId}`
          let lookup = worstCache.current.get(cacheKey)
          if (!lookup) {
            lookup = map.getSource<GeoJSONSource>(feature.source)!.getClusterLeaves(clusterId, Number(properties.point_count), 0)
              .then((leaves) => worstStation(leaves.flatMap((leaf) => {
                const item = latest.current.stationById.get(String(leaf.properties?.stationId))
                return item ? [item] : []
              })))
            worstCache.current.set(cacheKey, lookup)
          }
          void lookup.then((worst) => {
            if (worst) worstText.textContent = `${latest.current.t('worstStation')}: ${worst.stationName} · ${latest.current.value(worst.averageDelayMinutes)}`
          }).catch(() => worstCache.current.delete(cacheKey))
        } else if (feature.source === MAP_BUFFERS[frontBuffer.current].outliers) {
          const note = document.createElement('div')
          note.textContent = ui.t('outlierNote')
          content.append(note)
        }
        content.append(period)
        popup.setLngLat(event.lngLat).setDOMContent(content).addTo(map)
      })
      map.getCanvas().addEventListener('mouseleave', () => popup.remove())
      setStatus('ready')
    })
    const observer = new ResizeObserver(() => map.resize())
    observer.observe(containerRef.current)
    return () => { fadeBuffers.current = null; popup.remove(); observer.disconnect(); map.remove(); mapRef.current = null }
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
      controls={<button type="button" role="switch" aria-checked={showOutliers} className="toggle-switch"
        onClick={() => setShowOutliers((value) => !value)} title={t('outlierToggleHint')}>
        <span className="toggle-switch-track" aria-hidden="true"><span className="toggle-switch-knob" /></span>
        {t('outlierToggle')}
      </button>}
      help={<>
        <p>{t('zoomHint')}</p>
        <p>{t('selectionHint')}</p>
        <p>{t('outlierHint', { value: outlierLimit === null ? '—' : decimal.format(outlierLimit) })}</p>
        <p>{t('coverageNote')} {approximate && t('hourlyApproximateNote')}</p>
        <p>{t('charts:typicalDayNote')}</p><p>{t('dataPeriod')}: {data.coverageLabel}</p>
        <a href={data.source} target="_blank" rel="noreferrer">{t('dataSource')}</a>
      </>} />
    <div className="map-legend"><DelayLegend /><span>{t('pointSizeKey')}</span>
      {threshold !== null && <span>{t('outlierKey', { value: decimal.format(threshold) })}</span>}</div>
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
