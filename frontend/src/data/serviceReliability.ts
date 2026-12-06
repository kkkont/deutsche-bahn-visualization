import { classifyService, SERVICE_GROUPS } from './serviceGroups.ts'
import type { ServiceGroup } from './serviceGroups.ts'
import type { StationMetric } from './types.ts'

export interface ReliabilityTotal {
  observations: number
  measured: number
  delayed: number
  percent: number | null
  approximate: boolean
  codes: string[]
}
const empty = (): ReliabilityTotal => ({ observations: 0, measured: 0, delayed: 0,
  percent: null, approximate: false, codes: [] })

/** All hours for the active months/weekday. Never average station percentages.
 * Follow the service filter unless comparison context is explicitly requested.
 * Within selected groups, raw-code filters apply to BOTH scope and reference.
 */
export function summarizeServiceReliability(rows: StationMetric[], mappedIds: readonly string[],
  scopeIds: readonly string[] | null, serviceCodes: readonly string[] | null, compareAllGroups = false) {
  const mapped = new Set(mappedIds), scope = scopeIds === null ? mapped : new Set(scopeIds)
  const selected = serviceCodes === null ? null : new Set(serviceCodes)
  const selectedGroups = new Set(serviceCodes?.map(classifyService))
  const groups = SERVICE_GROUPS.map((id) => ({ id, local: empty(), reference: empty() }))
  const byGroup = new Map(groups.map((group) => [group.id as string, group]))
  const outside = { busReplacement: 0, unclassified: 0, observations: 0 }
  for (const row of rows) {
    if (!mapped.has(row.stationId)) continue
    // Pipeline rows have one service code; reject mixed rows instead of double counting.
    if (row.trainTypes.length !== 1) throw new Error('Reliability requires one service code per aggregate')
    const code = row.trainTypes[0], category = classifyService(code)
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
      total.delayed += row.delayedOverFiveCount ?? row.delayedOverFivePercent / 100 * row.delayObservations
      total.approximate ||= row.delayedOverFiveCount === undefined
    }
  }
  for (const group of groups) for (const total of [group.local, group.reference]) {
    total.percent = total.measured ? total.delayed / total.measured * 100 : null
    total.codes.sort()
  }
  return { groups: selected !== null && !compareAllGroups ? groups.filter((group) => selectedGroups.has(group.id)) : groups,
    outside, activeGroups: [...selectedGroups].filter((id): id is ServiceGroup => byGroup.has(id)),
    outsideFilter: selected !== null && !groups.some((group) => selectedGroups.has(group.id)) }
}

export type ServiceReliability = ReturnType<typeof summarizeServiceReliability>
