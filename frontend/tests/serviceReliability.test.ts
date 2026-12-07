import assert from 'node:assert/strict'
import test from 'node:test'
import { compareReliabilityRates, indexReliabilityHours, summarizeServiceReliability } from '../src/data/serviceReliability.ts'
import type { HourPoint } from '../src/data/types.ts'

const row = (stationId: string, type: string, measured: number, delayed: number): HourPoint => ({
  stationId, trainType: type, hour: 12,
  observations: measured, delayObservations: measured, delayedOverFiveCount: delayed,
  averageDelayMinutes: 0,
})

test('scope and network pool exact delayed-stop counts across aliases and months, not percentages', () => {
  const rows = [row('a', 'ICE', 1, 1), row('a', 'ice', 9, 0), row('b', 'ICE', 90, 0), row('unmapped', 'ICE', 1, 1)]
  const { groups } = summarizeServiceReliability(rows, ['a', 'b'], ['a'], null)
  assert.equal(groups.length, 8)
  assert.equal(groups[0].local.percent, 10)
  assert.equal(groups[0].reference.percent, 1)
  assert.equal(groups[0].local.measured, 10)
  assert.equal(groups[0].reference.measured, 100)
  assert.deepEqual(groups[0].local.codes, ['ICE', 'ice'])
  const network = summarizeServiceReliability(rows, ['a', 'b'], null, null)
  assert.equal(network.isNetworkScope, true)
  assert.equal(summarizeServiceReliability(rows, ['a', 'b'], ['a'], null).isNetworkScope, false)
  assert.equal(summarizeServiceReliability(rows, ['a', 'b'], [], null).isNetworkScope, false,
    'an explicitly empty area remains a comparison, never a network fallback')
  assert.deepEqual(network.groups[0].local, network.groups[0].reference)
})

test('measured zero differs from missing data; empty scope never falls back to the network', () => {
  const rows = [row('a', 'S', 3, 0), row('a', 'NJ', 0, 0), row('b', 'ICE', 10, 4)]
  const result = summarizeServiceReliability(rows, ['a', 'b'], ['a'], null)
  assert.equal(result.groups.find((g) => g.id === 'suburban')!.local.percent, 0)
  assert.equal(result.groups.find((g) => g.id === 'night')!.local.percent, null)
  assert.equal(result.groups[0].local.percent, null)
  assert.equal(result.groups[0].reference.percent, 40)
  assert.equal(summarizeServiceReliability(rows, ['a', 'b'], [], null).groups[0].local.percent, null)
})

test('service filters highlight matching groups while retaining all rows and weighted raw-code filtering', () => {
  const rows = [row('a', 'ICE', 2, 1), row('a', 'ice', 8, 0), row('a', 'RE', 20, 5), row('b', 'ICE', 8, 0)]
  const before = structuredClone(rows)
  const result = summarizeServiceReliability(rows, ['a', 'b'], ['a'], ['ICE'])
  assert.equal(result.groups[0].local.percent, 50)
  assert.equal(result.groups[0].reference.percent, 10)
  assert.equal(result.groups.length, 8)
  assert.equal(result.groups.find((g) => g.id === 'regionalExpress')!.local.percent, 25)
  assert.deepEqual(summarizeServiceReliability(rows, ['a', 'b'], ['a'], ['ICE', 'RE']).activeGroups, ['ice', 'regionalExpress'])
  assert.deepEqual(result.activeGroups, ['ice'])
  assert.deepEqual(rows, before)
})

test('bus and unknown records are disclosed outside the eight groups, including missing measurements', () => {
  const missing = { ...row('a', 'Other', 0, 0), observations: 30 }
  const rows = [row('a', 'Bus', 10, 4), missing, row('a', 'RE', 20, 5), row('b', 'Bus', 100, 0)]
  const result = summarizeServiceReliability(rows, ['a', 'b'], ['a'], ['Bus'])
  assert.deepEqual(result.outside, { busReplacement: 10, unclassified: 30, observations: 60 })
  assert.equal(result.outsideFilter, true)
  assert.deepEqual(result.activeGroups, [])
  assert.equal(result.groups.length, 8)
  assert.equal(result.groups.reduce((n, g) => n + g.local.measured, 0), 20)
  assert.equal(summarizeServiceReliability(rows, ['a', 'b'], ['a'], []).groups.length, 8)
  assert.equal(summarizeServiceReliability(rows, ['a', 'b'], ['a'], []).outsideFilter, true,
    'a filter with no codes available in this period must explicitly label the rail context')
})

test('legacy hourly data cannot invent threshold counts or silently use all-day rates', () => {
  const legacy = row('a', 'ICE', 10, 0)
  delete legacy.delayedOverFiveCount
  const result = summarizeServiceReliability([legacy, row('b', 'ICE', 90, 0)], ['a', 'b'], ['a'], null)
  assert.equal(result.unavailable, true)
  assert.deepEqual(result.groups, [])
  const missingObservations = row('a', 'ICE', 10, 2)
  delete missingObservations.observations
  assert.equal(summarizeServiceReliability([missingObservations], ['a'], ['a'], null).unavailable, true)
  assert.equal(summarizeServiceReliability([], ['a'], ['a'], null).unavailable, false)
})

test('changing the indexed hour updates both local and network rates without mixing hours', () => {
  const rows = [row('a', 'ICE', 10, 1), row('b', 'ICE', 90, 9),
    { ...row('a', 'ICE', 10, 9), hour: 13 }, { ...row('b', 'ICE', 90, 0), hour: 13 }]
  const indexed = indexReliabilityHours(rows)
  const noon = summarizeServiceReliability(indexed[12], ['a', 'b'], ['a'], null)
  const afternoon = summarizeServiceReliability(indexed[13], ['a', 'b'], ['a'], null)
  assert.equal(noon.groups[0].local.percent, 10)
  assert.equal(noon.groups[0].reference.percent, 10)
  assert.equal(afternoon.groups[0].local.percent, 90)
  assert.equal(afternoon.groups[0].reference.percent, 9)
  assert.equal(summarizeServiceReliability(indexed[0], ['a', 'b'], ['a'], null).groups[0].local.percent, null)
  assert.equal(indexed.flat().length, rows.length)
  assert.equal(indexReliabilityHours([...rows, { ...rows[0], hour: 24 }]).flat().length, rows.length)
})


test('comparison colours distinguish lower, higher, equal and missing rates without treating zero as missing', () => {
  assert.equal(compareReliabilityRates(20, 40), 'lower')
  assert.equal(compareReliabilityRates(40, 20), 'higher')
  assert.equal(compareReliabilityRates(0, 40), 'lower')
  assert.equal(compareReliabilityRates(40, 0), 'higher')
  assert.equal(compareReliabilityRates(0, 0), 'neutral')
  assert.equal(compareReliabilityRates(40, 40), 'neutral')
  assert.equal(compareReliabilityRates(null, 40), 'neutral')
  assert.equal(compareReliabilityRates(40, null), 'neutral')
  assert.equal(compareReliabilityRates(null, null), 'neutral')
  assert.equal(compareReliabilityRates(39.999, 40), 'lower', 'compare unrounded values, like the dot positions')
})
