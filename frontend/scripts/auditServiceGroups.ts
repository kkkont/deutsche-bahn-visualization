import { readFileSync, writeFileSync } from 'node:fs'
import { classifyService, SERVICE_CATEGORIES } from '../src/data/serviceGroups.ts'
import type { Dataset } from '../src/data/types.ts'

const path = new URL('../public/data/demo.json', import.meta.url)
const data: Dataset = JSON.parse(readFileSync(path, 'utf8'))
const labels = new Map<string, { observations: number; delayObservations: number }>()
for (const row of data.stations) {
  if (row.trainTypes.length !== 1) throw new Error('Audit requires one raw service code per station aggregate')
  const code = row.trainTypes[0]
  const total = labels.get(code) ?? { observations: 0, delayObservations: 0 }
  total.observations += row.observations
  total.delayObservations += row.delayObservations
  labels.set(code, total)
}
const hourlyOnlyLabels = [...new Set(data.hourly.map((row) => row.trainType))].filter((code) => !labels.has(code))
if (hourlyOnlyLabels.length) throw new Error(`Hourly codes missing station aggregates: ${hourlyOnlyLabels.join(', ')}`)
const groups = SERVICE_CATEGORIES.map((id) => {
  const codes = [...labels].filter(([code]) => classifyService(code) === id)
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([code, totals]) => ({ code, ...totals }))
  return { id, observations: codes.reduce((sum, code) => sum + code.observations, 0),
    delayObservations: codes.reduce((sum, code) => sum + code.delayObservations, 0), codes }
})
const report = { period: data.period, datasetGeneratedAt: data.generatedAt, source: data.source,
  mappedStations: new Set(data.stations.map((row) => row.stationId)).size, rawServiceLabels: labels.size,
  observations: groups.reduce((sum, group) => sum + group.observations, 0),
  delayObservations: groups.reduce((sum, group) => sum + group.delayObservations, 0), groups }
const output = JSON.stringify(report, null, 2) + '\n'
if (process.argv[2]) writeFileSync(process.argv[2], output)
else process.stdout.write(output)
