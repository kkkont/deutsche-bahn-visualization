import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolveMapSelection } from '../src/data/mapSelection.ts'
import { buildZoomGrids } from '../src/data/zoomBins.ts'
import { prepareRailMap } from '../src/data/railMapData.ts'
import { buildStationHours, refreshCell, summarizeHourly } from '../src/data/linkedHourly.ts'

const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8'))
const dataset = read('demo.json')
const model = prepareRailMap(dataset, read('stations.geojson'))
const grids = buildZoomGrids(model.stations, model.cells)
const bin = grids[0].cells.find((cell) => cell.stations.length >= 30)!
const choice = { kind: 'cell' as const, cellId: bin.cellId, side: grids[0].side }

test('one selection resolves the same bin population at every camera resolution and playback hour', () => {
  const selected = resolveMapSelection(choice, model.stations, grids)
  assert.equal(selected.selection, choice)
  assert.deepEqual(selected.stationIds, bin.stations.map((station) => station.stationId))
  const stationHours = buildStationHours(model.stations, dataset.hourly)
  const profile = summarizeHourly(stationHours, selected.stationIds)
  for (const hour of [0, 12, 23]) {
    const hourlyCell = refreshCell(selected.cell!, new Map(stationHours[hour].map((station) => [station.stationId, station])))
    assert.equal(profile[hour].delayObservations, hourlyCell.delayObservations)
    assert.equal(profile[hour].averageDelayMinutes, hourlyCell.averageDelayMinutes)
  }
  const station = resolveMapSelection({ kind: 'station', id: selected.stationIds[0] }, model.stations, grids)
  assert.deepEqual(station.stationIds, [selected.stationIds[0]])
  assert.equal(station.cell, null)
  assert.equal(resolveMapSelection(null, model.stations, grids).stationIds.length, model.stations.length)
})

test('filtered bins update membership; vanished bins/stations clear instead of reusing old station IDs', () => {
  const member = bin.stations[0]
  const outside = model.stations.find((station) => !bin.stations.some((item) => item.stationId === station.stationId))!
  const remaining = [member, outside]
  const narrowed = resolveMapSelection(choice, remaining, buildZoomGrids(remaining))
  assert.deepEqual(narrowed.stationIds, [member.stationId])
  const vanished = resolveMapSelection(choice, [outside], buildZoomGrids([outside]))
  assert.equal(vanished.selection, null)
  assert.deepEqual(vanished.stationIds, [outside.stationId])
  assert.equal(resolveMapSelection({ kind: 'station', id: member.stationId }, [outside], buildZoomGrids([outside])).selection, null)
  assert.deepEqual(resolveMapSelection(choice, [], buildZoomGrids([])).stationIds, [])
})
