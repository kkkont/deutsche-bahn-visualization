import assert from 'node:assert/strict'
import test from 'node:test'
import { isOutlier, MIN_OUTLIER_STOPS, outlierThreshold, worstStation } from '../src/data/outliers.ts'
import type { RailStation } from '../src/data/railMapData.ts'

const station = (id: string, mean: number | null, stops = 100): RailStation => ({ stationId: id, stationName: id,
  latitude: 52, longitude: 10, evas: [id], trainTypes: [], observations: stops, delayObservations: mean === null ? 0 : stops,
  totalDelayMinutes: (mean ?? 0) * stops, averageDelayMinutes: mean, delayedOverFivePercent: null, cancelledPercent: null })

test('threshold is the higher of all-day and hourly mean + 4 SD, ignoring sparse stations', () => {
  const day = [station('a', 1), station('b', 3), station('c', 5), station('noisy', 99, MIN_OUTLIER_STOPS - 1), station('none', null)]
  const dayThreshold = 3 + 4 * Math.sqrt(8 / 3)
  const quietHour = [station('a', 2), station('b', 2.5), station('c', 3)]
  const nightHour = [station('a', 10), station('b', 20), station('c', 30)]
  assert.ok(Math.abs(outlierThreshold(day, quietHour)! - dayThreshold) < 1e-9)
  assert.ok(Math.abs(outlierThreshold(day, nightHour)! - (20 + 4 * Math.sqrt(200 / 3))) < 1e-9)
  assert.ok(Math.abs(outlierThreshold(day, [])! - dayThreshold) < 1e-9)
  assert.equal(outlierThreshold([station('a', 1)], [station('a', 1)]), null)
})

test('outliers need enough stops and a delay at or above the threshold', () => {
  assert.equal(isOutlier(station('a', 10), 10), true)
  assert.equal(isOutlier(station('a', 9.9), 10), false)
  assert.equal(isOutlier(station('a', 50, MIN_OUTLIER_STOPS - 1), 10), false)
  assert.equal(isOutlier(station('a', null), 10), false)
  assert.equal(isOutlier(station('a', 50), null), false)
})

test('worst station ignores unmeasured and sparsely measured stations', () => {
  assert.equal(worstStation([station('a', 2), station('b', 6), station('noisy', 40, 1), station('none', null)])?.stationId, 'b')
  assert.equal(worstStation([station('none', null)]), null)
})
