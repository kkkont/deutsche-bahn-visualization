import type { RailStation } from './railMapData.ts'
import type { buildZoomGrids } from './zoomBins.ts'

export type MapSelection = { kind: 'station'; id: string }
  | { kind: 'cell'; cellId: string; side: number } | null
export type ZoomGrids = ReturnType<typeof buildZoomGrids>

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
