import type { CSSProperties } from 'react'
import type { DailyStat } from '../domain/stats.ts'

type ChartCardProps = {
  id: string
  title: string
  description: string
  data: DailyStat[]
  tone?: 'blue' | 'amber'
  compact?: boolean
}

export default function ChartCard({ id, title, description, data, tone = 'blue', compact = false }: ChartCardProps) {
  return (
    <section className={`chart-card chart-card--${tone} ${compact ? 'chart-card--compact' : ''}`} aria-labelledby={`${id}-title`}>
      <div className="chart-heading">
        <div>
          <h3 id={`${id}-title`}>{title}</h3>
          <p>{description}</p>
        </div>
        <span className="chart-spark" aria-hidden="true">↗</span>
      </div>
      <div className="chart-plot" aria-describedby={`${id}-hint`}>
        <p className="sr-only" id={`${id}-hint`}>Column heights show the percentage of scheduled habits completed. Focus or point to a column for its exact count.</p>
        <div className="chart-bars" role="list">
          {data.map((point) => {
            const percent = point.due ? Math.max(point.rate, 3) : 0
            const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${point.key}T12:00:00`))
            const tooltip = point.due
              ? `${dateLabel}: ${point.completed} of ${point.due} habits, ${point.rate}% complete`
              : `${dateLabel}: no habits scheduled`
            return (
              <div className="chart-column" role="listitem" key={point.key}>
                <button
                  type="button"
                  className="chart-column-button"
                  aria-label={tooltip}
                  title={tooltip}
                  data-tooltip={tooltip}
                >
                  <span className="chart-value">{point.due ? `${point.rate}%` : '—'}</span>
                  <span className="chart-track" aria-hidden="true">
                    <span
                      className="chart-mark"
                      style={{ '--bar-height': `${percent}%` } as CSSProperties}
                    />
                  </span>
                  <span className="chart-label">{point.label}</span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <details className="chart-details">
        <summary>See the numbers</summary>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Date</th><th scope="col">Completed</th><th scope="col">Scheduled</th><th scope="col">Rate</th></tr></thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.key}>
                  <th scope="row">{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${point.key}T12:00:00`))}</th>
                  <td>{point.completed}</td><td>{point.due}</td><td>{point.due ? `${point.rate}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
