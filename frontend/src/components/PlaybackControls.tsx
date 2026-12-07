import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export interface PlaybackProps {
  playing: boolean; speed: number;
  onPlaying: () => void; onSpeed: (speed: number) => void;
}
export function PlaybackControls({ playing, speed, onPlaying, onSpeed }: PlaybackProps) {
  const { t } = useTranslation('charts')
  const id = useId()
  const picker = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && picker.current && !picker.current.contains(event.target)) {
        picker.current.open = false
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

  function closePicker() {
    if (picker.current) {
      picker.current.open = false
      picker.current.querySelector('summary')?.focus()
    }
  }

  return <div className="linked-playback">
    <div className="dashboard-filter-field playback-speed-field">
      <span id={`${id}-label`} className="dashboard-filter-label">{t('playSpeed')}</span>
      <details className="dashboard-filter-picker" ref={picker} onKeyDown={(event) => {
        if (event.key === 'Escape' && picker.current?.open) {
          event.preventDefault()
          closePicker()
        }
      }}>
        <summary aria-labelledby={`${id}-label ${id}-value`}>
          <span id={`${id}-value`}>{speed} {t('hoursPerSecond')}</span>
        </summary>
        <div className="dashboard-filter-popover">
          {[0.5, 1, 2, 4].map((value) =>
            <button type="button" key={value} className="dashboard-station-option" aria-pressed={speed === value}
              onClick={() => { onSpeed(value); closePicker() }}>
              {value} {t('hoursPerSecond')}
            </button>)}
        </div>
      </details>
    </div>
    <button type="button" onClick={onPlaying} aria-pressed={playing}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">{playing ? <path fill="currentColor" d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path fill="currentColor" d="M2 1v10l9-5z" />}</svg>{t(playing ? 'pauseDay' : 'playDay')}</button>
  </div>
}
