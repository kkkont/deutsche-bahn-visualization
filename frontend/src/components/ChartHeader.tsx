import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** Shared reading order: title/controls, interaction hint, then the view's legend. */
export function ChartHeader({ title, titleId, hint, context, controls, help }: {
  title: string; titleId?: string; hint: string; context?: string;
  controls?: ReactNode; help: ReactNode;
}) {
  const { t } = useTranslation('charts')
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && details.current && !details.current.contains(event.target)) details.current.open = false
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])
  return <div className="chart-header">
    <header className="chart-title-row"><h2 id={titleId}>{title}</h2>
      <div className="chart-header-controls">{controls}
        <details ref={details} className="chart-help" onKeyDown={(event) => {
          if (event.key === 'Escape' && details.current?.open) {
            event.preventDefault(); details.current.open = false
            details.current.querySelector('summary')?.focus()
          }
        }}><summary aria-label={t('chartHelpFor', { title })}>{t('chartHelp')}</summary><div>{help}</div></details>
      </div>
    </header>
    <div className="chart-instruction-row"><p>{hint}</p>{context && <span>{context}</span>}</div>
  </div>
}
