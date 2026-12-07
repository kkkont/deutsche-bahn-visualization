import assert from 'node:assert/strict'
import test from 'node:test'
import { resolvePointSelection } from '../src/data/mapSelection.ts'
import { buildStationHours, summarizeHourly, summarizeStations } from '../src/data/linkedHourly.ts'
import type { RailStation } from '../src/data/railMapData.ts'
import type { HourPoint } from '../src/data/types.ts'

const station = (id: string): RailStation => ({ stationId: id, stationName: id, latitude: 52, longitude: 10,
  evas: [id], trainTypes: [], observations: 0, totalDelayMinutes: 0, delayObservations: 0,
  averageDelayMinutes: null, delayedOverFivePercent: null, cancelledPercent: null })
const row = (stationId: string, count: number, total: number): HourPoint => ({
  stationId, hour: 12, trainType: 'ICE', delayObservations: count, totalDelayMinutes: total, averageDelayMinutes: total / count,
})

test('cluster selection survives zoom and narrows permanently when filters remove members', () => {
  const stations = ['a', 'b', 'c'].map(station)
  const selection = { kind: 'cluster' as const, stationIds: ['a', 'b'] }
  const original = resolvePointSelection(selection, stations)
  assert.deepEqual(original.stationIds, ['a', 'b'])
  const filtered = resolvePointSelection(selection, stations.slice(1))
  assert.deepEqual(filtered.stationIds, ['b'])
  assert.deepEqual(resolvePointSelection(filtered.selection, stations).stationIds, ['b'])
  const removed = resolvePointSelection(filtered.selection, [stations[2]])
  assert.equal(removed.selection, null)
  assert.deepEqual(removed.stationIds, ['c'])
})

test('cluster summary matches linked hourly weighted mean and retains missing versus zero', () => {
  const stations = ['a', 'b', 'c'].map(station)
  const hours = buildStationHours(stations, [row('a', 1, 20), row('b', 9, 0)])
  const summary = summarizeStations(stations, new Map(hours[12].map((item) => [item.stationId, item])))
  assert.equal(summary.averageDelayMinutes, 2)
  assert.equal(summary.delayObservations, 10)
  assert.equal(summary.measuredStationCount, 2)
  assert.equal(summarizeHourly(hours, ['a', 'b', 'c'])[12].averageDelayMinutes, summary.averageDelayMinutes)
  assert.equal(summarizeStations(stations, new Map()).averageDelayMinutes, null)
  assert.equal(summarizeStations([stations[1]], new Map(hours[12].map((item) => [item.stationId, item]))).averageDelayMinutes, 0)
})
