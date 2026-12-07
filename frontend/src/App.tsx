import type { CSSProperties } from 'react'
import { playbackTransitionMs } from './data/playback'
import { useReducedMotion } from './hooks/useReducedMotion'
import { applyAppearance, initialAppearance } from './data/appearance'
import type { Appearance } from './data/appearance'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RailMap } from './components/RailMap'
import { DelayClock } from './components/DelayClock'
import { PlaybackControls } from './components/PlaybackControls'
import { HourlyPulse } from './components/HourlyPulse'
import { DashboardFilters } from './components/DashboardFilters'
import { ServiceReliability } from './components/ServiceReliability'
import { indexReliabilityHours, summarizeServiceReliability } from './data/serviceReliability'
import { prepareRailMap } from './data/railMapData'
import type { StationLocations } from './data/railMapData'
import type { Dataset } from './data/types'
import { buildStationHours, hourlyIsApproximate, summarizeHourly } from './data/linkedHourly'
import { resolvePointSelection } from './data/mapSelection'
import type { PointSelection } from './data/mapSelection'
import { availableServices, combineMonths, filterDashboard, formatMonths } from './data/dashboardFilters'
import { servicesInCategory } from './data/serviceGroups'
import type { ServiceCategory } from './data/serviceGroups'

function App() {
  const { t, i18n } = useTranslation('common')
  const { t: chartText } = useTranslation('charts')
  const { t: mapText } = useTranslation('map')
  const [loaded, setLoaded] = useState<{ dataset: Dataset; locations: StationLocations } | null>(null)
  const [failed, setFailed] = useState(false)
  const [hour, setHour] = useState(12)
  const [appearance, setAppearance] = useState<Appearance>(initialAppearance)
  useEffect(() => applyAppearance(appearance), [appearance])
  const [playing, setPlaying] = useState(false)
  const [chartView, setChartView] = useState<'line' | 'clock'>('line')
  const [speed, setSpeed] = useState(1)
  const reducedMotion = useReducedMotion()
  const transitionDuration = playing ? playbackTransitionMs(speed, reducedMotion) : 0
  const [selection, setSelection] = useState<PointSelection>(null)
  const [filtersReset, setFiltersReset] = useState(0)
  const [services, setServices] = useState<string[]>([])
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory | null>(null)
  const [selectedMonths, setSelectedMonths] = useState<string[]>([])
  const [activeMonths, setActiveMonths] = useState<string[]>([])
  const [selectedWeekday, setSelectedWeekday] = useState<number | null>(null)
  const [activeWeekday, setActiveWeekday] = useState<number | null>(null)
  const [monthData, setMonthData] = useState<Dataset[] | null>(null)
  const [loadingMonths, setLoadingMonths] = useState(false)
  const [monthError, setMonthError] = useState<'month' | 'weekday' | null>(null)
  const monthCache = useRef(new Map<string, Dataset>())
  const monthRequest = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const read = async (name: string) => {
      const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`, { signal: controller.signal })
      if (!response.ok) throw new Error('Map data unavailable')
      return response.json()
    }
    void Promise.all([read('demo.json'), read('stations.geojson')]).then(([dataset, locations]) => {
      if (!controller.signal.aborted) {
        setLoaded({ dataset, locations })
        setSelectedMonths(dataset.months ?? [])
        setActiveMonths(dataset.months ?? [])
      }
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [])
  useEffect(() => () => monthRequest.current?.abort(), [])
  const changePeriod = async (months: string[], weekday: number | null) => {
    if (!loaded || !months.length) return
    const requested = [...months].sort()
    const allMonths = loaded.dataset.months ?? []
    monthRequest.current?.abort()
    setSelectedMonths(requested)
    setSelectedWeekday(weekday)
    setMonthError(null)
    if (weekday === null && requested.length === allMonths.length && allMonths.every((month) => requested.includes(month))) {
      setMonthData(null)
      setActiveMonths(allMonths)
      setActiveWeekday(null)
      setLoadingMonths(false)
      return
    }
    const controller = new AbortController()
    monthRequest.current = controller
    setLoadingMonths(true)
    try {
      const datasets = await Promise.all(requested.map(async (month) => {
        const key = weekday === null ? `months/${month}.json` : `weekdays/${month}/${weekday}.json`
        const cached = weekday === null ? monthCache.current.get(key) : undefined
        if (cached) return cached
        const response = await fetch(`${import.meta.env.BASE_URL}data/${key}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Filtered data unavailable')
        const data = await response.json() as Dataset
        if (weekday === null) monthCache.current.set(key, data)
        return data
      }))
      if (!controller.signal.aborted) {
        setMonthData(datasets)
        setActiveMonths(requested)
        setActiveWeekday(weekday)
        setLoadingMonths(false)
      }
    } catch {
      if (!controller.signal.aborted) {
        setLoadingMonths(false)
        setMonthError(weekday === null ? 'month' : 'weekday')
        setSelectedMonths(activeMonths)
        setSelectedWeekday(activeWeekday)
      }
    }
  }
  const resetFilters = () => {
    if (!loaded) return
    // Cancel pending period requests before restoring the already-loaded annual data.
    monthRequest.current?.abort()
    monthRequest.current = null
    const allMonths = loaded.dataset.months ?? []
    setMonthData(null)
    setSelectedMonths(allMonths)
    setActiveMonths(allMonths)
    setSelectedWeekday(null)
    setActiveWeekday(null)
    setLoadingMonths(false)
    setMonthError(null)
    setServices([])
    setServiceCategory(null)
    setSelection(null)
    setFiltersReset((value) => value + 1)
    setPlaying(false)
  }
  const periodData = useMemo(() => loaded ? (monthData ? combineMonths(monthData, activeMonths) : loaded.dataset) : null,
    [loaded, monthData, activeMonths])
  const serviceOptions = useMemo(() => loaded && periodData ? availableServices(periodData, loaded.locations) : [], [loaded, periodData])
  const activeServices = useMemo(() => serviceCategory ? servicesInCategory(serviceOptions, serviceCategory)
    : services.filter((service) => serviceOptions.includes(service)), [services, serviceOptions, serviceCategory])
  const hasServiceFilter = serviceCategory !== null || services.length > 0
  const filtered = useMemo(() => loaded && periodData ? filterDashboard(periodData, loaded.locations, activeServices, hasServiceFilter) : null,
    [loaded, periodData, activeServices, hasServiceFilter])
  const weekdayLabel = activeWeekday === null ? '' : new Intl.DateTimeFormat(i18n.resolvedLanguage ?? 'en',
    { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, activeWeekday)))
  const model = useMemo(() => filtered ? { ...prepareRailMap(filtered.dataset, filtered.locations),
    source: filtered.dataset.source,
    coverageLabel: formatMonths(loaded?.dataset.months ?? [], i18n.resolvedLanguage ?? 'en', true),
    periodLabel: [formatMonths(filtered.dataset.months ?? [], i18n.resolvedLanguage ?? 'en'), weekdayLabel].filter(Boolean).join(' · ') } : null, [filtered, loaded, i18n.resolvedLanguage, weekdayLabel])
  const selected = useMemo(() => resolvePointSelection(selection, model?.stations ?? []), [selection, model])
  // Clear invalid identities before rendering children, so filters cannot resurrect
  // an old selection or briefly give the map and charts different populations.
  if (selection !== selected.selection) setSelection(selected.selection)
  const stationId = selected.station?.stationId ?? null
  const scopeName = selected.station?.stationName ?? (selected.selection?.kind === 'cluster' ? mapText('clusterTitle') : null)
  const stationHours = useMemo(() => model && filtered ? buildStationHours(model.stations, filtered.dataset.hourly) : [], [model, filtered])
  const hours = useMemo(() => summarizeHourly(stationHours, selected.stationIds), [stationHours, selected.stationIds])
  const clockData = useMemo(() => filtered ? { period: filtered.dataset.period, months: filtered.dataset.months,
    source: filtered.dataset.source, timezone: 'Europe/Berlin', hours } : null, [filtered, hours])
  const approximate = filtered ? hourlyIsApproximate(filtered.dataset) : false
  const reliabilityHours = useMemo(() => periodData ? indexReliabilityHours(periodData.hourly) : null, [periodData])
  const reliability = useMemo(() => loaded && reliabilityHours ? summarizeServiceReliability(reliabilityHours[hour],
    loaded.locations.features.map((feature) => feature.properties.id),
    selected.selection ? selected.stationIds : null,
    hasServiceFilter ? activeServices : null) : null,
  [loaded, reliabilityHours, hour, selected, hasServiceFilter, activeServices])
  const chooseHour = useCallback((next: number) => { setPlaying(false); setHour(next) }, [])
  const togglePlaying = useCallback(() => setPlaying((value) => !value), [])
  const playback = { playing, speed, onPlaying: togglePlaying, onSpeed: setSpeed }
  const scopeLabel = [scopeName ? `${scopeName} · ${chartText('mappedCount', { count: selected.stationIds.length })}` : chartText('mappedNetwork', { count: model?.stations.length ?? 0 }), weekdayLabel].filter(Boolean).join(' · ')
  const reliabilityScopeLabel = scopeName
    ? `${scopeName} · ${chartText('mappedCount', { count: selected.stationIds.length })}`
    : chartText('reliabilityNetworkScope')
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setHour((value) => (value + 1) % 24), 1000 / speed)
    const pauseHidden = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pauseHidden)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', pauseHidden) }
  }, [playing, speed])

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage?.slice(0, 2) ?? 'en'
    document.title = t('common:pageTitle')
  }, [i18n.resolvedLanguage, t])

  const chartViewControls = (
    <div className="chart-view-switch" role="group" aria-label={chartText('chartView')}>
      <button type="button" aria-label={chartText(chartView === 'line' ? 'clockView' : 'lineView')}
        onClick={() => setChartView((view) => view === 'line' ? 'clock' : 'line')}>
        {chartText(chartView === 'line' ? 'clockViewShort' : 'lineViewShort')}
      </button>
    </div>
  )

  const changeLanguage = () => {
    const next = i18n.resolvedLanguage?.startsWith('de') ? 'en' : 'de'
    localStorage.setItem('language', next)
    void i18n.changeLanguage(next)
  }

  return (
    <main className="app-shell station-map-page">
      <header className="topbar">
        <a className="brand" href="#top" aria-label={t('common:brand')}>
          <span className="brand-mark">DB</span><span className="brand-name">{t('common:brand')}</span>
        </a>
        <div className="topbar-right">
          <button type="button" className="appearance-toggle" onClick={() => setAppearance((value) => value === 'dark' ? 'light' : 'dark')}
            aria-label={t(appearance === 'dark' ? 'switchToLight' : 'switchToDark')}
            title={t(appearance === 'dark' ? 'switchToLight' : 'switchToDark')}>
            {t(appearance === 'dark' ? 'lightMode' : 'darkMode')}
          </button>
          <button className="language-toggle" onClick={changeLanguage} aria-label={t('common:switchLanguage')}>
            {i18n.resolvedLanguage?.startsWith('de') ? 'EN' : 'DE'}
          </button>
        </div>
      </header>

      <section className="intro-row" id="top">
        <div>
          <h1>{t('common:title')}</h1>
        </div>
      </section>

      {failed ? <p role="alert">{t('dataError')}</p> : !model || !clockData ? <p role="status">{t('loading')}</p> : <>
        <section className="dashboard-toolbar" aria-label={chartText('dashboardFilters')}>
          <div className="dashboard-context"><strong>{scopeLabel}</strong>
            <p>{chartText('typicalDayShort')}</p></div>
          <div className="dashboard-filter-row">
            <DashboardFilters key={filtersReset} stations={model.stations} stationId={stationId} onStation={(id) => setSelection(id ? { kind: 'station', id } : null)}
              services={serviceOptions} selectedServices={serviceCategory ? activeServices : services}
              selectedCategory={serviceCategory} onCategory={(category) => { setServiceCategory(category); setServices([]) }}
              onServices={(values) => { setServiceCategory(null); setServices(values) }}
              months={loaded?.dataset.months ?? []} selectedMonths={selectedMonths} onMonths={(months) => void changePeriod(months, selectedWeekday)}
              weekday={selectedWeekday} onWeekday={(weekday) => void changePeriod(selectedMonths, weekday)}
              loadingMonths={loadingMonths} actions={
                <div className="dashboard-actions">
                  <PlaybackControls {...playback} />
                  <div className="dashboard-reset-control">
                    <button type="button" className="reset-filters" aria-label={chartText('resetFilters')} onClick={resetFilters} title={chartText('resetFiltersHint')}>
                      <span className="reset-full-label">{chartText('resetFilters')}</span>
                      <span className="reset-compact-label" aria-hidden="true">{chartText('resetLabel')}</span>
                    </button>
                  </div>
                </div>
              } />
          </div>
          {monthError && <p role="alert">{chartText(monthError === 'weekday' ? 'weekdayLoadError' : 'monthLoadError')}</p>}
        </section>
        <section className="station-map-dashboard" data-playing={transitionDuration > 0 ? 'true' : undefined}
          data-hour-wrap={hour === 0 ? 'true' : undefined} style={{ '--playback-duration': `${transitionDuration}ms` } as CSSProperties} aria-label={chartText('linkedPlayback')}>
          <section className="linked-map-view" aria-label={t('common:title')}>
            <RailMap transitionDuration={transitionDuration} data={model} hourlyStations={stationHours[hour]} hour={hour} approximate={approximate}
              selection={selected.selection} selected={selected} onSelect={setSelection} />
          </section>
          <section className="linked-chart-panel" aria-label={chartText('hourlyViews')}>
            {chartView === 'line'
              ? <HourlyPulse controls={chartViewControls} approximate={approximate} hours={hours} hour={hour} playing={playing} onHour={chooseHour} scopeLabel={scopeLabel} />
              : <DelayClock controls={chartViewControls} data={clockData} selectedHour={hour} onHour={chooseHour} scopeLabel={scopeLabel} playing={playing} approximate={approximate} />}
          </section>
          {reliability && <ServiceReliability data={reliability} scopeLabel={reliabilityScopeLabel}
            periodLabel={model.periodLabel} hour={hour} selectedCategory={serviceCategory} hasFilter={hasServiceFilter}
            onGroup={(category) => { setServiceCategory(category); setServices([]) }}
            onClear={() => { setServiceCategory(null); setServices([]) }} />}
        </section>
      </>}
    </main>
  )
}

export default App
