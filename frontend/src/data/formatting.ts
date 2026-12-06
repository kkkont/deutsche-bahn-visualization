/** Shared display formatting; source dates and numeric values stay unchanged. */
export const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`
export const hourRange = (hour: number) => `${hourLabel(hour)}–${hourLabel((hour + 1) % 24)}`
export const numberFormatter = (locale: string | undefined, digits = 1) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: digits })
