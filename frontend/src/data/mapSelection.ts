import type { RailStation } from './railMapData.ts'
import type { buildZoomGrids } from './zoomBins.ts'

export type MapSelection = { kind: 'station'; id: string }
  | { kind: 'cell'; cellId: string; side: number } | null
export type ZoomGrids = ReturnType<typeof buildZoomGrids>

export type PointSelection = { kind: 'station'; id: string }
  | { kind: 'cluster'; stationIds: string[] } | null

/** Cluster membership is a snapshot, narrowed permanently when filters remove stations. */
export function resolvePointSelection(selection: PointSelection, stations: RailStation[]) {
  const station = selection?.kind === 'station' ? stations.find((item) => item.stationId === selection.id) ?? null : null
  const ids = selection?.kind === 'cluster' ? new Set(selection.stationIds) : null
  const members = ids ? stations.filter((item) => ids.has(item.stationId)) : []
  const valid: PointSelection = station ? selection : members.length
    ? members.length === ids?.size ? selection : { kind: 'cluster', stationIds: members.map((item) => item.stationId) }
    : null
  return { selection: valid, station, members,
    stationIds: station ? [station.stationId] : valid ? members.map((item) => item.stationId) : stations.map((item) => item.stationId) }
}

/** Resolve one selection against the active population, independent of camera zoom.
 * A surviving bin updates its membership; a vanished station/bin clears selection.
 */
export function resolveMapSelection(selection: MapSelection, stations: RailStation[], grids: ZoomGrids) {
  const station = selection?.kind === 'station' ? stations.find((item) => item.stationId === selection.id) ?? null : null
  const cell = selection?.kind === 'cell'
    ? grids.find((grid) => grid.side === selection.side)?.cells.find((item) => item.cellId === selection.cellId) ?? null : null
  const valid = station || cell ? selection : null
  return { selection: valid, station, cell,
    stationIds: station ? [station.stationId] : (cell?.stations ?? stations).map((item) => item.stationId) }
}
