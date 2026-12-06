/** Shared service taxonomy for dashboard filters and the forthcoming reliability chart.
 * Exact aliases only: unfamiliar labels must remain visible as unclassified.
 * See docs/service-groups.md for scope, evidence and the dataset audit.
 */
export const SERVICE_GROUPS = [
  'ice', 'intercity', 'otherLongDistance', 'regionalExpress',
  'regionalStopping', 'suburban', 'otherRegional', 'night',
] as const

export type ServiceGroup = typeof SERVICE_GROUPS[number]
export type ServiceCategory = ServiceGroup | 'busReplacement' | 'unclassified'
export const SERVICE_CATEGORIES: readonly ServiceCategory[] = [...SERVICE_GROUPS, 'busReplacement', 'unclassified']

const aliases: Record<Exclude<ServiceCategory, 'unclassified'>, readonly string[]> = {
  ice: ['ICE'],
  intercity: ['IC', 'EC'],
  otherLongDistance: ['ECE', 'TGV', 'RJ', 'RJX', 'FLX', 'FLX20', 'FLX30'],
  regionalExpress: ['RE', 'IRE', 'MEX', 'FEX', 'RE1', 'RE 4', 'RE6', 'RE8', 'RE89', 'RE90', 'RE100'],
  regionalStopping: ['RB', 'RB31', 'RB39', 'RB81'],
  suburban: ['S', 'S3', 'S8', 'S 8', 'S 9', 'S9', 'S 41', 'S41', 'S42'],
  // Operator-only labels do not establish an express/stopping/S-Bahn service type.
  otherRegional: ['ABR', 'AG', 'AKN', 'ALX', 'ARV', 'AVG', 'BRB', 'CAN', 'CB', 'EB', 'ENO', 'ERB', 'ERX',
    'EVB', 'GA', 'HLB', 'ME', 'MRB', 'NBE', 'NEB', 'NWB', 'NX', 'OE', 'OPB', 'RRB', 'RT', 'SBH',
    'STB', 'SWE', 'TD', 'TL', 'TLX', 'TR', 'VBG', 'VIA', 'VLX', 'WBA', 'WEG', 'WFB'],
  night: ['NJ', 'EN'],
  busReplacement: ['BUS', 'SEV', 'TAXI', 'RBUS', 'RBBUS'],
}

export function normalizeServiceCode(code: string): string {
  return code.trim().replace(/\s+/g, ' ').toUpperCase()
}

const categoryByCode = new Map<string, ServiceCategory>()
for (const [category, codes] of Object.entries(aliases)) {
  for (const code of codes) {
    const key = normalizeServiceCode(code)
    if (categoryByCode.has(key)) throw new Error(`Duplicate service alias: ${code}`)
    categoryByCode.set(key, category as ServiceCategory)
  }
}

export function classifyService(code: string): ServiceCategory {
  return categoryByCode.get(normalizeServiceCode(code)) ?? 'unclassified'
}

/** Preserve raw codes so one group selection filters station and hourly rows identically. */
export function servicesInCategory(services: readonly string[], category: ServiceCategory): string[] {
  return services.filter((code) => classifyService(code) === category)
}
