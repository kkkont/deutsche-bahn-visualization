import { scaleLinear } from 'd3'

// Tol YlOrBr palette: map/clock/pulse use minutes; reliability uses its own 0–100% domain.
// https://tol-colors.readthedocs.io/en/latest/colormaps.html#ylorbr
export const DELAY_COLORS = ['#FFFFE5', '#FFF7BC', '#FEE391', '#FEC44F', '#FB9A29', '#EC7014', '#CC4C02', '#993404', '#662506']
export const DELAY_MAX_MINUTES = 20

export const DELAY_GRADIENT = `linear-gradient(to right, ${DELAY_COLORS.join(', ')})`
export const colorStops = (maximum: number) => DELAY_COLORS.map((color, index) =>
  [index * maximum / (DELAY_COLORS.length - 1), color] as const)
const colorScale = (maximum: number) => scaleLinear<string>()
  .domain(colorStops(maximum).map(([value]) => value)).range(DELAY_COLORS).clamp(true)
export const delayColor = colorScale(DELAY_MAX_MINUTES)
// Reliability uses percentages, never the map's minute domain.
export const reliabilityColor = colorScale(100)
