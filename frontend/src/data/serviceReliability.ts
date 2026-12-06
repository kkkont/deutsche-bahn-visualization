import { classifyService, SERVICE_GROUPS } from './serviceGroups.ts'
import type { ServiceGroup } from './serviceGroups.ts'
import type { HourPoint } from './types.ts'

export interface ReliabilityTotal {
  observations: number
  measured: number
  delayed: number
  percent: number | null
  codes: string[]
}
const empty = (): ReliabilityTotal => ({ observations: 0, measured: 0, delayed: 0,
  percent: null, codes: [] })

/** Index once per period rather than scanning the full export on every playback tick. */
export function indexReliabilityHours(rows: readonly HourPoint[]): HourPoint[][] {
  const hours: HourPoint[][] = Array.from({ length: 24 }, () => [])
  for (const row of rows) if (Number.isInteger(row.hour) && row.hour >= 0 && row.hour < 24) hours[row.hour].push(row)
  return hours
}

/** One indexed hour for the active months/weekday. Never average percentages.
 * Follow the service filter unless comparison context is explicitly requested.
 * Within selected groups, raw-code filters apply to BOTH scope and reference.
 */
export function summarizeServiceReliability(rows: readonly HourPoint[], mappedIds: readonly string[],
  scopeIds: readonly string[] | null, serviceCodes: readonly string[] | null, compareAllGroups = false) {
  const mapped = new Set(mappedIds), scope = scopeIds === null ? mapped : new Set(scopeIds)
  const selected = serviceCodes === null ? null : new Set(serviceCodes)
  const selectedGroups = new Set(serviceCodes?.map(classifyService))
  const groups = SERVICE_GROUPS.map((id) => ({ id, local: empty(), reference: empty() }))
  const byGroup = new Map(groups.map((group) => [group.id as string, group]))
  const outside = { busReplacement: 0, unclassified: 0, observations: 0 }
  let unavailable = false
  for (const row of rows) {
    if (!mapped.has(row.stationId)) continue
    // Means cannot recover a threshold count. Never substitute annual or estimated rates.
    if (row.observations === undefined || row.delayedOverFiveCount === undefined) {
      unavailable = true
      continue
    }
    const code = row.trainType, category = classifyService(code)
    if (scope.has(row.stationId)) {
      outside.observations += row.observations
      if (category === 'busReplacement' || category === 'unclassified') outside[category] += row.observations
    }
    const group = byGroup.get(category)
    if (!group || (selectedGroups.has(category) && !selected?.has(code))) continue
    for (const total of scope.has(row.stationId) ? [group.local, group.reference] : [group.reference]) {
      total.observations += row.observations
      if (!total.codes.includes(code)) total.codes.push(code)
      if (row.delayObservations <= 0) continue
      total.measured += row.delayObservations
      total.delayed += row.delayedOverFiveCount
    }
  }
  for (const group of groups) for (const total of [group.local, group.reference]) {
    total.percent = total.measured ? total.delayed / total.measured * 100 : null
    total.codes.sort()
  }
  return { groups: unavailable ? [] : selected !== null && !compareAllGroups ? groups.filter((group) => selectedGroups.has(group.id)) : groups,
    isNetworkScope: scopeIds === null, outside, unavailable, activeGroups: [...selectedGroups].filter((id): id is ServiceGroup => byGroup.has(id)),
    outsideFilter: selected !== null && !groups.some((group) => selectedGroups.has(group.id)) }
}

export type ServiceReliability = ReturnType<typeof summarizeServiceReliability>
