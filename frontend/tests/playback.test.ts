import assert from 'node:assert/strict'
import test from 'node:test'
import { playbackTransitionMs } from '../src/data/playback.ts'
import { whenMapSourcesReady } from '../src/data/mapPlayback.ts'

test('playback transitions finish within each hour, get shorter with speed, and respect reduced motion', () => {
  let previous = Infinity
  for (const speed of [0.5, 1, 2, 4]) {
    const duration = playbackTransitionMs(speed)
    assert.ok(duration > 0 && duration < 1000 / speed)
    assert.ok(duration < previous)
    assert.equal(playbackTransitionMs(speed, true), 0)
    previous = duration
  }
  for (const invalid of [0, -1, NaN, Infinity]) assert.equal(playbackTransitionMs(invalid), playbackTransitionMs(1))
})

const sourceMap = () => {
  const loaded = new Set<string>(), listeners = new Set<() => void>()
  return { loaded, listeners,
    isSourceLoaded: (id: string) => loaded.has(id),
    on: (_: 'sourcedata', listener: () => void) => listeners.add(listener),
    off: (_: 'sourcedata', listener: () => void) => listeners.delete(listener),
    emit: () => { for (const listener of listeners) listener() },
  }
}

test('map handoff waits for all buffer tiles and labels, runs once and cleans up its listener', () => {
  const map = sourceMap()
  let presented = 0
  whenMapSourcesReady(map, ['back', 'labels'], () => presented++)
  map.loaded.add('back'); map.emit()
  assert.equal(presented, 0)
  map.loaded.add('labels'); map.emit(); map.emit()
  assert.equal(presented, 1)
  assert.equal(map.listeners.size, 0)
  whenMapSourcesReady(map, ['back'], () => presented++)
  assert.equal(presented, 2, 'already-loaded tiles do not wait for another event')
})

test('cancelled map updates cannot reveal a stale hour', () => {
  const map = sourceMap()
  let presented = false
  const cancel = whenMapSourcesReady(map, ['back'], () => { presented = true })
  cancel(); map.loaded.add('back'); map.emit()
  assert.equal(presented, false)
  assert.equal(map.listeners.size, 0)
})
