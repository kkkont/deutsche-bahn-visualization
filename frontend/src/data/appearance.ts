export type Appearance = 'light' | 'dark'

/** The head script resolves the saved/system preference before first paint. */
export function initialAppearance(): Appearance {
  return document.documentElement.dataset.appearance === 'dark' ? 'dark' : 'light'
}

export function applyAppearance(appearance: Appearance) {
  document.documentElement.dataset.appearance = appearance
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', appearance === 'dark' ? '#10171c' : '#f1f4f1')
  try { localStorage.setItem('appearance', appearance) } catch { /* The toggle still works when storage is unavailable. */ }
}
