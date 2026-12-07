import type { RailStation } from './railMapData.ts'

// Stations with fewer measured stops are too noisy to flag.
export const MIN_OUTLIER_STOPS = 30
export const OUTLIER_SD = 4

function meanPlusSd(stations: RailStation[]): number | null {
  const means = stations.filter((station) => station.delayObservations >= MIN_OUTLIER_STOPS && station.averageDelayMinutes !== null)
    .map((station) => station.averageDelayMinutes!)
  if (means.length < 2) return null
  const mean = means.reduce((sum, value) => sum + value, 0) / means.length
  const sd = Math.sqrt(means.reduce((sum, value) => sum + (value - mean) ** 2, 0) / means.length)
  return mean + OUTLIER_SD * sd
}

/** Mean + 4 SD for both all-day and selected-hour station means, whichever is higher.
 * The hourly part stops night-time delays flagging every station; the all-day part
 * stops quiet hours with little spread flagging ordinary delays. */
export function outlierThreshold(allDay: RailStation[], hour: RailStation[]): number | null {
  const thresholds = [meanPlusSd(allDay), meanPlusSd(hour)].filter((value) => value !== null)
  return thresholds.length ? Math.max(...thresholds) : null
}

export function isOutlier(station: RailStation, threshold: number | null) {
  return threshold !== null && station.delayObservations >= MIN_OUTLIER_STOPS
    && station.averageDelayMinutes !== null && station.averageDelayMinutes >= threshold
}

/** Most delayed sufficiently measured station, for group tooltips. */
export function worstStation(stations: RailStation[]): RailStation | null {
  let worst: RailStation | null = null
  for (const station of stations) {
    if (station.delayObservations < MIN_OUTLIER_STOPS || station.averageDelayMinutes === null) continue
    if (!worst || station.averageDelayMinutes > worst.averageDelayMinutes!) worst = station
  }
  return worst
}
