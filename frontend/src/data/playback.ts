/** Leave a short settled interval at every supported playback speed. */
export function playbackTransitionMs(speed: number, reducedMotion = false) {
  if (reducedMotion) return 0
  const validSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1
  return Math.min(800, Math.round(700 / validSpeed))
}
