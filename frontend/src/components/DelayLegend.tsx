import { useTranslation } from 'react-i18next'

/** Shared minute legend; the reliability percentage legend remains separate. */
export function DelayLegend({ showMean = false }: { showMean?: boolean }) {
  const { t } = useTranslation('charts')
  return <div className="delay-legend chart-legend">
    <span>{t('delayLegend')}</span>
    <div className="delay-legend-scale"><i />
      <div>{[0, 5, 10, 15, 20].map((value) => <span key={value}>{value}{value === 20 ? '+' : ''}</span>)}</div>
    </div>
    {showMean && <span className="legend-key"><i className="legend-mean-key" />{t('weightedMean')}</span>}
  </div>
}
