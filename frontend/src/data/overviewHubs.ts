/** Curated ICE/IC transit hubs shown as landmarks at overview zoom.
 * Picked for where long-distance lines meet, thinned so neighbours (e.g. Köln/Düsseldorf,
 * Leipzig/Halle, Kassel/Göttingen) do not overplot. Keys are canonical station ids.
 */
export const OVERVIEW_HUBS: ReadonlyMap<string, string> = new Map([
  ['8002549', 'Hamburg Hbf'],
  ['8000050', 'Bremen Hbf'],
  ['8000294', 'Osnabrück Hbf'],
  ['8000152', 'Hannover Hbf'],
  ['8011160', 'Berlin Hauptbahnhof'],
  ['8010205', 'Leipzig Hbf'],
  ['8010085', 'Dresden Hbf'],
  ['8010101', 'Erfurt Hbf'],
  ['8003200', 'Kassel-Wilhelmshöhe'],
  ['8000115', 'Fulda'],
  ['8000080', 'Dortmund Hbf'],
  ['8000207', 'Köln Hbf'],
  ['8000105', 'Frankfurt (Main) Hbf'],
  ['8000244', 'Mannheim Hbf'],
  ['8000260', 'Würzburg Hbf'],
  ['8000284', 'Nürnberg Hbf'],
  ['8000191', 'Karlsruhe Hbf'],
  ['8000096', 'Stuttgart Hbf'],
  ['8000170', 'Ulm Hbf'],
  ['8000261', 'München Hbf'],
])
