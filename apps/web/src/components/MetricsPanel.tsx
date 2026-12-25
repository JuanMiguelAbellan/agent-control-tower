import { useEffect, useState } from 'react'
import { fetchMetrics } from '../api'
import type { MetricsSummary } from '../types'

export default function MetricsPanel({ apiBase, refreshKey }: { apiBase: string; refreshKey: number }) {
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null)

  useEffect(() => {
    fetchMetrics(apiBase).then(setMetrics).catch(() => setMetrics(null))
  }, [apiBase, refreshKey])

  if (!metrics) return null
  const maxUsage = Math.max(1, ...Object.values(metrics.toolUsage))

  return (
    <section className="panel">
      <h2>Metrics (last 100 runs)</h2>
      <div className="metrics_grid">
        <div className="metric_tile">
          <div className="metric_tile_value">{metrics.traceCount}</div>
          <div className="metric_tile_label">runs</div>
        </div>
        <div className="metric_tile">
          <div className="metric_tile_value">{metrics.meanElapsedMs.toFixed(0)}ms</div>
          <div className="metric_tile_label">mean latency</div>
        </div>
        <div className="metric_tile">
          <div className="metric_tile_value">{Object.keys(metrics.toolUsage).length}</div>
          <div className="metric_tile_label">distinct tools used</div>
        </div>
      </div>
      {Object.entries(metrics.toolUsage)
        .sort((a, b) => b[1] - a[1])
        .map(([tool, count]) => (
          <div className="tool_usage_row" key={tool}>
            <span className="mono" style={{ width: '9rem' }}>
              {tool}
            </span>
            <div className="tool_usage_bar_wrap">
              <div className="tool_usage_bar" style={{ width: `${(count / maxUsage) * 100}%` }} />
            </div>
            <span className="muted">{count}</span>
          </div>
        ))}
    </section>
  )
}
