interface SourceReadiness {
  isSourceLoaded: (id: string) => boolean
  on: (type: 'sourcedata', listener: () => void) => unknown
  off: (type: 'sourcedata', listener: () => void) => unknown
}

/** Worker completion can precede tile readiness. Never reveal the back buffer early. */
export function whenMapSourcesReady(map: SourceReadiness, ids: string[], present: () => void) {
  let done = false
  const cancel = () => { done = true; map.off('sourcedata', check) }
  const check = () => {
    if (done || !ids.every((id) => map.isSourceLoaded(id))) return
    cancel()
    present()
  }
  map.on('sourcedata', check)
  check()
  return cancel
}
