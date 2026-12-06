import assert from 'node:assert/strict'
import test from 'node:test'
import { classifyService, SERVICE_GROUPS, SERVICE_CATEGORIES, servicesInCategory } from '../src/data/serviceGroups.ts'
import { availableServices, filterDashboard } from '../src/data/dashboardFilters.ts'
import { prepareRailMap } from '../src/data/railMapData.ts'
import { buildStationHours, summarizeHourly } from '../src/data/linkedHourly.ts'
import type { Dataset, StationMetric } from '../src/data/types.ts'
import type { StationLocations } from '../src/data/railMapData.ts'

test('eight ordered rail groups classify verified aliases without broad prefix guesses', () => {
  assert.equal(SERVICE_GROUPS.length, 8)
  for (const [raw, group] of [[' ice ', 'ice'], ['ic', 'intercity'], ['EC', 'intercity'],
    ['FLX30', 'otherLongDistance'], ['RE  4', 'regionalExpress'], ['MEX', 'regionalExpress'],
    ['RB39', 'regionalStopping'], ['S 9', 'suburban'], ['SBH', 'otherRegional'],
    ['me', 'otherRegional'], ['erx', 'otherRegional'], ['NJ', 'night'], ['EN', 'night'],
    ['Bus', 'busReplacement'], ['RBBUs', 'busReplacement'], ['SEV', 'busReplacement'],
    ['Other', 'unclassified'], ['D', 'unclassified'], ['GV', 'unclassified'],
    ['20029', 'unclassified'], ['REOE', 'unclassified'], ['ICE999', 'unclassified'],
    ['FLX999', 'unclassified'], ['SOMETHING', 'unclassified'], ['', 'unclassified']]) {
    assert.equal(classifyService(raw), group, raw)
  }
})

test('group membership partitions raw codes once while preserving their original values', () => {
  const raw = ['ICE', 'ice', ' IC ', 'S', 'S9', 'SBH', 'ME', 'me', 'Bus', 'Other', 'new-code']
  assert.deepEqual(servicesInCategory(raw, 'ice'), ['ICE', 'ice'])
  assert.deepEqual(servicesInCategory(raw, 'otherRegional'), ['SBH', 'ME', 'me'])
  assert.deepEqual(SERVICE_CATEGORIES.flatMap((group) => servicesInCategory(raw, group)).sort(), [...raw].sort())
})

const metric = (type: string, count: number, total: number): StationMetric => ({
  stationId: 'a', stationName: 'A', latitude: 52, longitude: 10, evas: ['a'], trainTypes: [type],
  observations: 10, delayObservations: count, totalDelayMinutes: total,
  averageDelayMinutes: count ? total / count : 0, delayedOverFivePercent: 0, cancelledPercent: 0,
})
const locations: StationLocations = { type: 'FeatureCollection', features: [
  { type: 'Feature', properties: { id: 'a', name: 'A' }, geometry: { type: 'Point', coordinates: [10, 52] } },
] }

test('a group filters station totals and hourly measurements to the same weighted population', () => {
  const rows = [metric('ICE', 1, 20), metric('ice', 9, 0), metric('IC', 10, 90), metric('Other', 0, 0)]
  const data: Dataset = { period: '', generatedAt: '', source: '', stations: rows,
    hourly: rows.map((r) => ({ stationId: r.stationId, trainType: r.trainTypes[0], hour: 12,
      averageDelayMinutes: r.averageDelayMinutes, delayObservations: r.delayObservations,
      totalDelayMinutes: r.totalDelayMinutes })) }
  const options = availableServices(data, locations)
  assert.ok(options.includes('Other'), 'records with no measured delay remain discoverable')
  const selected = servicesInCategory(options, 'ice')
  const filtered = filterDashboard(data, locations, selected)
  assert.deepEqual(filtered.dataset.stations.map((r) => r.trainTypes[0]), ['ICE', 'ice'])
  assert.deepEqual(filtered.dataset.hourly.map((r) => r.trainType), ['ICE', 'ice'])
  const map = prepareRailMap(filtered.dataset, filtered.locations)
  const profile = summarizeHourly(buildStationHours(map.stations, filtered.dataset.hourly), [])
  assert.equal(map.stations[0].averageDelayMinutes, 2)
  assert.equal(profile[12].averageDelayMinutes, 2)
  const missing = filterDashboard(data, locations, servicesInCategory(options, 'unclassified'))
  assert.equal(prepareRailMap(missing.dataset, missing.locations).stations[0].averageDelayMinutes, null)
  assert.equal(summarizeHourly(buildStationHours(prepareRailMap(missing.dataset, missing.locations).stations,
    missing.dataset.hourly), [])[12].averageDelayMinutes, null)
  const absentGroup = filterDashboard(data, locations, servicesInCategory(options, 'night'), true)
  assert.equal(absentGroup.dataset.stations.length, 0, 'an unavailable selected group must not become all services')
  assert.equal(absentGroup.dataset.hourly.length, 0)
  assert.equal(absentGroup.locations.features.length, 0)
  assert.equal(filterDashboard(data, locations, []).dataset.stations.length, rows.length, 'clearing includes every record')
})

test('a retained group resolves aliases against each period instead of freezing its first raw-code list', () => {
  assert.deepEqual(servicesInCategory(['ICE', 'RE'], 'ice'), ['ICE'])
  assert.deepEqual(servicesInCategory(['ice', 'IC'], 'ice'), ['ice'])
  assert.deepEqual(servicesInCategory(['IC'], 'ice'), [])
})
